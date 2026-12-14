import React from 'react';
import { MapPin, Clock, Wind, CloudRain, CloudSnow } from 'lucide-react';
import RiskBadge from './RiskBadge';

export default function CheckpointInspector({ checkpoint, forecastHourOffset }) {
  if (!checkpoint) {
    return (
      <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-4 text-xs text-slate-400 flex items-center gap-2">
        <MapPin className="w-4 h-4 text-teal-400 shrink-0" />
        <span>Click any checkpoint marker on the map to inspect its arrival ETA, wind, rain, snow, and risk classification explanation.</span>
      </div>
    );
  }

  const arrivalWeather = checkpoint.arrival_weather || {};
  const sliderSnapshot =
    (checkpoint.hourly_timeline || []).find((h) => h.hour_offset === forecastHourOffset) ||
    null;

  return (
    <div className="rounded-xl border border-teal-500/40 bg-navy-900/95 p-4 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-navy-800 pb-2.5">
        <div>
          <p className="text-xs font-mono text-teal-400 font-semibold">
            Checkpoint #{checkpoint.index + 1} • {checkpoint.distance_miles} mi from origin
          </p>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Coordinates: {Number(checkpoint.lat).toFixed(4)}, {Number(checkpoint.lng).toFixed(4)}
          </p>
        </div>
        <RiskBadge risk={checkpoint.risk_level} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg bg-navy-950 p-2.5 border border-navy-800">
          <span className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Clock className="w-3 h-3 text-teal-400" /> Est. Arrival
          </span>
          <p className="font-mono font-semibold text-white mt-0.5 text-[11px]">
            {checkpoint.eta_formatted || checkpoint.eta_iso}
          </p>
        </div>
        <div className="rounded-lg bg-navy-950 p-2.5 border border-navy-800">
          <span className="text-slate-400 flex items-center gap-1 text-[11px]">
            <Wind className="w-3 h-3 text-teal-400" /> Wind (at ETA)
          </span>
          <p className="font-mono font-semibold text-white mt-0.5">
            {arrivalWeather.unavailable ? 'Unavailable' : `${arrivalWeather.wind_mph ?? 'N/A'} mph`}
          </p>
        </div>
        <div className="rounded-lg bg-navy-950 p-2.5 border border-navy-800">
          <span className="text-slate-400 flex items-center gap-1 text-[11px]">
            <CloudRain className="w-3 h-3 text-cyan-400" /> Rain (at ETA)
          </span>
          <p className="font-mono font-semibold text-white mt-0.5">
            {arrivalWeather.unavailable ? 'Unavailable' : `${arrivalWeather.rain_in_hr ?? 'N/A'} in/hr`}
          </p>
        </div>
        <div className="rounded-lg bg-navy-950 p-2.5 border border-navy-800">
          <span className="text-slate-400 flex items-center gap-1 text-[11px]">
            <CloudSnow className="w-3 h-3 text-indigo-300" /> Snow (at ETA)
          </span>
          <p className="font-mono font-semibold text-white mt-0.5">
            {arrivalWeather.unavailable ? 'Unavailable' : `${arrivalWeather.snow_in_hr ?? 'N/A'} in/hr`}
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-200 leading-relaxed">
        <span className="font-semibold text-teal-300">Classification Rationale: </span>
        {checkpoint.risk_explanation}
      </p>

      {sliderSnapshot && (
        <div className="rounded-lg bg-navy-950/70 border border-navy-800 px-3 py-2 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Heatmap Slider (<span className="font-mono text-teal-300">+{forecastHourOffset}h</span>):
          </span>
          <span className="font-mono">
            {sliderSnapshot.unavailable
              ? 'Forecast Unavailable'
              : `Wind ${sliderSnapshot.wind_mph} mph • Rain ${sliderSnapshot.rain_in_hr} in/hr • Snow ${sliderSnapshot.snow_in_hr} in/hr`}
          </span>
        </div>
      )}
    </div>
  );
}
