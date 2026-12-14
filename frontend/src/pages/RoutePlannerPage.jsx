import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { useRouting } from '../context/RoutingContext';
import RouteInputForm from '../components/RouteInputForm';
import RecommendationBanner from '../components/RecommendationBanner';
import RouteSummaryCards from '../components/RouteSummaryCards';
import RouteMap from '../components/RouteMap';
import WeatherHeatmapControl from '../components/WeatherHeatmapControl';
import CheckpointInspector from '../components/CheckpointInspector';

export default function RoutePlannerPage() {
  const {
    analysisResult,
    selectedRoute,
    selectedRouteId,
    setSelectedRouteId,
    selectedCheckpoint,
    setSelectedCheckpoint,
    forecastHourOffset,
    setForecastHourOffset,
    loading,
    errorMessage,
  } = useRouting();

  const [heatmapMetric, setHeatmapMetric] = useState('risk');
  const [showHeatmap, setShowHeatmap] = useState(true);

  const routes = analysisResult?.routes || [];
  const recommendation = analysisResult?.recommendation || null;
  const warnings = analysisResult?.warnings || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Route Planner</h1>
        <p className="text-sm text-slate-400 mt-1">
          Compare up to three alternative corridors with arrival-time weather checkpoints and truck load safety rules.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-600/60 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
          {errorMessage}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}

      {analysisResult && (
        <RecommendationBanner recommendation={recommendation} routes={routes} />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4 space-y-4">
          <RouteInputForm />
          {analysisResult && (
            <WeatherHeatmapControl
              forecastHourOffset={forecastHourOffset}
              setForecastHourOffset={setForecastHourOffset}
              heatmapMetric={heatmapMetric}
              setHeatmapMetric={setHeatmapMetric}
              showHeatmap={showHeatmap}
              setShowHeatmap={setShowHeatmap}
              departureIso={analysisResult.departure_iso}
              selectedRoute={selectedRoute}
            />
          )}
        </div>

        <div className="xl:col-span-8 space-y-4">
          <RouteMap
            loading={loading}
            errorMessage={errorMessage}
            analysisResult={analysisResult}
            selectedRouteId={selectedRouteId}
            onSelectRoute={(id) => {
              setSelectedRouteId(id);
              setSelectedCheckpoint(null);
            }}
            onSelectCheckpoint={setSelectedCheckpoint}
            forecastHourOffset={forecastHourOffset}
            heatmapMetric={heatmapMetric}
            showHeatmap={showHeatmap}
          />

          {analysisResult && (
            <CheckpointInspector
              checkpoint={selectedCheckpoint}
              forecastHourOffset={forecastHourOffset}
            />
          )}

          <RouteSummaryCards
            routes={routes}
            selectedRouteId={selectedRouteId}
            recommendedRouteId={recommendation?.recommended_route_id}
            onSelectRoute={(id) => {
              setSelectedRouteId(id);
              setSelectedCheckpoint(null);
            }}
          />
        </div>
      </div>
    </div>
  );
}
