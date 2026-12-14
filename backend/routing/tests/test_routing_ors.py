from unittest.mock import MagicMock, patch

from django.test import TestCase, override_settings

from routing.services.exceptions import GeocodingError, RoutingServiceError
from routing.services.geocoding import geocode_location
from routing.services.routing_ors import fetch_alternative_routes


class GeocodingServiceTests(TestCase):
    def test_coordinate_string_parsed_directly(self):
        res = geocode_location('41.8781, -87.6298')
        self.assertAlmostEqual(res['lat'], 41.8781, places=4)
        self.assertAlmostEqual(res['lng'], -87.6298, places=4)

    def test_out_of_range_coordinates_raise(self):
        with self.assertRaises(GeocodingError):
            geocode_location('95.0, -87.6')

    @override_settings(ORS_API_KEY='test-key', ROUTING_PROVIDER='ors', MAPBOX_ACCESS_TOKEN='')
    @patch('routing.services.geocoding.requests.get')
    def test_ors_geocode_success(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            'features': [
                {
                    'geometry': {'coordinates': [-87.6298, 41.8781]},
                    'properties': {'label': 'Chicago, IL, USA'},
                }
            ]
        }
        mock_get.return_value = mock_resp
        res = geocode_location('Chicago, IL')
        self.assertEqual(res['label'], 'Chicago, IL, USA')
        self.assertAlmostEqual(res['lat'], 41.8781)
        self.assertAlmostEqual(res['lng'], -87.6298)


class RoutingOrsServiceTests(TestCase):
    @override_settings(ORS_API_KEY='')
    def test_missing_api_key_raises_error(self):
        with self.assertRaises(RoutingServiceError):
            fetch_alternative_routes(
                {'lat': 41.87, 'lng': -87.62},
                {'lat': 44.97, 'lng': -93.26},
            )

    @override_settings(ORS_API_KEY='test-key')
    @patch('routing.services.routing_ors.requests.post')
    def test_never_duplicates_identical_routes(self, mock_post):
        identical_feature = {
            'geometry': {'coordinates': [[-87.62, 41.87], [-89.0, 43.0], [-93.26, 44.97]]},
            'properties': {
                'summary': {'distance': 643737.0, 'duration': 21600.0},
                'segments': [],
            },
        }
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            'features': [identical_feature, identical_feature]
        }
        mock_post.return_value = mock_resp

        routes, warnings = fetch_alternative_routes(
            {'lat': 41.87, 'lng': -87.62},
            {'lat': 44.97, 'lng': -93.26},
        )
        self.assertEqual(len(routes), 1)
        self.assertTrue(any('1 distinct route' in w for w in warnings))

    @override_settings(ORS_API_KEY='test-key')
    @patch('routing.services.routing_ors.requests.post')
    def test_ors_unauthorized_raises_routing_error(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 401
        mock_post.return_value = mock_resp

        with self.assertRaises(RoutingServiceError):
            fetch_alternative_routes(
                {'lat': 41.87, 'lng': -87.62},
                {'lat': 44.97, 'lng': -93.26},
            )
