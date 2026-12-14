import React from 'react';
import { GitCompareArrows, CheckCircle2 } from 'lucide-react';
import { useRouting } from '../context/RoutingContext';
import RiskBadge from '../components/RiskBadge';
import RecommendationBanner from '../components/RecommendationBanner';

export default function RouteComparisonPage() {
  const { analysisResult, selectedRouteId, setSelectedRouteId } = useRouting();
  const routes = analysisResult?.routes || [];
  const recommendation = analysisResult?.recommendation;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Route Comparison</h1>
        <p className="text-sm text-slate-400 mt-1">
          Side-by-side safety and travel time evaluation ranked strictly by assessment priority.
        </p>
      </div>

      {analysisResult && (
        <RecommendationBanner recommendation={recommendation} routes={routes} />
      )}

      {!routes.length ? (
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/80 p-10 text-center space-y-2">
          <GitCompareArrows className="w-9 h-9 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">No Routes to Compare</p>
          <p className="text-xs text-slate-400">
            Analyze an origin and destination in the Route Planner first.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-navy-700 bg-navy-950/60 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Route</th>
                <th className="py-3.5 px-4">Overall Risk</th>
                <th className="py-3.5 px-4">Severe Miles</th>
                <th className="py-3.5 px-4">High Miles</th>
                <th className="py-3.5 px-4">Avg Risk</th>
                <th className="py-3.5 px-4">Travel Time</th>
                <th className="py-3.5 px-4">Distance</th>
                <th className="py-3.5 px-4">No Travel Miles</th>
                <th className="py-3.5 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800 text-slate-200">
              {routes.map((route) => {
                const isRec = route.route_id === recommendation?.recommended_route_id;
                const isSel = route.route_id === selectedRouteId;
                const s = route.risk_summary || {};
                return (
                  <tr
                    key={route.route_id}
                    className={`transition ${
                      isSel ? 'bg-teal-500/10' : 'hover:bg-navy-800/40'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{route.name}</span>
                        {isRec && (
                          <span className="inline-flex items-center gap-1 rounded bg-teal-500/20 border border-teal-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                            <CheckCircle2 className="w-3 h-3" /> Recommended
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {route.checkpoints?.length || 0} checkpoints sampled
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <RiskBadge risk={route.overall_risk} />
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold">
                      {s.severe_miles ?? 0} mi
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold">
                      {s.high_miles ?? 0} mi
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {s.average_risk_score ?? 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 font-mono">{route.duration_formatted}</td>
                    <td className="py-3.5 px-4 font-mono">{route.total_distance_miles} mi</td>
                    <td className="py-3.5 px-4 font-mono text-rose-300">
                      {s.no_travel_miles ?? 0} mi
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedRouteId(route.route_id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold border transition ${
                          isSel
                            ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                            : 'border-navy-600 bg-navy-950 text-slate-300 hover:border-teal-400'
                        }`}
                      >
                        {isSel ? 'Selected' : 'Select'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
