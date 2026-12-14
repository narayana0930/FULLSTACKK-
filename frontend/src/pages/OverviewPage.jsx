import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Route,
  ShieldCheck,
  AlertTriangle,
  History,
  Weight,
} from 'lucide-react';
import { useRouting } from '../context/RoutingContext';
import RiskBadge from '../components/RiskBadge';

export default function OverviewPage() {
  const navigate = useNavigate();
  const { analysisResult, history, historyLoading, loadSavedSnapshot, healthStatus } =
    useRouting();

  const totalRoutesAnalyzed = analysisResult?.routes?.length || 0;
  const recommendedRoute = analysisResult?.routes?.find(
    (r) => r.route_id === analysisResult?.recommendation?.recommended_route_id
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Dispatch Operations Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor weather-aware corridor risk, load-weight wind thresholds, and recent dispatch analyses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/planner')}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-400 px-4 py-2.5 text-sm font-bold text-navy-950 shadow-lg shadow-teal-500/20 transition self-start sm:self-auto"
        >
          Open Route Planner
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Active Corridor Options</span>
            <Route className="w-4 h-4 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {totalRoutesAnalyzed || '—'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {analysisResult
              ? `${analysisResult.origin?.label} → ${analysisResult.destination?.label}`
              : 'No active route query yet'}
          </p>
        </div>

        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Recommended Route Safety</span>
            <ShieldCheck className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mt-2">
            {analysisResult?.recommendation?.all_no_travel ? (
              <RiskBadge risk="NO_TRAVEL" size="lg" />
            ) : recommendedRoute ? (
              <RiskBadge risk={recommendedRoute.overall_risk} size="lg" />
            ) : (
              <span className="text-2xl font-bold font-mono text-slate-500">—</span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {recommendedRoute
              ? `${recommendedRoute.name} • ${recommendedRoute.duration_formatted}`
              : 'Run a route analysis to classify corridor risk'}
          </p>
        </div>

        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Load Weight Rule Tier</span>
            <Weight className="w-4 h-4 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {analysisResult?.load_weight_lbs
              ? `${Number(analysisResult.load_weight_lbs).toLocaleString()} lb`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            &gt;30k lb: 45–54 mph No Travel • &gt;40k lb: 35–44 mph Severe
          </p>
        </div>

        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Saved Dispatch Runs</span>
            <History className="w-4 h-4 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {historyLoading ? '...' : history.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Routing API:{' '}
            <span className="font-mono text-slate-200">
              {healthStatus?.routing_configured || healthStatus?.mapbox_configured || healthStatus?.ors_configured
                ? healthStatus?.routing_provider === 'mapbox'
                  ? 'Mapbox Ready'
                  : 'OpenRouteService Ready'
                : 'Key Required'}
            </span>
          </p>
        </div>
      </div>

      {/* Recent Route History */}
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-navy-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">Recent Route Analyses</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Select a previous evaluation to inspect its routes, checkpoints, and weather risk breakdown.
            </p>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Clock className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No route analyses recorded yet</p>
            <p className="text-xs text-slate-500">
              Submit an origin and destination in the Route Planner to generate and log your first analysis.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-navy-800">
            {history.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-navy-800/40 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {item.origin_label} → {item.destination_label}
                    </span>
                    {item.all_no_travel ? (
                      <RiskBadge risk="NO_TRAVEL" />
                    ) : (
                      <span className="text-[11px] font-mono rounded bg-teal-500/15 text-teal-300 border border-teal-500/30 px-2 py-0.5">
                        {item.recommended_route_id || 'Evaluated'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 font-mono">
                    Departure: {item.departure_iso} • Load: {Number(item.load_weight_lbs).toLocaleString()} lb • Interval: {item.sampling_interval_miles} mi • {item.route_count} routes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    loadSavedSnapshot(item);
                    navigate('/planner');
                  }}
                  className="rounded-lg border border-navy-600 bg-navy-950 hover:border-teal-400 px-3 py-1.5 text-xs font-semibold text-teal-300 transition self-start sm:self-auto"
                >
                  Load in Planner
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Risk Priority Reminder */}
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/70 p-5 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1 leading-relaxed">
          <p className="font-semibold text-white">Assessment Recommendation Priority</p>
          <p>
            Every viable route (excluding any corridor with <span className="text-rose-300 font-semibold">NO TRAVEL</span> checkpoints) is ranked strictly by:
            (1) Fewest Severe miles, (2) Fewest High miles, (3) Lowest average risk score, and (4) Shortest travel time.
          </p>
        </div>
      </div>
    </div>
  );
}
