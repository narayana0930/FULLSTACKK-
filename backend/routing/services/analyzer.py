from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from django.conf import settings

from routing.models import RouteAnalysisHistory

from .checkpoints import generate_route_checkpoints
from .geocoding import geocode_location
from .recommendation import recommend_best_route
from .risk_engine import evaluate_weather_risk
from .routing_mapbox import fetch_mapbox_alternative_routes
from .routing_ors import fetch_alternative_routes
from .validation import validate_analyze_payload
from .weather_open_meteo import (
    fetch_weather_forecasts_for_points,
    lookup_weather_at_time,
)


def _build_48h_timeline(
    hour_map: Dict[datetime, Dict[str, Any]],
    departure_dt: datetime,
    load_weight_lbs: float,
) -> List[Dict[str, Any]]:
    """Build 0-48h hourly weather & risk snapshots for the corridor heatmap slider."""
    timeline: List[Dict[str, Any]] = []
    for hour_offset in range(0, 49):
        target_dt = departure_dt + timedelta(hours=hour_offset)
        w = lookup_weather_at_time(hour_map, target_dt)
        risk = evaluate_weather_risk(
            w['wind_mph'],
            w['rain_in_hr'],
            w['snow_in_hr'],
            load_weight_lbs,
        )
        timeline.append(
            {
                'hour_offset': hour_offset,
                'forecast_time_iso': w['forecast_time_iso'] or target_dt.isoformat(),
                'unavailable': w['unavailable'],
                'wind_mph': w['wind_mph'],
                'rain_in_hr': w['rain_in_hr'],
                'snow_in_hr': w['snow_in_hr'],
                'risk_level': risk['risk_level'],
                'risk_score': risk['risk_score'],
                'explanation': risk['explanation'],
            }
        )
    return timeline


def analyze_truck_routes(raw_payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Full orchestration pipeline for POST /api/routes/analyze/:
    1. Validate request inputs
    2. Geocode origin & destination
    3. Fetch up to 3 genuine alternative routes from OpenRouteService
    4. Generate distance-interval checkpoints with cumulative ETAs
    5. Batch-fetch Open-Meteo hourly weather forecasts
    6. Evaluate arrival-time risk & 0-48h heatmap timeline per checkpoint
    7. Recommend safest route by exact assessment priority
    8. Save analysis snapshot to RouteAnalysisHistory
    """
    validated = validate_analyze_payload(raw_payload)
    origin = geocode_location(validated['origin'])
    destination = geocode_location(validated['destination'])

    provider = getattr(settings, 'ROUTING_PROVIDER', 'ors')
    if provider == 'mapbox' or (
        getattr(settings, 'MAPBOX_ACCESS_TOKEN', '') and not getattr(settings, 'ORS_API_KEY', '')
    ):
        routes, warnings = fetch_mapbox_alternative_routes(origin, destination)
    else:
        routes, warnings = fetch_alternative_routes(origin, destination)

    departure_dt = validated['departure_dt']
    interval_miles = validated['sampling_interval_miles']
    load_weight_lbs = validated['load_weight_lbs']

    all_points = []
    max_eta_dt = departure_dt

    for route in routes:
        checkpoints = generate_route_checkpoints(route, interval_miles, departure_dt)
        route['checkpoints'] = checkpoints
        for cp in checkpoints:
            all_points.append((cp['lat'], cp['lng']))
            cp_eta = datetime.fromisoformat(cp['eta_iso'])
            if cp_eta > max_eta_dt:
                max_eta_dt = cp_eta

    hour_maps = fetch_weather_forecasts_for_points(all_points, departure_dt, max_eta_dt)

    cursor = 0
    for route in routes:
        for cp in route['checkpoints']:
            hour_map = hour_maps[cursor] if cursor < len(hour_maps) else {}
            cursor += 1

            eta_dt = datetime.fromisoformat(cp['eta_iso'])
            arrival_weather = lookup_weather_at_time(hour_map, eta_dt)
            arrival_risk = evaluate_weather_risk(
                arrival_weather['wind_mph'],
                arrival_weather['rain_in_hr'],
                arrival_weather['snow_in_hr'],
                load_weight_lbs,
            )

            cp['arrival_weather'] = arrival_weather
            cp['risk_level'] = arrival_risk['risk_level']
            cp['risk_score'] = arrival_risk['risk_score']
            cp['risk_explanation'] = arrival_risk['explanation']
            cp['load_rule_applied'] = arrival_risk['load_rule_applied']
            cp['hourly_timeline'] = _build_48h_timeline(
                hour_map, departure_dt, load_weight_lbs
            )

        # Remove internal ORS step list before serializing response
        route.pop('steps', None)

    recommendation = recommend_best_route(routes)

    response_payload = {
        'origin': origin,
        'destination': destination,
        'departure_iso': validated['departure_iso'],
        'load_weight_lbs': load_weight_lbs,
        'sampling_interval_miles': interval_miles,
        'warnings': warnings,
        'heatmap_methodology': (
            'Corridor heatmap is interpolated along each route polyline using '
            'real Open-Meteo hourly forecasts at the sampled checkpoints (not continuous radar).'
        ),
        'routes': routes,
        'recommendation': recommendation,
    }

    RouteAnalysisHistory.objects.create(
        origin_query=validated['origin'],
        destination_query=validated['destination'],
        origin_label=origin['label'],
        destination_label=destination['label'],
        departure_iso=validated['departure_iso'],
        load_weight_lbs=load_weight_lbs,
        sampling_interval_miles=interval_miles,
        route_count=len(routes),
        recommended_route_id=recommendation.get('recommended_route_id') or '',
        all_no_travel=bool(recommendation.get('all_no_travel')),
        recommendation_summary=recommendation.get('reason') or '',
        payload_snapshot=response_payload,
    )

    return response_payload
