import React, { useEffect } from 'react';
import { Play, Pause, SlidersHorizontal, Flame, Info } from 'lucide-react';

const METRIC_OPTIONS = [
  { id: 'risk', label: 'Combined Risk' },
  { id: 'wind', label: 'Wind (mph)' },
  { id: 'rain', label: 'Rain (in/hr)' },
  { id: 'snow', label: 'Snow (in/hr)' },
];

export default function WeatherHeatmapControl({
  forecastHourOffset,
  setForecastHourOffset,
  heatmapMetric,
  setHeatmapMetric,
  showHeatmap,
  setShowHeatmap,
  departureIso,
  selectedRoute,
}) {
  const [playing, setPlaying] = React.useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setForecastHourOffset((prev) => {
        if (prev >= 48) {
          setPlaying(false);
          return 48;
        }
        return prev + 1;
      });
    }, 350);
    return () => clearInterval(timer);
  }, [playing, setForecastHourOffset]);

  // Compute live summary stats across selected route checkpoints at the chosen forecast hour
  const checkpoints = selectedRoute?.checkpoints || [];
  const snapshots = checkpoints.map((cp) => {
    const tl = cp.hourly_timeline || [];
    return (
      tl.find((item) => item.hour_offset === forecastHourOffset) ||
      tl[Math.min(forecastHourOffset, tl.length - 1)] ||
      cp.arrival_weather ||
      {}
    );
  });

  const validSnapshots = snapshots.filter((s) => !s.unavailable);
  const maxWind = validSnapshots.length
    ? Math.max(...validSnapshots.map((s) => Number(s.wind_mph || 0))).toFixed(1)
    : 'N/A';
  const maxRain = validSnapshots.length
    ? Math.max(...validSnapshots.map((s) => Number(s.rain_in_hr || 0))).toFixed(2)
    : 'N/A';
  const maxSnow = validSnapshots.length
    ? Math.max(...validSnapshots.map((s) => Number(s.snow_in_hr || 0))).toFixed(2)
    : 'N/A';

  const selectedTimeLabel = React.useMemo(() => {
    if (!departureIso) return `+${forecastHourOffset}h`;
    const base = new Date(departureIso);
    if (Number.isNaN(base.getTime())) return `+${forecastHourOffset}h`;
    const target = new Date(base.getTime() + forecastHourOffset * 3600 * 1000);
    return `${target.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }, [departureIso, forecastHourOffset]);

  return (
    <div className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-teal-400" />
          <h3 className="text-sm font-bold text-white">
            Corridor Weather Heatmap (0–48h Forecast)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-navy-700 bg-navy-950 p-0.5">
            {METRIC_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setHeatmapMetric(m.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  heatmapMetric === m.id
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              showHeatmap
                ? 'border-teal-500/50 bg-teal-500/15 text-teal-300'
                : 'border-navy-600 bg-navy-950 text-slate-400'
            }`}
          >
            {showHeatmap ? 'Heatmap On' : 'Heatmap Off'}
          </button>
        </div>
      </div>

      {/* Slider + Play button */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (forecastHourOffset >= 48) setForecastHourOffset(0);
            setPlaying((p) => !p);
          }}
          className="rounded-lg border border-navy-600 bg-navy-950 hover:border-teal-400 p-2 text-teal-300 transition shrink-0"
          aria-label={playing ? 'Pause forecast playback' : 'Play 48h forecast'}
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>

        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium">
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-400" />
              Forecast Hour: <span className="font-mono text-teal-300">+{forecastHourOffset}h</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">{selectedTimeLabel}</span>
          </div>
          <input
            type="range"
            min="0"
            max="48"
            step="1"
            value={forecastHourOffset}
            onChange={(e) => {
              setPlaying(false);
              setForecastHourOffset(Number(e.target.value));
            }}
            className="w-full accent-teal-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Live Peak Corridor Conditions at Selected Hour */}
      <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
        <div className="rounded-lg bg-navy-950/80 border border-navy-800 px-3 py-2">
          <span className="text-[11px] text-slate-400">Peak Wind (+{forecastHourOffset}h)</span>
          <p className="font-mono font-semibold text-white mt-0.5">{maxWind} {maxWind !== 'N/A' ? 'mph' : ''}</p>
        </div>
        <div className="rounded-lg bg-navy-950/80 border border-navy-800 px-3 py-2">
          <span className="text-[11px] text-slate-400">Peak Rain (+{forecastHourOffset}h)</span>
          <p className="font-mono font-semibold text-white mt-0.5">{maxRain} {maxRain !== 'N/A' ? 'in/hr' : ''}</p>
        </div>
        <div className="rounded-lg bg-navy-950/80 border border-navy-800 px-3 py-2">
          <span className="text-[11px] text-slate-400">Peak Snow (+{forecastHourOffset}h)</span>
          <p className="font-mono font-semibold text-white mt-0.5">{maxSnow} {maxSnow !== 'N/A' ? 'in/hr' : ''}</p>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 flex items-start gap-1.5 leading-relaxed">
        <Info className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5" />
        <span>
          Corridor heatmap is approximated from Open-Meteo hourly forecasts at sampled checkpoints along{' '}
          <span className="text-slate-200 font-medium">{selectedRoute?.name || 'the selected route'}</span>{' '}
          (not a continuous radar image).
        </span>
      </p>
    </div>
  );
}
