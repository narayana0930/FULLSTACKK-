from datetime import datetime, timezone
from typing import Any, Dict

from .exceptions import ValidationServiceError

ALLOWED_INTERVALS = {10, 25, 50}


def validate_analyze_payload(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and normalize /api/routes/analyze/ request payload."""
    if not isinstance(data, dict):
        raise ValidationServiceError('Request body must be a JSON object.')

    origin = str(data.get('origin') or '').strip()
    destination = str(data.get('destination') or '').strip()
    departure_date = str(data.get('departure_date') or '').strip()
    departure_time = str(data.get('departure_time') or '').strip()

    if len(origin) < 2:
        raise ValidationServiceError('Origin location is required.')
    if len(destination) < 2:
        raise ValidationServiceError('Destination location is required.')
    if origin.lower() == destination.lower():
        raise ValidationServiceError('Origin and destination must be different.')

    if not departure_date or not departure_time:
        raise ValidationServiceError('Departure date and time are required.')

    try:
        departure_dt = datetime.strptime(
            f'{departure_date} {departure_time}', '%Y-%m-%d %H:%M'
        ).replace(tzinfo=timezone.utc)
    except ValueError as exc:
        raise ValidationServiceError(
            'Departure date must be YYYY-MM-DD and time must be HH:MM (24-hour).'
        ) from exc

    try:
        load_weight_lbs = float(data.get('load_weight_lbs'))
    except (TypeError, ValueError) as exc:
        raise ValidationServiceError('Truck load weight must be a valid number in pounds.') from exc

    if load_weight_lbs <= 0 or load_weight_lbs > 120000:
        raise ValidationServiceError('Truck load weight must be between 1 and 120,000 lb.')

    try:
        sampling_interval_miles = int(data.get('sampling_interval_miles'))
    except (TypeError, ValueError) as exc:
        raise ValidationServiceError('Weather sampling interval must be 10, 25, or 50 miles.') from exc

    if sampling_interval_miles not in ALLOWED_INTERVALS:
        raise ValidationServiceError('Weather sampling interval must be 10, 25, or 50 miles.')

    return {
        'origin': origin,
        'destination': destination,
        'departure_dt': departure_dt,
        'departure_iso': departure_dt.isoformat(),
        'load_weight_lbs': load_weight_lbs,
        'sampling_interval_miles': sampling_interval_miles,
    }
