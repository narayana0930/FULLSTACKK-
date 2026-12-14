from datetime import datetime, timezone

from django.test import TestCase

from routing.services.checkpoints import generate_route_checkpoints
from routing.services.risk_engine import (
    RISK_HIGH,
    RISK_LOW,
    RISK_MODERATE,
    RISK_NO_TRAVEL,
    RISK_SEVERE,
    RISK_UNAVAILABLE,
    classify_rain_risk,
    classify_snow_risk,
    classify_wind_risk,
    evaluate_weather_risk,
)


class RiskThresholdTests(TestCase):
    def test_wind_thresholds_and_boundaries(self):
        self.assertEqual(classify_wind_risk(0.0), RISK_LOW)
        self.assertEqual(classify_wind_risk(24.99), RISK_LOW)
        self.assertEqual(classify_wind_risk(25.0), RISK_MODERATE)
        self.assertEqual(classify_wind_risk(34.0), RISK_MODERATE)
        self.assertEqual(classify_wind_risk(34.9), RISK_MODERATE)
        self.assertEqual(classify_wind_risk(35.0), RISK_HIGH)
        self.assertEqual(classify_wind_risk(44.0), RISK_HIGH)
        self.assertEqual(classify_wind_risk(44.9), RISK_HIGH)
        self.assertEqual(classify_wind_risk(45.0), RISK_SEVERE)
        self.assertEqual(classify_wind_risk(54.0), RISK_SEVERE)
        self.assertEqual(classify_wind_risk(54.9), RISK_SEVERE)
        self.assertEqual(classify_wind_risk(55.0), RISK_NO_TRAVEL)
        self.assertEqual(classify_wind_risk(75.0), RISK_NO_TRAVEL)

    def test_rain_thresholds_and_boundaries(self):
        self.assertEqual(classify_rain_risk(0.0), RISK_LOW)
        self.assertEqual(classify_rain_risk(0.09), RISK_LOW)
        self.assertEqual(classify_rain_risk(0.10), RISK_MODERATE)
        self.assertEqual(classify_rain_risk(0.25), RISK_MODERATE)
        self.assertEqual(classify_rain_risk(0.251), RISK_HIGH)
        self.assertEqual(classify_rain_risk(0.50), RISK_HIGH)
        self.assertEqual(classify_rain_risk(0.501), RISK_SEVERE)
        self.assertEqual(classify_rain_risk(1.00), RISK_SEVERE)
        self.assertEqual(classify_rain_risk(1.01), RISK_NO_TRAVEL)

    def test_snow_thresholds_and_boundaries(self):
        self.assertEqual(classify_snow_risk(0.0), RISK_LOW)
        self.assertEqual(classify_snow_risk(0.49), RISK_LOW)
        self.assertEqual(classify_snow_risk(0.50), RISK_MODERATE)
        self.assertEqual(classify_snow_risk(1.00), RISK_MODERATE)
        self.assertEqual(classify_snow_risk(1.01), RISK_HIGH)
        self.assertEqual(classify_snow_risk(2.00), RISK_HIGH)
        self.assertEqual(classify_snow_risk(2.01), RISK_SEVERE)
        self.assertEqual(classify_snow_risk(3.00), RISK_SEVERE)
        self.assertEqual(classify_snow_risk(3.01), RISK_NO_TRAVEL)

    def test_truck_load_rules_and_boundaries(self):
        # >= 55 mph is NO_TRAVEL even for light load
        r_light_55 = evaluate_weather_risk(55.0, 0.0, 0.0, 10000)
        self.assertEqual(r_light_55['risk_level'], RISK_NO_TRAVEL)

        # 45-54 mph with <= 30,000 lb stays SEVERE; > 30,000 lb becomes NO_TRAVEL
        r_48_30k = evaluate_weather_risk(48.0, 0.0, 0.0, 30000)
        self.assertEqual(r_48_30k['risk_level'], RISK_SEVERE)
        r_48_30001 = evaluate_weather_risk(48.0, 0.0, 0.0, 30001)
        self.assertEqual(r_48_30001['risk_level'], RISK_NO_TRAVEL)

        # 35-44 mph with <= 40,000 lb stays HIGH; > 40,000 lb becomes SEVERE
        r_38_40k = evaluate_weather_risk(38.0, 0.0, 0.0, 40000)
        self.assertEqual(r_38_40k['risk_level'], RISK_HIGH)
        r_38_40001 = evaluate_weather_risk(38.0, 0.0, 0.0, 40001)
        self.assertEqual(r_38_40001['risk_level'], RISK_SEVERE)

    def test_overlapping_conditions_take_highest_risk(self):
        # Moderate wind (28 mph), Severe rain (0.75 in/hr), High snow (1.5 in/hr) -> SEVERE
        res = evaluate_weather_risk(28.0, 0.75, 1.5, 25000)
        self.assertEqual(res['risk_level'], RISK_SEVERE)

        # Moderate wind, Low rain, No Travel snow (3.5 in/hr) -> NO_TRAVEL
        res2 = evaluate_weather_risk(28.0, 0.05, 3.5, 25000)
        self.assertEqual(res2['risk_level'], RISK_NO_TRAVEL)

    def test_unavailable_weather_returns_unavailable(self):
        res = evaluate_weather_risk(None, None, None, 35000)
        self.assertEqual(res['risk_level'], RISK_UNAVAILABLE)
        self.assertIsNone(res['risk_score'])


class CheckpointGenerationTests(TestCase):
    def _sample_route(self):
        # ~69.1 miles per degree latitude -> 1.0 deg lat ~ 69.1 miles
        return {
            'route_id': 'route_1',
            'name': 'Route 1',
            'geometry': [
                [40.0, -88.0],
                [40.5, -88.0],
                [41.0, -88.0],
            ],
            'total_distance_miles': 69.09,
            'total_duration_seconds': 3600.0,
            'steps': [],
        }

    def test_checkpoint_intervals_10_25_50(self):
        dep = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
        route = self._sample_route()

        for interval in (10, 25, 50):
            cps = generate_route_checkpoints(route, interval, dep)
            self.assertGreaterEqual(len(cps), 2)
            self.assertEqual(cps[0]['distance_miles'], 0.0)
            self.assertEqual(cps[0]['eta_seconds'], 0.0)
            self.assertAlmostEqual(cps[-1]['distance_miles'], 69.09, places=1)
            self.assertAlmostEqual(cps[-1]['eta_seconds'], 3600.0, places=1)
            # Sum of segment weights equals total distance
            total_seg = sum(cp['segment_miles'] for cp in cps)
            self.assertAlmostEqual(total_seg, 69.09, delta=0.2)

    def test_eta_uses_cumulative_travel_time(self):
        dep = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
        route = {
            'route_id': 'route_1',
            'name': 'Route 1',
            'geometry': [
                [40.0, -88.0],
                [40.5, -88.0],
                [41.0, -88.0],
            ],
            'total_distance_miles': 69.09,
            'total_duration_seconds': 5400.0,
            'steps': [
                {'start_idx': 0, 'end_idx': 1, 'distance_m': 55597, 'duration_s': 1800.0},
                {'start_idx': 1, 'end_idx': 2, 'distance_m': 55597, 'duration_s': 3600.0},
            ],
        }
        cps = generate_route_checkpoints(route, 25, dep)
        # First checkpoint is at departure 08:00; final checkpoint arrives 90 min later at 09:30
        self.assertEqual(cps[0]['eta_iso'], '2026-12-15T08:00:00+00:00')
        self.assertEqual(cps[-1]['eta_iso'], '2026-12-15T09:30:00+00:00')
