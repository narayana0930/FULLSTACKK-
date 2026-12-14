import React from 'react';
import { Wind, CloudRain, CloudSnow, SlidersHorizontal, ShieldAlert } from 'lucide-react';
import { useRouting } from '../context/RoutingContext';
import RiskBadge from '../components/RiskBadge';

export default function WeatherAnalysisPage() {
  const {
    analysisResult,
    selectedRoute,
    setSelectedRouteId,
    forecastHourOffset,
    setForecastHourOffset,
  } = useRouting();

  const routes = analysisResult?.routes || [];
  const checkpoints = selectedRoute?.checkpoints || [];

  const getCheckpointForecastAtOffset = (cp) => {
    const timeline = cp.hourly_timeline || [];
    if (!timeline.length) return cp.arrival_weather || {};
    return (
      timeline.find((entry) => entry.hour_offset === forecastHourOffset) ||
      timeline[Math.min(forecastHourOffset, timeline.length - 1)] ||
      cp.arrival_weather ||
      {}
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Weather Analysis</h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect wind, rainfall, and snowfall intensity across sampled route checkpoints and forecast horizons.
          </p>
        </div>

        {routes.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Active Route:</span>
            <select
              value={selectedRoute?.route_id || ''}
              onChange={(e) => setSelectedRouteId(e.target.value)}
              className="rounded-lg border border-navy-600 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              {routes.map((r) => (
                <option key={r.route_id} value={r.route_id}>
                  {r.name} ({r.total_distance_miles} mi)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 0-48 Hour Corridor Forecast Slider */}
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-teal-400" />
            <h2 className="text-sm font-bold text-white">0–48 Hour Forecast Horizon</h2>
          </div>
          <span className="font-mono text-xs font-semibold text-teal-300 bg-teal-500/15 border border-teal-500/30 rounded-md px-2.5 py-1">
            +{forecastHourOffset}h from Departure
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="48"
          step="1"
          value={forecastHourOffset}
          onChange={(e) => setForecastHourOffset(Number(e.target.value))}
          className="w-full accent-teal-400 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] font-mono text-slate-500">
          <span>0h (Departure)</span>
          <span>12h</span>
          <span>24h</span>
          <span>36h</span>
          <span>48h</span>
        </div>
      </div>

      {/* Checkpoint Weather Breakdown */}
      {!selectedRoute ? (
        <div className="rounded-xl border border-navy-700/80 bg-navy-900/80 p-10 text-center space-y-2">
          <Wind className="w-9 h-9 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">No Route Selected</p>
          <p className="text-xs text-slate-400">
            Run a route evaluation in the Route Planner to inspect checkpoint weather forecasts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {checkpoints.map((cp) => {
            const w = getCheckpointForecastAtOffset(cp);
            return (
              <div
                key={cp.index}
                className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-teal-400">
                      Checkpoint #{cp.index + 1} • {cp.distance_miles} mi
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Arrival: {cp.eta_formatted || cp.eta_iso}
                    </p>
                  </div>
                  <RiskBadge risk={w.risk_level || cp.risk_level} />
                </div>

                {w.unavailable ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    Forecast data unavailable for this timestamp/location.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-navy-950 p-2 border border-navy-800">
                      <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                        <Wind className="w-3 h-3 text-teal-400" /> Wind
                      </span>
                      <p className="font-mono font-semibold text-white mt-0.5">
                        {w.wind_mph ?? 'N/A'} mph
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-950 p-2 border border-navy-800">
                      <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                        <CloudRain className="w-3 h-3 text-cyan-400" /> Rain
                      </span>
                      <p className="font-mono font-semibold text-white mt-0.5">
                        {w.rain_in_hr ?? 'N/A'} in/h
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-950 p-2 border border-navy-800">
                      <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                        <CloudSnow className="w-3 h-3 text-indigo-300" /> Snow
                      </span>
                      <p className="font-mono font-semibold text-white mt-0.5">
                        {w.snow_in_hr ?? 'N/A'} in/h
                      </p>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-300 leading-relaxed border-t border-navy-800 pt-2">
                  {w.explanation || cp.risk_explanation}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Exact Risk & Load Threshold Reference */}
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-teal-400" />
          <h2 className="text-sm font-bold text-white">Risk Classification &amp; Truck Load Thresholds</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-navy-700 text-slate-400">
                <th className="py-2 pr-4">Condition</th>
                <th className="py-2 px-3 text-emerald-300">Low</th>
                <th className="py-2 px-3 text-yellow-300">Moderate</th>
                <th className="py-2 px-3 text-orange-300">High</th>
                <th className="py-2 px-3 text-red-300">Severe</th>
                <th className="py-2 px-3 text-rose-300">No Travel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800 font-mono text-slate-200">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Wind Speed</td>
                <td className="py-2.5 px-3">&lt; 25 mph</td>
                <td className="py-2.5 px-3">25–34 mph</td>
                <td className="py-2.5 px-3">35–44 mph</td>
                <td className="py-2.5 px-3">45–54 mph</td>
                <td className="py-2.5 px-3">&ge; 55 mph</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Rainfall Rate</td>
                <td className="py-2.5 px-3">&lt; 0.10 in/hr</td>
                <td className="py-2.5 px-3">0.10–0.25</td>
                <td className="py-2.5 px-3">&gt; 0.25–0.50</td>
                <td className="py-2.5 px-3">&gt; 0.50–1.00</td>
                <td className="py-2.5 px-3">&gt; 1.00</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Snowfall Rate</td>
                <td className="py-2.5 px-3">&lt; 0.5 in/hr</td>
                <td className="py-2.5 px-3">0.5–1.0</td>
                <td className="py-2.5 px-3">&gt; 1.0–2.0</td>
                <td className="py-2.5 px-3">&gt; 2.0–3.0</td>
                <td className="py-2.5 px-3">&gt; 3.0</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400">
          Load Rules: Wind &ge; 55 mph = NO TRAVEL for any load; Wind 45–54 mph + Load &gt; 30,000 lb = NO TRAVEL; Wind 35–44 mph + Load &gt; 40,000 lb = SEVERE.
        </p>
      </div>
    </div>
  );
}
