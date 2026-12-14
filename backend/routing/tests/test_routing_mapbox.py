from unittest.mock import MagicMock, patch

from django.test import TestCase, override_settings

from routing.services.exceptions import RoutingServiceError
from routing.services.geocoding import geocode_location
from routing.services.routing_mapbox import fetch_mapbox_alternative_routes


class MapboxRoutingAndGeocodingTests(TestCase):
    @override_settings(MAPBOX_ACCESS_TOKEN='pk.test', ROUTING_PROVIDER='mapbox')
    @patch('routing.services.geocoding.requests.get')
    def test_mapbox_geocode_success(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            'features': [
                {
                    'center': [-87.6298, 41.8781],
                    'place_name': 'Chicago, Illinois, United States',
                }
            ]
        }
        mock_get.return_value = mock_resp

        res = geocode_location('Chicago, IL')
        self.assertEqual(res['label'], 'Chicago, Illinois, United States')
        self.assertAlmostEqual(res['lat'], 41.8781)
        self.assertAlmostEqual(res['lng'], -87.6298)

    @override_settings(MAPBOX_ACCESS_TOKEN='')
    def test_missing_mapbox_token_raises(self):
        with self.assertRaises(RoutingServiceError):
            fetch_mapbox_alternative_routes(
                {'lat': 41.87, 'lng': -87.62},
                {'lat': 44.97, 'lng': -93.26},
            )

    @override_settings(MAPBOX_ACCESS_TOKEN='pk.test')
    @patch('routing.services.routing_mapbox.requests.get')
    def test_mapbox_returns_distinct_alternatives_without_duplication(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            'routes': [
                {
                    'distance': 643737.0,
                    'duration': 21600.0,
                    'geometry': {
                        'coordinates': [[-87.62, 41.87], [-89.0, 43.0], [-93.26, 44.97]]
                    },
                    'legs': [],
                },
                {
                    'distance': 670000.0,
                    'duration': 22800.0,
                    'geometry': {
                        'coordinates': [[-87.62, 41.87], [-89.8, 43.2], [-93.26, 44.97]]
                    },
                    'legs': [],
                },
            ]
        }
        mock_get.return_value = mock_resp

        routes, warnings = fetch_mapbox_alternative_routes(
            {'lat': 41.87, 'lng': -87.62},
            {'lat': 44.97, 'lng': -93.26},
        )
        self.assertEqual(len(routes), 2)
        self.assertTrue(any('2 distinct route' in w for w in warnings))
