from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings

from .exceptions import WeatherServiceError

BATCH_SIZE = 40


def _convert_wind_to_mph(value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    u = (unit or '').lower().strip()
    if u == 'mph':
        return float(value)
    if u in ('km/h', 'kmh'):
        return float(value) * 0.6213711922
    if u in ('m/s', 'ms'):
        return float(value) * 2.2369362921
    if u in ('kn', 'knots'):
        return float(value) * 1.150779448
    return float(value)


def _convert_precip_to_in_hr(value: Optional[float], unit: str) -> Optional[float]:
    if value is None:
        return None
    u = (unit or '').lower().strip()
    if u in ('inch', 'in', 'inches'):
        return float(value)
    if u == 'mm':
        return float(value) / 25.4
    if u == 'cm':
        return float(value) / 2.54
    return float(value)


def _parse_utc_hour_map(location_payload: Dict[str, Any]) -> Dict[datetime, Dict[str, Optional[float]]]:
    hourly = location_payload.get('hourly') or {}
    units = location_payload.get('hourly_units') or {}

    times = hourly.get('time') or []
    winds = hourly.get('wind_speed_10m') or []
    rains = hourly.get('rain') or []
    snows = hourly.get('snowfall') or []

    wind_unit = units.get('wind_speed_10m', 'mph')
    rain_unit = units.get('rain', 'mm')
    snow_unit = units.get('snowfall', 'cm')

    hour_map: Dict[datetime, Dict[str, Optional[float]]] = {}
    for idx, t_str in enumerate(times):
        try:
            dt = datetime.fromisoformat(t_str)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            else:
                dt = dt.astimezone(timezone.utc)
        except ValueError:
            continue

        raw_wind = winds[idx] if idx < len(winds) else None
        raw_rain = rains[idx] if idx < len(rains) else None
        raw_snow = snows[idx] if idx < len(snows) else None

        wind_mph = _convert_wind_to_mph(raw_wind, wind_unit)
        rain_in = _convert_precip_to_in_hr(raw_rain, rain_unit)
        snow_in = _convert_precip_to_in_hr(raw_snow, snow_unit)

        hour_map[dt] = {
            'wind_mph': round(wind_mph, 2) if wind_mph is not None else None,
            'rain_in_hr': round(rain_in, 3) if rain_in is not None else None,
            'snow_in_hr': round(snow_in, 3) if snow_in is not None else None,
        }

    return hour_map


def lookup_weather_at_time(
    hour_map: Dict[datetime, Dict[str, Optional[float]]],
    target_dt: datetime,
) -> Dict[str, Any]:
    """
    Find hourly weather matching target_dt (rounded to nearest UTC hour).
    Never invents weather values when data is missing or null.
    """
    if not hour_map:
        return {
            'unavailable': True,
            'wind_mph': None,
            'rain_in_hr': None,
            'snow_in_hr': None,
            'forecast_time_iso': None,
        }

    utc_dt = target_dt.astimezone(timezone.utc)
    if utc_dt.minute >= 30:
        rounded_hour = (utc_dt + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
    else:
        rounded_hour = utc_dt.replace(minute=0, second=0, microsecond=0)

    entry = hour_map.get(rounded_hour)
    if not entry:
        return {
            'unavailable': True,
            'wind_mph': None,
            'rain_in_hr': None,
            'snow_in_hr': None,
            'forecast_time_iso': rounded_hour.isoformat(),
        }

    if (
        entry['wind_mph'] is None
        and entry['rain_in_hr'] is None
        and entry['snow_in_hr'] is None
    ):
        return {
            'unavailable': True,
            'wind_mph': None,
            'rain_in_hr': None,
            'snow_in_hr': None,
            'forecast_time_iso': rounded_hour.isoformat(),
        }

    return {
        'unavailable': False,
        'wind_mph': entry['wind_mph'],
        'rain_in_hr': entry['rain_in_hr'],
        'snow_in_hr': entry['snow_in_hr'],
        'forecast_time_iso': rounded_hour.isoformat(),
    }


def fetch_weather_forecasts_for_points(
    points: List[Tuple[float, float]],
    departure_dt: datetime,
    max_eta_dt: datetime,
) -> List[Dict[datetime, Dict[str, Optional[float]]]]:
    """
    Batch-query Open-Meteo hourly forecast data for all (lat, lng) checkpoints.

    Requests wind_speed_10m (mph), rain (mm -> in/hr), and snowfall (cm -> in/hr)
    covering departure_dt through max(departure_dt + 48h, max_eta_dt).
    """
    if not points:
        return []

    start_date = departure_dt.astimezone(timezone.utc).date()
    horizon_end = max(departure_dt + timedelta(hours=50), max_eta_dt + timedelta(hours=2))
    end_date = horizon_end.astimezone(timezone.utc).date()

    all_hour_maps: List[Dict[datetime, Dict[str, Optional[float]]]] = []

    for offset in range(0, len(points), BATCH_SIZE):
        batch = points[offset : offset + BATCH_SIZE]
        lat_param = ','.join(f'{lat:.5f}' for lat, _ in batch)
        lng_param = ','.join(f'{lng:.5f}' for _, lng in batch)

        params = {
            'latitude': lat_param,
            'longitude': lng_param,
            'hourly': 'wind_speed_10m,rain,snowfall',
            'wind_speed_unit': 'mph',
            'precipitation_unit': 'mm',
            'timezone': 'UTC',
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat(),
        }

        try:
            resp = requests.get(
                settings.OPEN_METEO_BASE_URL,
                params=params,
                timeout=20,
            )
        except requests.RequestException as exc:
            raise WeatherServiceError(
                f'Unable to reach Open-Meteo weather API: {exc}',
                status_code=502,
            ) from exc

        if resp.status_code == 400:
            # Open-Meteo returns 400 if start_date/end_date is outside its forecast horizon (~16 days)
            # Mark points unavailable rather than fabricating data
            all_hour_maps.extend([{} for _ in batch])
            continue

        if resp.status_code != 200:
            raise WeatherServiceError(
                f'Open-Meteo returned HTTP {resp.status_code} while fetching corridor weather.',
                status_code=502,
            )

        payload = resp.json()
        if isinstance(payload, list):
            for item in payload:
                all_hour_maps.append(_parse_utc_hour_map(item))
        elif isinstance(payload, dict):
            all_hour_maps.append(_parse_utc_hour_map(payload))
        else:
            all_hour_maps.extend([{} for _ in batch])

    # Ensure length matches input points
    while len(all_hour_maps) < len(points):
        all_hour_maps.append({})

    return all_hour_maps[: len(points)]
