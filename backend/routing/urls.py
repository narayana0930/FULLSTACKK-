from django.urls import path

from . import views

urlpatterns = [
    path('health/', views.health_check, name='health-check'),
    path('routes/analyze/', views.analyze_routes, name='routes-analyze'),
    path('routes/history/', views.route_history, name='routes-history'),
]
