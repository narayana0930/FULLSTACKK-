import React from 'react';
import { ClipboardList, MapPin } from 'lucide-react';
import { useRouting } from '../context/RoutingContext';
import RiskBadge from '../components/RiskBadge';

export default function TripDetailsPage() {
  const { analysisResult, selectedRoute, setSelectedRouteId } = useRouting();
  const routes = analysisResult?.routes || [];
  const checkpoints = selectedRoute?.checkpoints || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Trip Details &amp; Checkpoints</h1>
          <p className="text-sm text-slate-400 mt-1">
            Arrival-time manifest for every sampled checkpoint along the selected truck corridor.
          </p>
        </div>

        {routes.length > 0 && (
          <select
            value={selectedRoute?.route_id || ''}
            onChange={(e) => setSelectedRouteId(e.target.value)}
            className="rounded-lg border border-navy-600 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-100 focus:border-teal-400 focus:outline-none"
          >
            {routes.map((r) => (
              <option key={r.route_id} value={r.route_id}>
                {r.name} — {r.total_distance_miles} mi ({r.duration_formatted})
              </option>
            ))}
          </select>
        )}
      </div>

      {!selectedRoute ? (
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/80 p-10 text-center space-y-2">
          <ClipboardList className="w-9 h-9 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">No Trip Manifest Loaded</p>
          <p className="text-xs text-slate-400">
            Generate routes in the Route Planner to inspect checkpoint ETAs and risk explanations.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-navy-700 bg-navy-950/60 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Coordinates / Segment</th>
                <th className="py-3 px-4">Dist. from Origin</th>
                <th className="py-3 px-4">Est. Arrival (ETA)</th>
                <th className="py-3 px-4">Wind</th>
                <th className="py-3 px-4">Rain</th>
                <th className="py-3 px-4">Snow</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Classification Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800 text-slate-200">
              {checkpoints.map((cp) => {
                const w = cp.arrival_weather || {};
                return (
                  <tr key={cp.index} className="hover:bg-navy-800/40 transition align-top">
                    <td className="py-3 px-4 font-mono text-teal-400 font-semibold">
                      {cp.index + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-200">
                        <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        {Number(cp.lat).toFixed(4)}, {Number(cp.lng).toFixed(4)}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Segment weight: {cp.segment_miles} mi
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono">{cp.distance_miles} mi</td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {cp.eta_formatted || cp.eta_iso}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {w.unavailable ? 'N/A' : `${w.wind_mph ?? 'N/A'} mph`}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {w.unavailable ? 'N/A' : `${w.rain_in_hr ?? 'N/A'} in/h`}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {w.unavailable ? 'N/A' : `${w.snow_in_hr ?? 'N/A'} in/h`}
                    </td>
                    <td className="py-3 px-4">
                      <RiskBadge risk={cp.risk_level} />
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs leading-relaxed">
                      {cp.risk_explanation}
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
