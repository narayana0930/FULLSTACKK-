from unittest.mock import MagicMock, patch

from django.test import TestCase, override_settings
from django.urls import reverse

from routing.services.recommendation import (
    NO_SAFE_ROUTE_MESSAGE,
    recommend_best_route,
)
from routing.services.risk_engine import (
    RISK_HIGH,
    RISK_LOW,
    RISK_MODERATE,
    RISK_NO_TRAVEL,
    RISK_SEVERE,
)


def _make_route(route_id, name, duration_s, checkpoint_specs):
    """Helper building route dict with (segment_miles, risk_level, risk_score) checkpoints."""
    cps = []
    for idx, (seg_mi, r_level, r_score) in enumerate(checkpoint_specs):
        cps.append(
            {
                'index': idx,
                'segment_miles': seg_mi,
                'risk_level': r_level,
                'risk_score': r_score,
            }
        )
    return {
        'route_id': route_id,
        'name': name,
        'total_duration_seconds': duration_s,
        'duration_formatted': f'{int(duration_s // 3600)}h {int((duration_s % 3600) // 60):02d}m',
        'checkpoints': cps,
    }


class RouteRecommendationTests(TestCase):
    def test_no_travel_route_is_never_recommended_even_if_fastest(self):
        r1 = _make_route(
            'route_1',
            'Route 1',
            3600,
            [(50.0, RISK_LOW, 1), (10.0, RISK_NO_TRAVEL, 5)],
        )
        r2 = _make_route(
            'route_2',
            'Route 2',
            7200,
            [(50.0, RISK_SEVERE, 4), (50.0, RISK_HIGH, 3)],
        )
        rec = recommend_best_route([r1, r2])
        self.assertFalse(rec['all_no_travel'])
        self.assertEqual(rec['recommended_route_id'], 'route_2')

    def test_all_no_travel_returns_exact_message(self):
        r1 = _make_route('route_1', 'Route 1', 3600, [(25.0, RISK_NO_TRAVEL, 5)])
        r2 = _make_route('route_2', 'Route 2', 4000, [(25.0, RISK_NO_TRAVEL, 5)])
        rec = recommend_best_route([r1, r2])
        self.assertTrue(rec['all_no_travel'])
        self.assertIsNone(rec['recommended_route_id'])
        self.assertEqual(rec['message'], NO_SAFE_ROUTE_MESSAGE)

    def test_priority_1_fewest_severe_miles_beats_marker_count_and_time(self):
        # Route 1 has 2 severe checkpoints of 10 mi each = 20 severe miles
        # Route 2 has 1 severe checkpoint of 35 mi = 35 severe miles (even though fewer markers!)
        r1 = _make_route(
            'route_1',
            'Route 1',
            7200,
            [(10.0, RISK_SEVERE, 4), (10.0, RISK_SEVERE, 4), (80.0, RISK_LOW, 1)],
        )
        r2 = _make_route(
            'route_2',
            'Route 2',
            3600,
            [(35.0, RISK_SEVERE, 4), (65.0, RISK_LOW, 1)],
        )
        rec = recommend_best_route([r1, r2])
        self.assertEqual(rec['recommended_route_id'], 'route_1')

    def test_priority_2_fewest_high_miles_tiebreaker(self):
        r1 = _make_route(
            'route_1',
            'Route 1',
            3600,
            [(10.0, RISK_SEVERE, 4), (40.0, RISK_HIGH, 3), (50.0, RISK_LOW, 1)],
        )
        r2 = _make_route(
            'route_2',
            'Route 2',
            5400,
            [(10.0, RISK_SEVERE, 4), (15.0, RISK_HIGH, 3), (75.0, RISK_LOW, 1)],
        )
        rec = recommend_best_route([r1, r2])
        self.assertEqual(rec['recommended_route_id'], 'route_2')

    def test_priority_3_lowest_average_risk_tiebreaker(self):
        r1 = _make_route(
            'route_1',
            'Route 1',
            3600,
            [(50.0, RISK_MODERATE, 2), (50.0, RISK_MODERATE, 2)],
        )
        r2 = _make_route(
            'route_2',
            'Route 2',
            4500,
            [(80.0, RISK_LOW, 1), (20.0, RISK_MODERATE, 2)],
        )
        rec = recommend_best_route([r1, r2])
        self.assertEqual(rec['recommended_route_id'], 'route_2')

    def test_priority_4_shortest_travel_time_tiebreaker(self):
        r1 = _make_route(
            'route_1',
            'Route 1',
            5400,
            [(50.0, RISK_LOW, 1), (50.0, RISK_LOW, 1)],
        )
        r2 = _make_route(
            'route_2',
            'Route 2',
            4200,
            [(50.0, RISK_LOW, 1), (50.0, RISK_LOW, 1)],
        )
        rec = recommend_best_route([r1, r2])
        self.assertEqual(rec['recommended_route_id'], 'route_2')


