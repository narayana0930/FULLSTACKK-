from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import RouteAnalysisHistory
from .services.analyzer import analyze_truck_routes
from .services.exceptions import ServiceError


@api_view(['GET'])
def health_check(request):
    """Health endpoint returning service readiness and non-secret config status."""
    provider = getattr(settings, 'ROUTING_PROVIDER', 'ors')
    mapbox_ready = bool(getattr(settings, 'MAPBOX_ACCESS_TOKEN', ''))
    ors_ready = bool(getattr(settings, 'ORS_API_KEY', ''))
    routing_configured = mapbox_ready if provider == 'mapbox' else (ors_ready or mapbox_ready)

    return Response(
        {
            'status': 'ok',
            'service': 'weather-aware-truck-routing-api',
            'timestamp': timezone.now().isoformat(),
            'routing_provider': 'mapbox' if (provider == 'mapbox' or mapbox_ready and not ors_ready) else 'ors',
            'routing_configured': routing_configured,
            'ors_configured': ors_ready,
            'mapbox_configured': mapbox_ready,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['GET'])
def route_history(request):
    """Return the most recent saved route analysis records."""
    records = RouteAnalysisHistory.objects.all()[:20]
    items = [
        {
            'id': r.id,
            'origin_query': r.origin_query,
            'destination_query': r.destination_query,
            'origin_label': r.origin_label,
            'destination_label': r.destination_label,
            'departure_iso': r.departure_iso,
            'load_weight_lbs': r.load_weight_lbs,
            'sampling_interval_miles': r.sampling_interval_miles,
            'route_count': r.route_count,
            'recommended_route_id': r.recommended_route_id,
            'all_no_travel': r.all_no_travel,
            'recommendation_summary': r.recommendation_summary,
            'payload_snapshot': r.payload_snapshot,
            'created_at': r.created_at.isoformat(),
        }
        for r in records
    ]
    return Response({'history': items}, status=status.HTTP_200_OK)


@api_view(['POST'])
def analyze_routes(request):
    """Analyze up to 3 alternative truck routes against arrival-time weather and load rules."""
    try:
        result = analyze_truck_routes(request.data)
        return Response(result, status=status.HTTP_200_OK)
    except ServiceError as exc:
        return Response({'error': exc.message}, status=exc.status_code)
    except Exception as exc:
        return Response(
            {'error': f'Unexpected server error during route analysis: {exc}'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
