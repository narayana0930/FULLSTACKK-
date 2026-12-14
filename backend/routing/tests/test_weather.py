from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

from django.test import TestCase

from routing.services.weather_open_meteo import (
    _convert_precip_to_in_hr,
    _convert_wind_to_mph,
    fetch_weather_forecasts_for_points,
    lookup_weather_at_time,
)


class WeatherIntegrationTests(TestCase):
    def test_unit_conversions(self):
        self.assertAlmostEqual(_convert_wind_to_mph(50.0, 'mph'), 50.0, places=3)
        self.assertAlmostEqual(_convert_wind_to_mph(80.4672, 'km/h'), 50.0, places=2)
        self.assertAlmostEqual(_convert_precip_to_in_hr(25.4, 'mm'), 1.0, places=3)
        self.assertAlmostEqual(_convert_precip_to_in_hr(2.54, 'cm'), 1.0, places=3)

    @patch('routing.services.weather_open_meteo.requests.get')
    def test_batch_weather_lookup_matches_arrival_hour(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = [
            {
                'hourly_units': {
                    'wind_speed_10m': 'mph',
                    'rain': 'mm',
                    'snowfall': 'cm',
                },
                'hourly': {
                    'time': ['2026-12-15T10:00', '2026-12-15T12:00'],
                    'wind_speed_10m': [15.0, 38.5],
                    'rain': [0.0, 12.7],
                    'snowfall': [0.0, 2.54],
                },
            }
        ]
        mock_get.return_value = mock_resp

        dep = datetime(2026, 12, 15, 10, 0, tzinfo=timezone.utc)
        eta = datetime(2026, 12, 15, 12, 20, tzinfo=timezone.utc)
        maps = fetch_weather_forecasts_for_points([(41.8, -87.6)], dep, eta)

        self.assertEqual(len(maps), 1)
        weather_at_eta = lookup_weather_at_time(maps[0], eta)
        self.assertFalse(weather_at_eta['unavailable'])
        self.assertAlmostEqual(weather_at_eta['wind_mph'], 38.5, places=2)
        self.assertAlmostEqual(weather_at_eta['rain_in_hr'], 0.5, places=2)
        self.assertAlmostEqual(weather_at_eta['snow_in_hr'], 1.0, places=2)

    def test_missing_timestamp_returns_unavailable_never_invents_values(self):
        dep = datetime(2026, 12, 15, 10, 0, tzinfo=timezone.utc)
        res = lookup_weather_at_time({}, dep)
        self.assertTrue(res['unavailable'])
        self.assertIsNone(res['wind_mph'])
        self.assertIsNone(res['rain_in_hr'])
        self.assertIsNone(res['snow_in_hr'])
