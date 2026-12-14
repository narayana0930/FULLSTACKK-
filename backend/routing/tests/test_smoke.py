from django.test import TestCase
from django.urls import reverse


class HealthAndHistorySmokeTests(TestCase):
    def test_health_endpoint(self):
        response = self.client.get(reverse('health-check'))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['status'], 'ok')
        self.assertIn('ors_configured', data)

    def test_history_endpoint_empty(self):
        response = self.client.get(reverse('routes-history'))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'history': []})
