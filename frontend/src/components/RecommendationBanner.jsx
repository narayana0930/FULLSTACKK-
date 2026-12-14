import React from 'react';
import { ShieldCheck, AlertOctagon, Info } from 'lucide-react';
import RiskBadge from './RiskBadge';

export default function RecommendationBanner({ recommendation, routes = [] }) {
  if (!recommendation) return null;

  const allNoTravel = Boolean(recommendation.all_no_travel);
  const recommendedRoute = routes.find(
    (r) => r.route_id === recommendation.recommended_route_id
  );

  if (allNoTravel) {
    return (
      <div className="rounded-xl border border-rose-600/70 bg-rose-950/60 p-4 sm:p-5 shadow-lg">
        <div className="flex items-start gap-3.5">
          <div className="rounded-lg bg-rose-900/80 p-2 text-rose-200 shrink-0">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-rose-100">
                No safe route is currently available. Please reconsider the departure time.
              </h3>
              <RiskBadge risk="NO_TRAVEL" />
            </div>
            <p className="text-xs sm:text-sm text-rose-200/90 leading-relaxed">
              {recommendation.reason ||
                'Every available corridor encounters No Travel weather or load-wind thresholds.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-teal-500/40 bg-gradient-to-r from-navy-900 via-navy-900 to-teal-950/40 p-4 sm:p-5 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="rounded-lg bg-teal-500/20 border border-teal-400/40 p-2 text-teal-300 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
                Recommended Safest Route
              </span>
              {recommendedRoute && <RiskBadge risk={recommendedRoute.overall_risk} />}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
              {recommendedRoute?.name || recommendation.recommended_route_id}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed flex items-start gap-1.5">
              <Info className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>{recommendation.reason}</span>
            </p>
          </div>
        </div>

        {recommendedRoute && (
          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0 rounded-lg border border-navy-700 bg-navy-950/70 px-4 py-2.5 text-center">
            <div>
              <p className="text-[10px] uppercase text-slate-400">Distance</p>
              <p className="text-sm font-mono font-semibold text-white">
                {recommendedRoute.total_distance_miles} mi
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-400">Travel Time</p>
              <p className="text-sm font-mono font-semibold text-white">
                {recommendedRoute.duration_formatted}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-400">Severe / High</p>
              <p className="text-sm font-mono font-semibold text-teal-300">
                {recommendedRoute.risk_summary?.severe_miles ?? 0} /{' '}
                {recommendedRoute.risk_summary?.high_miles ?? 0} mi
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
