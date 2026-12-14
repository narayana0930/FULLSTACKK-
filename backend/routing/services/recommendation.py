from typing import Any, Dict, List

from .risk_engine import (
    RISK_HIGH,
    RISK_LOW,
    RISK_MODERATE,
    RISK_NO_TRAVEL,
    RISK_SCORES,
    RISK_SEVERE,
    RISK_UNAVAILABLE,
)

NO_SAFE_ROUTE_MESSAGE = (
    'No safe route is currently available. Please reconsider the departure time.'
)


def summarize_route_risk(route: Dict[str, Any]) -> Dict[str, Any]:
    """
    Aggregate distance-weighted risk miles and overall route risk across checkpoints.
    """
    checkpoints = route.get('checkpoints') or []

    miles_by_risk = {
        RISK_LOW: 0.0,
        RISK_MODERATE: 0.0,
        RISK_HIGH: 0.0,
        RISK_SEVERE: 0.0,
        RISK_NO_TRAVEL: 0.0,
        RISK_UNAVAILABLE: 0.0,
    }

    weighted_score_sum = 0.0
    scored_miles = 0.0
    highest_score = 0
    highest_risk = RISK_UNAVAILABLE

    for cp in checkpoints:
        seg_miles = float(cp.get('segment_miles', 0.0))
        risk_level = cp.get('risk_level', RISK_UNAVAILABLE)
        risk_score = cp.get('risk_score')

        if risk_level in miles_by_risk:
            miles_by_risk[risk_level] += seg_miles
        else:
            miles_by_risk[RISK_UNAVAILABLE] += seg_miles

        if risk_score is not None:
            weighted_score_sum += float(risk_score) * seg_miles
            scored_miles += seg_miles
            if int(risk_score) > highest_score:
                highest_score = int(risk_score)
                highest_risk = risk_level

    avg_risk = (
        round(weighted_score_sum / scored_miles, 3) if scored_miles > 0 else None
    )

    has_no_travel = any(
        cp.get('risk_level') == RISK_NO_TRAVEL for cp in checkpoints
    )

    return {
        'low_miles': round(miles_by_risk[RISK_LOW], 2),
        'moderate_miles': round(miles_by_risk[RISK_MODERATE], 2),
        'high_miles': round(miles_by_risk[RISK_HIGH], 2),
        'severe_miles': round(miles_by_risk[RISK_SEVERE], 2),
        'no_travel_miles': round(miles_by_risk[RISK_NO_TRAVEL], 2),
        'unavailable_miles': round(miles_by_risk[RISK_UNAVAILABLE], 2),
        'average_risk_score': avg_risk,
        'overall_risk': RISK_NO_TRAVEL if has_no_travel else highest_risk,
        'has_no_travel': has_no_travel,
    }


def recommend_best_route(routes: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Evaluate all routes and select the safest route using the exact assessment priority:
      1. Fewest Severe miles
      2. Fewest High miles
      3. Lowest average risk
      4. Shortest travel time

    Routes containing any NO_TRAVEL condition are never recommended.
    """
    for route in routes:
        summary = summarize_route_risk(route)
        route['risk_summary'] = summary
        route['overall_risk'] = summary['overall_risk']
        route['has_no_travel'] = summary['has_no_travel']

    viable = [r for r in routes if not r.get('has_no_travel')]
    disqualified = [r for r in routes if r.get('has_no_travel')]

    if not viable:
        return {
            'recommended_route_id': None,
            'all_no_travel': True,
            'message': NO_SAFE_ROUTE_MESSAGE,
            'reason': (
                f'All {len(routes)} available route(s) encounter NO TRAVEL weather or load-wind '
                'thresholds along the corridor.'
            ),
            'ranking': [],
        }

    def sort_key(r: Dict[str, Any]):
        s = r['risk_summary']
        avg_val = (
            s['average_risk_score']
            if s['average_risk_score'] is not None
            else float('inf')
        )
        return (
            s['severe_miles'],
            s['high_miles'],
            avg_val,
            float(r.get('total_duration_seconds', float('inf'))),
        )

    ranked_viable = sorted(viable, key=sort_key)
    best = ranked_viable[0]
    bs = best['risk_summary']

    reason_parts = [
        f"{best['name']} is recommended with {bs['severe_miles']} Severe miles, "
        f"{bs['high_miles']} High miles, average risk {bs['average_risk_score']}, "
        f"and {best['duration_formatted']} travel time"
    ]
    if disqualified:
        names = ', '.join(r['name'] for r in disqualified)
        reason_parts.append(
            f'{names} excluded due to NO TRAVEL conditions'
        )
    if len(ranked_viable) > 1:
        runner = ranked_viable[1]
        rs = runner['risk_summary']
        if bs['severe_miles'] < rs['severe_miles']:
            reason_parts.append(
                f"fewer Severe miles than {runner['name']} ({rs['severe_miles']} mi)"
            )
        elif bs['high_miles'] < rs['high_miles']:
            reason_parts.append(
                f"fewer High miles than {runner['name']} ({rs['high_miles']} mi)"
            )
        elif (bs['average_risk_score'] or 0) < (rs['average_risk_score'] or 0):
            reason_parts.append(
                f"lower average risk than {runner['name']} ({rs['average_risk_score']})"
            )
        else:
            reason_parts.append(
                f"shorter travel time than {runner['name']} ({runner['duration_formatted']})"
            )

    return {
        'recommended_route_id': best['route_id'],
        'all_no_travel': False,
        'message': f"Recommended: {best['name']}",
        'reason': '; '.join(reason_parts) + '.',
        'ranking': [r['route_id'] for r in ranked_viable] + [
            r['route_id'] for r in disqualified
        ],
    }
