import re
from typing import Dict
from urllib.parse import quote

import requests
from django.conf import settings

from .exceptions import GeocodingError

COORD_PATTERN = re.compile(
    r'^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$'
)


def geocode_location(query: str) -> Dict[str, object]:
    """
    Convert a location query string or 'lat, lng' pair into normalized coordinates.

    Returns:
        {'lat': float, 'lng': float, 'label': str}
    """
    if not query or not str(query).strip():
        raise GeocodingError('Location query cannot be empty.')

    text = str(query).strip()

    # Support explicit "lat, lng" inputs directly
    match = COORD_PATTERN.match(text)
    if match:
        lat = float(match.group(1))
        lng = float(match.group(2))
        if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
            raise GeocodingError(f'Coordinates out of valid range: {text}')
        return {
            'lat': round(lat, 6),
            'lng': round(lng, 6),
            'label': f'{lat:.4f}, {lng:.4f}',
        }

    # Primary (when Mapbox token is configured): Mapbox Geocoding API
    mapbox_token = getattr(settings, 'MAPBOX_ACCESS_TOKEN', '')
    if mapbox_token and getattr(settings, 'ROUTING_PROVIDER', 'mapbox') == 'mapbox':
        mapbox_base = getattr(settings, 'MAPBOX_BASE_URL', 'https://api.mapbox.com')
        try:
            resp = requests.get(
                f'{mapbox_base}/geocoding/v5/mapbox.places/{quote(text)}.json',
                params={'limit': 1, 'access_token': mapbox_token},
                timeout=12,
            )
            if resp.status_code == 200:
                features = resp.json().get('features') or []
                if features:
                    center = features[0]['center']
                    label = features[0].get('place_name') or text
                    return {
                        'lat': float(center[1]),
                        'lng': float(center[0]),
                        'label': label,
                    }
            elif resp.status_code in (401, 403):
                raise GeocodingError(
                    'Mapbox access token was rejected. Verify MAPBOX_ACCESS_TOKEN in backend/.env.',
                    status_code=502,
                )
        except GeocodingError:
            raise
        except requests.RequestException:
            pass

    # Secondary: HeiGIT Pelias / OpenRouteService Geocode API (requires ORS_API_KEY)
    if settings.ORS_API_KEY:
        geocode_url = getattr(
            settings,
            'ORS_GEOCODE_URL',
            f'{settings.ORS_BASE_URL}/geocode/search',
        )
        try:
            resp = requests.get(
                geocode_url,
                params={
                    'api_key': settings.ORS_API_KEY,
                    'text': text,
                    'size': 1,
                },
                timeout=12,
            )
            if resp.status_code == 200:
                features = resp.json().get('features') or []
                if features:
                    coords = features[0]['geometry']['coordinates']
                    props = features[0].get('properties') or {}
                    label = props.get('label') or props.get('name') or text
                    return {
                        'lat': float(coords[1]),
                        'lng': float(coords[0]),
                        'label': label,
                    }
            elif resp.status_code in (401, 403):
                raise GeocodingError(
                    'OpenRouteService API key was rejected. Verify ORS_API_KEY in backend/.env.',
                    status_code=502,
                )
        except GeocodingError:
            raise
        except requests.RequestException:
            # Fall through to Nominatim fallback below
            pass

    # Fallback: OpenStreetMap Nominatim Geocoding
    try:
        resp = requests.get(
            'https://nominatim.openstreetmap.org/search',
            params={'q': text, 'format': 'json', 'limit': 1},
            headers={'User-Agent': settings.GEOCODER_USER_AGENT},
            timeout=12,
        )
        resp.raise_for_status()
        results = resp.json()
        if not results:
            raise GeocodingError(
                f'Could not find coordinates for "{text}". Try adding city and state/country.',
                status_code=404,
            )
        top = results[0]
        return {
            'lat': float(top['lat']),
            'lng': float(top['lon']),
            'label': top.get('display_name', text).split(',')[0:3]
            and ', '.join(top.get('display_name', text).split(',')[0:2]).strip()
            or text,
        }
    except GeocodingError:
        raise
    except requests.RequestException as exc:
        raise GeocodingError(
            f'Geocoding service unreachable for "{text}": {exc}',
            status_code=502,
        ) from exc
