from typing import Any, Dict, List, Tuple

import requests
from django.conf import settings

from .exceptions import RoutingServiceError

METERS_PER_MILE = 1609.344


def format_duration(seconds: float) -> str:
    total_minutes = max(0, int(round(seconds / 60.0)))
    hours, minutes = divmod(total_minutes, 60)
    if hours > 0:
        return f'{hours}h {minutes:02d}m'
    return f'{minutes}m'


def _parse_ors_features(features: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    routes: List[Dict[str, Any]] = []
    seen_signatures = set()

    for feature in features:
        geometry = feature.get('geometry') or {}
        raw_coords = geometry.get('coordinates') or []
        if len(raw_coords) < 2:
            continue

        props = feature.get('properties') or {}
        summary = props.get('summary') or {}
        distance_m = float(summary.get('distance', 0.0))
        duration_s = float(summary.get('duration', 0.0))

        # Deduplicate identical routes so we never present duplicates as distinct alternatives
        sig = (
            round(distance_m, -1),
            round(duration_s, -1),
            len(raw_coords),
            round(raw_coords[len(raw_coords) // 2][0], 3),
            round(raw_coords[len(raw_coords) // 2][1], 3),
        )
        if sig in seen_signatures:
            continue
        seen_signatures.add(sig)

        # Convert GeoJSON [lng, lat] -> Leaflet [lat, lng]
        path_latlng: List[List[float]] = [
            [float(coord[1]), float(coord[0])] for coord in raw_coords
        ]

        # Extract step-level timing so checkpoint ETAs reflect road speeds along segments
        steps: List[Dict[str, Any]] = []
        for segment in props.get('segments') or []:
            for step in segment.get('steps') or []:
                way_points = step.get('way_points') or [0, 0]
                steps.append(
                    {
                        'distance_m': float(step.get('distance', 0.0)),
                        'duration_s': float(step.get('duration', 0.0)),
                        'start_idx': int(way_points[0]),
                        'end_idx': int(way_points[1]),
                    }
                )

        idx = len(routes) + 1
        routes.append(
            {
                'route_id': f'route_{idx}',
                'name': f'Route {idx}',
                'geometry': path_latlng,
                'total_distance_meters': distance_m,
                'total_distance_miles': round(distance_m / METERS_PER_MILE, 2),
                'total_duration_seconds': duration_s,
                'duration_formatted': format_duration(duration_s),
                'steps': steps,
            }
        )
        if len(routes) == 3:
            break

    return routes


def _post_ors_directions(
    profile: str,
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    use_alternatives: bool,
) -> requests.Response:
    url = f'{settings.ORS_BASE_URL}/v2/directions/{profile}/geojson'
    headers = {
        'Authorization': settings.ORS_API_KEY,
        'Content-Type': 'application/json',
    }
    payload: Dict[str, Any] = {
        'coordinates': [
            [origin['lng'], origin['lat']],
            [destination['lng'], destination['lat']],
        ],
        'instructions': True,
    }
    if use_alternatives:
        payload['alternative_routes'] = {
            'target_count': 3,
            'weight_factor': 1.4,
            'share_factor': 0.6,
        }
    return requests.post(url, json=payload, headers=headers, timeout=20)


def fetch_alternative_routes(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """
    Request up to 3 genuine alternative truck routes from OpenRouteService.

    Returns:
        (routes_list, warnings_list)
    Never duplicates a route to fabricate 3 alternatives.
    """
    if not settings.ORS_API_KEY:
        raise RoutingServiceError(
            'OpenRouteService API key is missing. Set ORS_API_KEY in backend/.env and restart the server.',
            status_code=503,
        )

    warnings: List[str] = []
    routes: List[Dict[str, Any]] = []

    # Try truck profile (driving-hgv) with 3 alternatives first, then driving-car if hgv rejects alternatives
    attempts = [
        ('driving-hgv', True, None),
        ('driving-car', True, 'Truck profile alternative routes unavailable for this corridor; evaluated driving-car alternatives.'),
        ('driving-hgv', False, 'Only the primary truck route is available from OpenRouteService for this corridor distance.'),
    ]

    last_error_detail = ''
    for profile, use_alt, fallback_warning in attempts:
        try:
            resp = _post_ors_directions(profile, origin, destination, use_alt)
        except requests.RequestException as exc:
            raise RoutingServiceError(
                f'Unable to reach OpenRouteService routing API: {exc}',
                status_code=502,
            ) from exc

        if resp.status_code in (401, 403):
            raise RoutingServiceError(
                'OpenRouteService API key is invalid or unauthorized. Check ORS_API_KEY.',
                status_code=502,
            )

        if resp.status_code == 200:
            features = resp.json().get('features') or []
            routes = _parse_ors_features(features)
            if routes:
                if fallback_warning:
                    warnings.append(fallback_warning)
                if len(routes) < 3:
                    warnings.append(
                        f'OpenRouteService returned {len(routes)} distinct route(s) instead of 3 for this corridor.'
                    )
                return routes, warnings

        try:
            err_json = resp.json()
            last_error_detail = err_json.get('error', {}).get('message') or resp.text
        except ValueError:
            last_error_detail = resp.text

    raise RoutingServiceError(
        f'OpenRouteService could not generate routes for this corridor: {last_error_detail or "No route found."}',
        status_code=502,
    )
