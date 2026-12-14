from typing import Any, Dict, List, Tuple

import requests
from django.conf import settings

from .exceptions import RoutingServiceError
from .routing_ors import format_duration

METERS_PER_MILE = 1609.344


def _build_steps_from_mapbox_legs(
    legs: List[Dict[str, Any]],
    total_vertices: int,
) -> List[Dict[str, Any]]:
    """Map Mapbox leg steps onto polyline vertex indices for cumulative ETA accuracy."""
    raw_steps: List[Dict[str, Any]] = []
    for leg in legs or []:
        for step in leg.get('steps') or []:
            step_coords = (step.get('geometry') or {}).get('coordinates') or []
            raw_steps.append(
                {
                    'distance_m': float(step.get('distance', 0.0)),
                    'duration_s': float(step.get('duration', 0.0)),
                    'coord_count': max(1, len(step_coords) - 1),
                }
            )

    if not raw_steps or total_vertices < 2:
        return []

    total_coord_spans = sum(s['coord_count'] for s in raw_steps)
    steps_out: List[Dict[str, Any]] = []
    cursor = 0
    for idx, step in enumerate(raw_steps):
        if idx == len(raw_steps) - 1:
            end_idx = total_vertices - 1
        else:
            span = round((step['coord_count'] / max(1, total_coord_spans)) * (total_vertices - 1))
            end_idx = min(total_vertices - 1, max(cursor, cursor + span))
        steps_out.append(
            {
                'distance_m': step['distance_m'],
                'duration_s': step['duration_s'],
                'start_idx': cursor,
                'end_idx': end_idx,
            }
        )
        cursor = end_idx

    return steps_out


def fetch_mapbox_alternative_routes(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """
    Request up to 3 genuine alternative driving routes from Mapbox Directions API.
    Never duplicates a route to fabricate 3 alternatives.
    """
    token = getattr(settings, 'MAPBOX_ACCESS_TOKEN', '')
    if not token:
        raise RoutingServiceError(
            'Mapbox access token is missing. Set MAPBOX_ACCESS_TOKEN in backend/.env.',
            status_code=503,
        )

    base_url = getattr(settings, 'MAPBOX_BASE_URL', 'https://api.mapbox.com')
    coords_str = f"{origin['lng']},{origin['lat']};{destination['lng']},{destination['lat']}"
    url = f'{base_url}/directions/v5/mapbox/driving/{coords_str}'

    try:
        resp = requests.get(
            url,
            params={
                'alternatives': 'true',
                'geometries': 'geojson',
                'overview': 'full',
                'steps': 'true',
                'access_token': token,
            },
            timeout=20,
        )
    except requests.RequestException as exc:
        raise RoutingServiceError(
            f'Unable to reach Mapbox Directions API: {exc}',
            status_code=502,
        ) from exc

    if resp.status_code in (401, 403):
        raise RoutingServiceError(
            'Mapbox access token is invalid or unauthorized. Check MAPBOX_ACCESS_TOKEN.',
            status_code=502,
        )

    if resp.status_code != 200:
        try:
            err_msg = resp.json().get('message') or resp.text
        except ValueError:
            err_msg = resp.text
        raise RoutingServiceError(
            f'Mapbox Directions returned HTTP {resp.status_code}: {err_msg}',
            status_code=502,
        )

    data = resp.json()
    raw_routes = data.get('routes') or []

    routes: List[Dict[str, Any]] = []
    seen_signatures = set()

    for r in raw_routes:
        raw_coords = (r.get('geometry') or {}).get('coordinates') or []
        if len(raw_coords) < 2:
            continue

        distance_m = float(r.get('distance', 0.0))
        duration_s = float(r.get('duration', 0.0))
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

        path_latlng = [[float(c[1]), float(c[0])] for c in raw_coords]
        steps = _build_steps_from_mapbox_legs(r.get('legs') or [], len(path_latlng))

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

    if not routes:
        raise RoutingServiceError(
            'Mapbox Directions could not find a drivable route between these locations.',
            status_code=404,
        )

    warnings: List[str] = []
    if len(routes) < 3:
        warnings.append(
            f'Mapbox returned {len(routes)} distinct route(s) instead of 3 for this corridor.'
        )

    return routes, warnings
