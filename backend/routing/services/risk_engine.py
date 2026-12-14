from typing import Any, Dict, List, Optional

RISK_LOW = 'LOW'
RISK_MODERATE = 'MODERATE'
RISK_HIGH = 'HIGH'
RISK_SEVERE = 'SEVERE'
RISK_NO_TRAVEL = 'NO_TRAVEL'
RISK_UNAVAILABLE = 'UNAVAILABLE'

RISK_SCORES: Dict[str, int] = {
    RISK_LOW: 1,
    RISK_MODERATE: 2,
    RISK_HIGH: 3,
    RISK_SEVERE: 4,
    RISK_NO_TRAVEL: 5,
}

RISK_LABELS: Dict[str, str] = {
    RISK_LOW: 'Low',
    RISK_MODERATE: 'Moderate',
    RISK_HIGH: 'High',
    RISK_SEVERE: 'Severe',
    RISK_NO_TRAVEL: 'No Travel',
    RISK_UNAVAILABLE: 'Unavailable',
}


def classify_wind_risk(wind_mph: Optional[float]) -> Optional[str]:
    """
    WIND thresholds:
    - < 25 mph: LOW
    - 25-34 mph (25 <= w < 35): MODERATE
    - 35-44 mph (35 <= w < 45): HIGH
    - 45-54 mph (45 <= w < 55): SEVERE
    - >= 55 mph: NO_TRAVEL
    """
    if wind_mph is None:
        return None
    w = float(wind_mph)
    if w < 25.0:
        return RISK_LOW
    if w < 35.0:
        return RISK_MODERATE
    if w < 45.0:
        return RISK_HIGH
    if w < 55.0:
        return RISK_SEVERE
    return RISK_NO_TRAVEL


def classify_rain_risk(rain_in_hr: Optional[float]) -> Optional[str]:
    """
    RAIN thresholds (inches/hour):
    - < 0.10: LOW
    - 0.10-0.25 (0.10 <= r <= 0.25): MODERATE
    - > 0.25-0.50 (0.25 < r <= 0.50): HIGH
    - > 0.50-1.00 (0.50 < r <= 1.00): SEVERE
    - > 1.00: NO_TRAVEL
    """
    if rain_in_hr is None:
        return None
    r = float(rain_in_hr)
    if r < 0.10:
        return RISK_LOW
    if r <= 0.25:
        return RISK_MODERATE
    if r <= 0.50:
        return RISK_HIGH
    if r <= 1.00:
        return RISK_SEVERE
    return RISK_NO_TRAVEL


def classify_snow_risk(snow_in_hr: Optional[float]) -> Optional[str]:
    """
    SNOW thresholds (inches/hour):
    - < 0.5: LOW
    - 0.5-1.0 (0.5 <= s <= 1.0): MODERATE
    - > 1.0-2.0 (1.0 < s <= 2.0): HIGH
    - > 2.0-3.0 (2.0 < s <= 3.0): SEVERE
    - > 3.0: NO_TRAVEL
    """
    if snow_in_hr is None:
        return None
    s = float(snow_in_hr)
    if s < 0.5:
        return RISK_LOW
    if s <= 1.0:
        return RISK_MODERATE
    if s <= 2.0:
        return RISK_HIGH
    if s <= 3.0:
        return RISK_SEVERE
    return RISK_NO_TRAVEL


def classify_load_wind_risk(
    wind_mph: Optional[float],
    load_weight_lbs: float,
) -> Dict[str, Optional[str]]:
    """
    TRUCK LOAD RULES:
    - Wind >= 55 mph -> NO_TRAVEL for every load
    - Wind 45-54 mph (45 <= w < 55) and load > 30,000 lb -> NO_TRAVEL
    - Wind 35-44 mph (35 <= w < 45) and load > 40,000 lb -> SEVERE
    """
    if wind_mph is None:
        return {'risk': None, 'rule_note': None}

    w = float(wind_mph)
    load = float(load_weight_lbs)

    if w >= 55.0:
        return {
            'risk': RISK_NO_TRAVEL,
            'rule_note': f'Load rule: wind {w:.1f} mph (>=55 mph) prohibits travel for all loads.',
        }
    if 45.0 <= w < 55.0 and load > 30000.0:
        return {
            'risk': RISK_NO_TRAVEL,
            'rule_note': (
                f'Load rule: wind {w:.1f} mph (45-54 mph) with {load:,.0f} lb load (>30,000 lb) '
                f'escalates risk to NO TRAVEL.'
            ),
        }
    if 35.0 <= w < 45.0 and load > 40000.0:
        return {
            'risk': RISK_SEVERE,
            'rule_note': (
                f'Load rule: wind {w:.1f} mph (35-44 mph) with {load:,.0f} lb load (>40,000 lb) '
                f'escalates risk to SEVERE.'
            ),
        }
    return {'risk': None, 'rule_note': None}


def evaluate_weather_risk(
    wind_mph: Optional[float],
    rain_in_hr: Optional[float],
    snow_in_hr: Optional[float],
    load_weight_lbs: float,
) -> Dict[str, Any]:
    """
    Evaluate overall risk for a checkpoint given wind, rain, snow, and truck load weight.
    Uses the highest applicable risk across all conditions and load rules.
    """
    if wind_mph is None and rain_in_hr is None and snow_in_hr is None:
        return {
            'risk_level': RISK_UNAVAILABLE,
            'risk_score': None,
            'wind_risk': None,
            'rain_risk': None,
            'snow_risk': None,
            'load_rule_applied': False,
            'explanation': 'Weather forecast data is unavailable for this checkpoint and arrival time.',
        }

    wind_risk = classify_wind_risk(wind_mph)
    rain_risk = classify_rain_risk(rain_in_hr)
    snow_risk = classify_snow_risk(snow_in_hr)
    load_eval = classify_load_wind_risk(wind_mph, load_weight_lbs)
    load_risk = load_eval['risk']

    candidates: List[str] = [
        r for r in (wind_risk, rain_risk, snow_risk, load_risk) if r is not None
    ]
    highest_risk = max(candidates, key=lambda r: RISK_SCORES[r])

    reasons: List[str] = []
    if wind_risk is not None:
        reasons.append(f'Wind {float(wind_mph):.1f} mph ({RISK_LABELS[wind_risk]})')
    if rain_risk is not None:
        reasons.append(f'Rain {float(rain_in_hr):.2f} in/hr ({RISK_LABELS[rain_risk]})')
    if snow_risk is not None:
        reasons.append(f'Snow {float(snow_in_hr):.2f} in/hr ({RISK_LABELS[snow_risk]})')
    if load_eval['rule_note']:
        reasons.append(load_eval['rule_note'])

    explanation = '; '.join(reasons) + f'. Overall classification: {RISK_LABELS[highest_risk]}.'

    return {
        'risk_level': highest_risk,
        'risk_score': RISK_SCORES[highest_risk],
        'wind_risk': wind_risk,
        'rain_risk': rain_risk,
        'snow_risk': snow_risk,
        'load_rule_applied': load_risk is not None and (
            RISK_SCORES[load_risk] > RISK_SCORES.get(wind_risk or RISK_LOW, 0)
            or load_risk == RISK_NO_TRAVEL
        ),
        'explanation': explanation,
    }
