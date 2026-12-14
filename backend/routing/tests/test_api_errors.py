from unittest.mock import MagicMock, patch

import requests
from django.test import TestCase, override_settings
from django.urls import reverse


class ApiErrorAndArrivalTimeTests(TestCase):
    def test_rejects_identical_origin_and_destination(self):
        resp = self.client.post(
            reverse('routes-analyze'),
            data={
                'origin': 'Chicago, IL',
                'destination': 'chicago, il',
                'departure_date': '2026-12-15',
                'departure_time': '08:00',
                'load_weight_lbs': 35000,
                'sampling_interval_miles': 25,
            },
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('different', resp.json()['error'].lower())

    @override_settings(ORS_API_KEY='test-key', ROUTING_PROVIDER='ors', MAPBOX_ACCESS_TOKEN='')
    @patch('routing.services.routing_ors.requests.post')
    def test_ors_network_failure_returns_502(self, mock_post):
        mock_post.side_effect = requests.RequestException('Connection timed out')
        resp = self.client.post(
            reverse('routes-analyze'),
            data={
                'origin': '41.87, -87.62',
                'destination': '43.03, -87.90',
                'departure_date': '2026-12-15',
                'departure_time': '08:00',
                'load_weight_lbs': 35000,
                'sampling_interval_miles': 25,
            },
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 502)
        self.assertIn('error', resp.json())

    @override_settings(ORS_API_KEY='test-key', ROUTING_PROVIDER='ors', MAPBOX_ACCESS_TOKEN='')
    @patch('routing.services.weather_open_meteo.requests.get')
    @patch('routing.services.routing_ors.requests.post')
    def test_open_meteo_500_returns_502(self, mock_post, mock_get):
        ors_resp = MagicMock()
        ors_resp.status_code = 200
        ors_resp.json.return_value = {
            'features': [
                {
                    'geometry': {'coordinates': [[-87.62, 41.87], [-87.90, 43.03]]},
                    'properties': {'summary': {'distance': 80000.0, 'duration': 3600.0}, 'segments': []},
                }
            ]
        }
        mock_post.return_value = ors_resp

        om_resp = MagicMock()
        om_resp.status_code = 500
        mock_get.return_value = om_resp

        resp = self.client.post(
            reverse('routes-analyze'),
            data={
                'origin': '41.87, -87.62',
                'destination': '43.03, -87.90',
                'departure_date': '2026-12-15',
                'departure_time': '08:00',
                'load_weight_lbs': 35000,
                'sampling_interval_miles': 25,
            },
            content_type='application/json',
        )
        self.assertEqual(resp.status_code, 502)
        self.assertIn('Open-Meteo', resp.json()['error'])

    @override_settings(ORS_API_KEY='test-key', ROUTING_PROVIDER='ors', MAPBOX_ACCESS_TOKEN='')
    @patch('routing.services.weather_open_meteo.requests.get')
    @patch('routing.services.routing_ors.requests.post')
    def test_checkpoint_weather_evaluated_at_arrival_time_not_departure(
        self, mock_post, mock_get
    ):
        # Trip takes 2 hours (08:00 -> 10:00). At 08:00 wind is 10 mph (LOW),
        # at 10:00 wind is 50 mph (SEVERE; >30k lb -> NO_TRAVEL).
        ors_resp = MagicMock()
        ors_resp.status_code = 200
        ors_resp.json.return_value = {
            'features': [
                {
                    'geometry': {'coordinates': [[-87.62, 41.87], [-87.90, 43.03]]},
                    'properties': {'summary': {'distance': 160934.0, 'duration': 7200.0}, 'segments': []},
                }
            ]
        }
        mock_post.return_value = ors_resp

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
                    'wind_speed_10m': [10.0, 20.0, 50.0],
                    'rain': [0.0, 0.0, 0.0],
                    'snowfall': [0.0, 0.0, 0.0],
                },
            }
            for _ in range(10)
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
        cps = data['routes'][0]['checkpoints']
        self.assertEqual(cps[0]['risk_level'], 'LOW')
        self.assertEqual(cps[-1]['risk_level'], 'NO_TRAVEL')
        self.assertTrue(data['recommendation']['all_no_travel'])
