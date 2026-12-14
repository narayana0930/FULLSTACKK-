import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Marker,
  Popup,
  useMap,
} from 'react-leaflet';
import { Loader2, AlertTriangle, MapPin } from 'lucide-react';
import { RISK_STYLES, normalizeRiskKey } from './RiskBadge';
import { ROUTE_COLORS } from './RouteSummaryCards';

function createEndpointIcon(color, text) {
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};color:#060c18;font-weight:800;font-size:11px;width:26px;height:26px;border-radius:9999px;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.6);">${text}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

const ORIGIN_ICON = createEndpointIcon('#2dd4bf', 'A');
const DEST_ICON = createEndpointIcon('#f43f5e', 'B');

function FitBounds({ routes, origin, destination }) {
  const map = useMap();

  useEffect(() => {
    const pts = [];
    if (origin?.lat && origin?.lng) pts.push([origin.lat, origin.lng]);
    if (destination?.lat && destination?.lng) pts.push([destination.lat, destination.lng]);
    routes.forEach((r) => {
      (r.geometry || []).forEach((coord) => pts.push(coord));
    });
    if (pts.length >= 2) {
      const bounds = L.latLngBounds(pts);
      map.fitBounds(bounds, { padding: [36, 36] });
    }
  }, [map, routes, origin, destination]);

  return null;
}

function getMetricColor(snapshot, metric) {
  if (!snapshot || snapshot.unavailable) return '#94a3b8';

  if (metric === 'wind') {
    const w = Number(snapshot.wind_mph || 0);
    if (w >= 55) return '#991b1b';
    if (w >= 45) return '#ef4444';
    if (w >= 35) return '#f97316';
    if (w >= 25) return '#eab308';
    return '#22c55e';
  }
  if (metric === 'rain') {
    const r = Number(snapshot.rain_in_hr || 0);
    if (r > 1.0) return '#991b1b';
    if (r > 0.5) return '#ef4444';
    if (r > 0.25) return '#f97316';
    if (r >= 0.1) return '#eab308';
    return '#22c55e';
  }
  if (metric === 'snow') {
    const s = Number(snapshot.snow_in_hr || 0);
    if (s > 3.0) return '#991b1b';
    if (s > 2.0) return '#ef4444';
    if (s > 1.0) return '#f97316';
    if (s >= 0.5) return '#eab308';
    return '#22c55e';
  }

  const key = normalizeRiskKey(snapshot.risk_level);
  return RISK_STYLES[key]?.hex || '#94a3b8';
}

function buildHeatmapSegments(geometry, checkpoints, forecastHourOffset, metric) {
  if (!geometry?.length || !checkpoints?.length) return [];

  // Map each checkpoint to its closest geometry vertex index
  const cpVertexIndices = checkpoints.map((cp) => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < geometry.length; i += 1) {
      const dLat = geometry[i][0] - cp.lat;
      const dLng = geometry[i][1] - cp.lng;
      const distSq = dLat * dLat + dLng * dLng;
      if (distSq < bestDist) {
        bestDist = distSq;
        bestIdx = i;
      }
    }
    return bestIdx;
  });

  const segments = [];
  for (let i = 0; i < checkpoints.length; i += 1) {
    const startIdx = i === 0 ? 0 : Math.floor((cpVertexIndices[i - 1] + cpVertexIndices[i]) / 2);
    const endIdx =
      i === checkpoints.length - 1
        ? geometry.length - 1
        : Math.ceil((cpVertexIndices[i] + cpVertexIndices[i + 1]) / 2);

    const slice = geometry.slice(startIdx, Math.max(startIdx + 2, endIdx + 1));
    if (slice.length < 2) continue;

    const cp = checkpoints[i];
    const timeline = cp.hourly_timeline || [];
    const snapshot =
      timeline.find((entry) => entry.hour_offset === forecastHourOffset) ||
      timeline[Math.min(forecastHourOffset, timeline.length - 1)] ||
      cp.arrival_weather ||
      {};

    segments.push({
      id: `${i}-${startIdx}-${endIdx}`,
      positions: slice,
      color: getMetricColor(snapshot, metric),
    });
  }
  return segments;
}