class AnalyzeEndpointIntegrationTests(TestCase):
    def test_validation_rejects_invalid_interval(self):
        resp = self.client.post(
            reverse('routes-analyze'),
            data={
                'origin': '41.87, -87.62',
                'destination': '43.03, -87.90',
                'departure_date': '2026-12-15',
                'departure_time': '08:00',
                'load_weight_lbs': 35000,
                'sampling_interval_miles': 15,
            },
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('error', resp.json())

    @override_settings(ORS_API_KEY='test-key', ROUTING_PROVIDER='ors', MAPBOX_ACCESS_TOKEN='')
    @patch('routing.services.weather_open_meteo.requests.get')
    @patch('routing.services.routing_ors.requests.post')
    def test_full_analyze_pipeline_and_history_persistence(self, mock_post, mock_get):
        ors_resp = MagicMock()
        ors_resp.status_code = 200
        ors_resp.json.return_value = {
            'features': [
                {
                    'geometry': {
                        'coordinates': [[-87.62, 41.87], [-87.80, 42.45], [-87.90, 43.03]]
                    },
                    'properties': {
                        'summary': {'distance': 144840.0, 'duration': 5400.0},
                        'segments': [],
                    },
                },
                {
                    'geometry': {
                        'coordinates': [[-87.62, 41.87], [-88.20, 42.45], [-87.90, 43.03]]
                    },
                    'properties': {
                        'summary': {'distance': 160934.0, 'duration': 6000.0},
                        'segments': [],
                    },
                },
            ]
        }
        mock_post.return_value = ors_resp

        # Open-Meteo returns calmer winds for every point
        om_resp = MagicMock()
        om_resp.status_code = 200
        om_resp.json.side_effect = lambda: [
            {
                'hourly_units': {'wind_speed_10m': 'mph', 'rain': 'mm', 'snowfall': 'cm'},
                'hourly': {
                    'time': [
                        '2026-12-15T08:00',
                        '2026-12-15T09:00',
                        '2026-12-15T10:00',
                    ],
                    'wind_speed_10m': [12.0, 14.0, 16.0],
                    'rain': [0.0, 0.0, 0.0],
                    'snowfall': [0.0, 0.0, 0.0],
                },
            }
            for _ in range(12)
        ]
        mock_get.return_value = om_resp

        resp = self.client.post(
            reverse('routes-analyze'),
            data={
                'origin': '41.87, -87.62',
                'destination': '43.03, -87.90',
                'departure_date': '2026-12-15',
                'departure_time': '08:00',
                'load_weight_lbs': 35000,
                'sampling_interval_miles': 50,
            },
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(len(data['routes']), 2)
        self.assertEqual(data['recommendation']['recommended_route_id'], 'route_1')

        # Verify persisted in /api/routes/history/
        hist_resp = self.client.get(reverse('routes-history'))
        self.assertEqual(hist_resp.status_code, 200)
        self.assertEqual(len(hist_resp.json()['history']), 1)
