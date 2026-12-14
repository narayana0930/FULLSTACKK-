from django.db import models


class RouteAnalysisHistory(models.Model):
    """Persists completed route analysis requests and recommendation summaries."""

    origin_query = models.CharField(max_length=255)
    destination_query = models.CharField(max_length=255)
    origin_label = models.CharField(max_length=255)
    destination_label = models.CharField(max_length=255)
    departure_iso = models.CharField(max_length=64)
    load_weight_lbs = models.FloatField()
    sampling_interval_miles = models.IntegerField()
    route_count = models.IntegerField(default=0)
    recommended_route_id = models.CharField(max_length=64, blank=True, default='')
    all_no_travel = models.BooleanField(default=False)
    recommendation_summary = models.TextField(blank=True, default='')
    payload_snapshot = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.origin_label} -> {self.destination_label} ({self.created_at:%Y-%m-%d %H:%M})"
