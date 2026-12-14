import math
from datetime import datetime, timedelta
from typing import Any, Dict, List, Tuple

EARTH_RADIUS_MILES = 3958.7613
METERS_PER_MILE = 1609.344


def haversine_miles(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in miles between two (lat, lng) coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_MILES * c


def _build_vertex_profiles(
    geometry: List[List[float]],
    total_duration_seconds: float,
    steps: List[Dict[str, Any]],
) -> Tuple[List[float], List[float]]:
    """
    Build cumulative distance (miles) and cumulative duration (seconds)
    for every vertex in the route geometry.
    """
    n = len(geometry)
    cum_miles = [0.0] * n
    for i in range(1, n):
        d = haversine_miles(
            geometry[i - 1][0], geometry[i - 1][1],
            geometry[i][0], geometry[i][1],
        )
        cum_miles[i] = cum_miles[i - 1] + d

    total_geo_miles = cum_miles[-1]

    # Use step durations when available and valid; otherwise interpolate smoothly
    cum_seconds = [0.0] * n
    if steps and total_geo_miles > 0:
        assigned = [False] * n
        assigned[0] = True
        running_time = 0.0
        for step in steps:
            s_idx = max(0, min(n - 1, int(step.get('start_idx', 0))))
            e_idx = max(s_idx, min(n - 1, int(step.get('end_idx', s_idx))))
            step_dur = float(step.get('duration_s', 0.0))
            seg_dist = max(0.0, cum_miles[e_idx] - cum_miles[s_idx])

            for v in range(s_idx, e_idx + 1):
                if v == s_idx:
                    cum_seconds[v] = running_time
                elif seg_dist > 0:
                    frac = (cum_miles[v] - cum_miles[s_idx]) / seg_dist
                    cum_seconds[v] = running_time + frac * step_dur
                else:
                    span = max(1, e_idx - s_idx)
                    cum_seconds[v] = running_time + ((v - s_idx) / span) * step_dur
                assigned[v] = True
            running_time += step_dur

        # Fill any trailing/unassigned vertices proportionally
        if not all(assigned):
            for i in range(1, n):
                if not assigned[i]:
                    cum_seconds[i] = (
                        (cum_miles[i] / total_geo_miles) * total_duration_seconds
                    )
        elif running_time > 0 and total_duration_seconds > 0:
            scale = total_duration_seconds / running_time
            cum_seconds = [t * scale for t in cum_seconds]
    elif total_geo_miles > 0:
        for i in range(1, n):
            cum_seconds[i] = (cum_miles[i] / total_geo_miles) * total_duration_seconds

    return cum_miles, cum_seconds


def _interpolate_along_polyline(
    geometry: List[List[float]],
    cum_miles: List[float],
    cum_seconds: List[float],
    target_mile: float,
) -> Tuple[float, float, float]:
    """Interpolate (lat, lng, eta_seconds) at an exact distance along the polyline."""
    if target_mile <= 0.0 or len(geometry) == 1:
        return geometry[0][0], geometry[0][1], cum_seconds[0]

    total_miles = cum_miles[-1]
    if target_mile >= total_miles:
        return geometry[-1][0], geometry[-1][1], cum_seconds[-1]

    for i in range(1, len(cum_miles)):
        if cum_miles[i] >= target_mile:
            d0 = cum_miles[i - 1]
            d1 = cum_miles[i]
            span = d1 - d0
            frac = (target_mile - d0) / span if span > 0 else 0.0
            lat = geometry[i - 1][0] + frac * (geometry[i][0] - geometry[i - 1][0])
            lng = geometry[i - 1][1] + frac * (geometry[i][1] - geometry[i - 1][1])
            sec = cum_seconds[i - 1] + frac * (cum_seconds[i] - cum_seconds[i - 1])
            return lat, lng, sec

    return geometry[-1][0], geometry[-1][1], cum_seconds[-1]


def generate_route_checkpoints(
    route: Dict[str, Any],
    interval_miles: int,
    departure_dt: datetime,
) -> List[Dict[str, Any]]:
    """
    Sample route checkpoints every `interval_miles` (10, 25, or 50 miles),
    including origin (0 mi) and destination, with cumulative ETA and segment mileage weights.
    """
    geometry = route.get('geometry') or []
    if len(geometry) < 2:
        return []

    total_duration_s = float(route.get('total_duration_seconds', 0.0))
    steps = route.get('steps') or []

    cum_miles, cum_seconds = _build_vertex_profiles(
        geometry, total_duration_s, steps
    )

    geo_total_miles = cum_miles[-1]
    reported_total_miles = float(route.get('total_distance_miles') or geo_total_miles)
    if reported_total_miles <= 0:
        reported_total_miles = geo_total_miles

    # Build target sampling distances in miles
    sample_distances: List[float] = [0.0]
    current = float(interval_miles)
    while current < geo_total_miles - 0.5:
        sample_distances.append(current)
        current += float(interval_miles)
    sample_distances.append(geo_total_miles)

    scale_to_reported = (
        reported_total_miles / geo_total_miles if geo_total_miles > 0 else 1.0
    )

    checkpoints: List[Dict[str, Any]] = []
    n_samples = len(sample_distances)
    scaled_distances = [d * scale_to_reported for d in sample_distances]

    for idx, geo_mile in enumerate(sample_distances):
        lat, lng, eta_seconds = _interpolate_along_polyline(
            geometry, cum_miles, cum_seconds, geo_mile
        )
        eta_dt = departure_dt + timedelta(seconds=eta_seconds)
        dist_reported = scaled_distances[idx]

        # Symmetric Voronoi mileage weight so sum(segment_miles) == total_distance_miles
        if n_samples == 1:
            segment_miles = reported_total_miles
        elif idx == 0:
            segment_miles = (scaled_distances[1] - scaled_distances[0]) / 2.0
        elif idx == n_samples - 1:
            segment_miles = (scaled_distances[-1] - scaled_distances[-2]) / 2.0
        else:
            segment_miles = (scaled_distances[idx + 1] - scaled_distances[idx - 1]) / 2.0

        checkpoints.append(
            {
                'index': idx,
                'lat': round(lat, 6),
                'lng': round(lng, 6),
                'distance_miles': round(dist_reported, 2),
                'segment_miles': round(segment_miles, 2),
                'eta_seconds': round(eta_seconds, 1),
                'eta_iso': eta_dt.isoformat(),
                'eta_formatted': eta_dt.strftime('%Y-%m-%d %H:%M UTC'),
            }
        )

    return checkpoints
