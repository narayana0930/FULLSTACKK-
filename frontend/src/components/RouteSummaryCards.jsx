import React from 'react';
import { CheckCircle2, Clock, Map, AlertTriangle } from 'lucide-react';
import RiskBadge from './RiskBadge';

export const ROUTE_COLORS = ['#2dd4bf', '#60a5fa', '#c084fc'];

export default function RouteSummaryCards({
  routes = [],
  selectedRouteId,
  recommendedRouteId,
  onSelectRoute,
}) {
  if (!routes.length) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {routes.map((route, idx) => {
        const isSelected = route.route_id === selectedRouteId;
        const isRecommended = route.route_id === recommendedRouteId;
        const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
        const summary = route.risk_summary || {};

        return (
          <button
            key={route.route_id}
            type="button"
            onClick={() => onSelectRoute(route.route_id)}
            className={`text-left rounded-xl border p-4 transition-all ${
              isSelected
                ? 'border-teal-400 bg-navy-800/90 shadow-lg shadow-teal-500/10 ring-1 ring-teal-400/40'
                : 'border-navy-700/80 bg-navy-900/80 hover:border-navy-500 hover:bg-navy-800/60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <h4 className="text-sm font-bold text-white">{route.name}</h4>
              </div>
              <RiskBadge risk={route.overall_risk} />
            </div>

            {isRecommended && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-teal-500/15 border border-teal-500/30 px-2 py-0.5 text-[11px] font-semibold text-teal-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Recommended Safest
              </div>
            )}

            {route.has_no_travel && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-rose-950/90 border border-rose-700/60 px-2 py-0.5 text-[11px] font-semibold text-rose-200 ml-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Contains No Travel
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-navy-950/70 p-2 border border-navy-800">
                <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <Map className="w-3 h-3" /> Distance
                </span>
                <p className="font-mono font-semibold text-slate-100 mt-0.5">
                  {route.total_distance_miles} mi
                </p>
              </div>
              <div className="rounded-lg bg-navy-950/70 p-2 border border-navy-800">
                <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                  <Clock className="w-3 h-3" /> Est. Time
                </span>
                <p className="font-mono font-semibold text-slate-100 mt-0.5">
                  {route.duration_formatted}
                </p>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-navy-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Severe: {summary.severe_miles ?? 0} mi</span>
              <span>High: {summary.high_miles ?? 0} mi</span>
              <span>Avg Risk: {summary.average_risk_score ?? 'N/A'}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