export default function RouteMap({
  loading,
  errorMessage,
  analysisResult,
  selectedRouteId,
  onSelectRoute,
  onSelectCheckpoint,
  forecastHourOffset,
  heatmapMetric,
  showHeatmap,
}) {
  const routes = analysisResult?.routes || [];
  const origin = analysisResult?.origin || null;
  const destination = analysisResult?.destination || null;
  const selectedRoute =
    routes.find((r) => r.route_id === selectedRouteId) || routes[0] || null;

  const heatmapSegments = useMemo(() => {
    if (!showHeatmap || !selectedRoute) return [];
    return buildHeatmapSegments(
      selectedRoute.geometry,
      selectedRoute.checkpoints,
      forecastHourOffset,
      heatmapMetric
    );
  }, [showHeatmap, selectedRoute, forecastHourOffset, heatmapMetric]);

  if (loading) {
    return (
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 h-[480px] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <Loader2 className="w-10 h-10 text-teal-400 animate-spin" />
        <p className="text-sm font-semibold text-white">
          Generating Routes &amp; Weather Forecasts...
        </p>
        <p className="text-xs text-slate-400 max-w-sm">
          Fetching OpenRouteService corridors, sampling checkpoints, and scoring arrival-time Open-Meteo weather.
        </p>
      </div>
    );
  }

  if (errorMessage && !routes.length) {
    return (
      <div className="rounded-xl border border-rose-700/60 bg-navy-900/90 h-[480px] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-11 h-11 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-rose-200">Route Evaluation Failed</p>
        <p className="text-xs text-slate-300 max-w-md leading-relaxed">{errorMessage}</p>
      </div>
    );
  }

  if (!routes.length) {
    return (
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 h-[480px] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400">
          <MapPin className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-white">Interactive Corridor Map Ready</h3>
        <p className="text-xs text-slate-400 max-w-md leading-relaxed">
          Enter your origin, destination, departure schedule, and truck load weight, then click{' '}
          <span className="text-teal-300 font-semibold">Find Safest Route</span> to view all route options, risk-colored checkpoints, and the 0–48h weather heatmap.
        </p>
      </div>
    );
  }

  const center = origin ? [origin.lat, origin.lng] : [39.8283, -98.5795];

  return (
    <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 overflow-hidden shadow-xl relative">
      <div className="h-[500px] w-full relative z-0">
        <MapContainer
          center={center}
          zoom={6}
          className="h-full w-full"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitBounds routes={routes} origin={origin} destination={destination} />

          {/* Draw all alternative routes */}
          {routes.map((route, idx) => {
            const isSelected = route.route_id === selectedRoute?.route_id;
            const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
            return (
              <Polyline
                key={route.route_id}
                positions={route.geometry}
                pathOptions={{
                  color,
                  weight: isSelected ? 5 : 3.5,
                  opacity: isSelected ? 0.95 : 0.45,
                  dashArray: isSelected ? undefined : '6 6',
                }}
                eventHandlers={{
                  click: () => onSelectRoute(route.route_id),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-teal-300">{route.name}</p>
                    <p>Distance: {route.total_distance_miles} mi</p>
                    <p>Travel Time: {route.duration_formatted}</p>
                    <p>Overall Risk: {route.overall_risk}</p>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

          {/* Synchronized Weather Heatmap Ribbon + Glow Plumes for Selected Route */}
          {showHeatmap &&
            heatmapSegments.map((seg) => (
              <Polyline
                key={`heat-${seg.id}`}
                positions={seg.positions}
                interactive={false}
                pathOptions={{
                  color: seg.color,
                  weight: 22,
                  opacity: 0.34,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            ))}

          {/* Origin and Destination Markers */}
          {origin && (
            <Marker position={[origin.lat, origin.lng]} icon={ORIGIN_ICON}>
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-bold text-teal-300">Origin</p>
                  <p>{origin.label}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {destination && (
            <Marker position={[destination.lat, destination.lng]} icon={DEST_ICON}>
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-bold text-rose-300">Destination</p>
                  <p>{destination.label}</p>
                  {selectedRoute && (
                    <>
                      <p>Total Distance: {selectedRoute.total_distance_miles} mi</p>
                      <p>Est. Duration: {selectedRoute.duration_formatted}</p>
                    </>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          {/* Selected Route Risk-Colored Checkpoints */}
          {(selectedRoute?.checkpoints || []).map((cp) => {
            const w = cp.arrival_weather || {};
            const riskKey = normalizeRiskKey(cp.risk_level);
            const markerColor = RISK_STYLES[riskKey]?.hex || '#94a3b8';

            const sliderEntry =
              (cp.hourly_timeline || []).find((h) => h.hour_offset === forecastHourOffset) ||
              null;
            const plumeColor = showHeatmap
              ? getMetricColor(sliderEntry || w, heatmapMetric)
              : markerColor;

            return (
              <React.Fragment key={`${selectedRoute.route_id}-cp-${cp.index}`}>
                {showHeatmap && (
                  <CircleMarker
                    center={[cp.lat, cp.lng]}
                    radius={18}
                    interactive={false}
                    pathOptions={{
                      color: plumeColor,
                      fillColor: plumeColor,
                      fillOpacity: 0.22,
                      weight: 0,
                    }}
                  />
                )}
                <CircleMarker
                  center={[cp.lat, cp.lng]}
                  radius={7}
                  pathOptions={{
                    color: '#060c18',
                    weight: 2,
                    fillColor: markerColor,
                    fillOpacity: 0.95,
                  }}
                  eventHandlers={{
                    click: () => onSelectCheckpoint(cp),
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[210px]">
                      <p className="font-bold text-teal-300">
                        Checkpoint #{cp.index + 1} ({cp.distance_miles} mi)
                      </p>
                      <p className="text-slate-300 font-mono text-[11px]">
                        {Number(cp.lat).toFixed(4)}, {Number(cp.lng).toFixed(4)}
                      </p>
                      <p>ETA: {cp.eta_formatted || cp.eta_iso}</p>
                      {w.unavailable ? (
                        <p className="italic text-slate-400">Weather data unavailable</p>
                      ) : (
                        <>
                          <p>Wind: {w.wind_mph} mph</p>
                          <p>Rain: {w.rain_in_hr} in/hr</p>
                          <p>Snow: {w.snow_in_hr} in/hr</p>
                        </>
                      )}
                      <p className="font-semibold">Risk: {RISK_STYLES[riskKey]?.label}</p>
                      <p className="text-[11px] text-slate-300 leading-snug pt-1 border-t border-navy-700">
                        {cp.risk_explanation}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              </React.Fragment>
            );
          })}
        </MapContainer>
      </div>

      {/* Compact Legend Bar */}
      <div className="border-t border-navy-800 bg-navy-950/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-400 font-semibold uppercase tracking-wider">Risk Legend:</span>
          {['LOW', 'MODERATE', 'HIGH', 'SEVERE', 'NO_TRAVEL'].map((key) => (
            <span key={key} className="inline-flex items-center gap-1.5 text-slate-200">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: RISK_STYLES[key].hex }}
              />
              {RISK_STYLES[key].label}
            </span>
          ))}
        </div>
        {selectedRoute && (
          <div className="text-slate-300 font-mono">
            Highlighted: <span className="text-teal-300 font-semibold">{selectedRoute.name}</span> ({selectedRoute.total_distance_miles} mi • {selectedRoute.duration_formatted})
          </div>
        )}
      </div>
    </div>
  );
}
