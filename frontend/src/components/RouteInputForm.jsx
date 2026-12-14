import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Navigation, Scale, Radar, AlertCircle, Loader2 } from 'lucide-react';
import { useRouting } from '../context/RoutingContext';

const INTERVAL_OPTIONS = [10, 25, 50];

export default function RouteInputForm({ onSuccess }) {
  const { formValues, setFormValues, runAnalysis, loading } = useRouting();
  const [validationErrors, setValidationErrors] = useState({});

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = () => {
    const errors = {};
    if (!formValues.origin.trim() || formValues.origin.trim().length < 2) {
      errors.origin = 'Enter a valid origin city, address, or coordinates.';
    }
    if (!formValues.destination.trim() || formValues.destination.trim().length < 2) {
      errors.destination = 'Enter a valid destination city, address, or coordinates.';
    }
    if (
      formValues.origin.trim() &&
      formValues.destination.trim() &&
      formValues.origin.trim().toLowerCase() === formValues.destination.trim().toLowerCase()
    ) {
      errors.destination = 'Destination must differ from origin.';
    }
    if (!formValues.departureDate) {
      errors.departureDate = 'Select a departure date.';
    }
    if (!formValues.departureTime) {
      errors.departureTime = 'Select a departure time.';
    }
    const weight = Number(formValues.loadWeightLbs);
    if (Number.isNaN(weight) || weight <= 0 || weight > 120000) {
      errors.loadWeightLbs = 'Load weight must be between 1 and 120,000 lb.';
    }
    if (!INTERVAL_OPTIONS.includes(Number(formValues.samplingIntervalMiles))) {
      errors.samplingIntervalMiles = 'Choose 10, 25, or 50 miles.';
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const result = await runAnalysis();
    if (result && onSuccess) {
      onSuccess(result);
    }
  };

  const applyPreset = (origin, destination, loadWeightLbs) => {
    setFormValues((prev) => ({
      ...prev,
      origin,
      destination,
      loadWeightLbs: String(loadWeightLbs),
    }));
    setValidationErrors({});
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-navy-700/80 bg-navy-900/90 p-5 shadow-xl space-y-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-navy-700/70 pb-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-teal-400">
            Dispatch Parameters
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Evaluate 3 route corridors with arrival-time weather &amp; load rules
          </p>
        </div>
      </div>

      {/* Origin */}
      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="origin-input">
          Origin Location
        </label>
        <div className="relative">
          <MapPin className="w-4 h-4 text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="origin-input"
            type="text"
            value={formValues.origin}
            onChange={(e) => updateField('origin', e.target.value)}
            placeholder="e.g., Denver, CO"
            className="w-full rounded-lg border border-navy-600 bg-navy-950/90 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"
          />
        </div>
        {validationErrors.origin && (
          <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
            <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.origin}
          </p>
        )}
      </div>

      {/* Destination */}
      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="destination-input">
          Destination Location
        </label>
        <div className="relative">
          <Navigation className="w-4 h-4 text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="destination-input"
            type="text"
            value={formValues.destination}
            onChange={(e) => updateField('destination', e.target.value)}
            placeholder="e.g., Salt Lake City, UT"
            className="w-full rounded-lg border border-navy-600 bg-navy-950/90 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"
          />
        </div>
        {validationErrors.destination && (
          <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
            <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.destination}
          </p>
        )}
      </div>

      {/* Departure Date & Time */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="departure-date">
            Departure Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="departure-date"
              type="date"
              value={formValues.departureDate}
              onChange={(e) => updateField('departureDate', e.target.value)}
              className="w-full rounded-lg border border-navy-600 bg-navy-950/90 pl-9 pr-2.5 py-2 text-sm text-slate-100 focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"
            />
          </div>
          {validationErrors.departureDate && (
            <p className="mt-1 text-xs text-rose-400">{validationErrors.departureDate}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="departure-time">
            Departure Time
          </label>
          <div className="relative">
            <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="departure-time"
              type="time"
              value={formValues.departureTime}
              onChange={(e) => updateField('departureTime', e.target.value)}
              className="w-full rounded-lg border border-navy-600 bg-navy-950/90 pl-9 pr-2.5 py-2 text-sm text-slate-100 focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"
            />
          </div>
          {validationErrors.departureTime && (
            <p className="mt-1 text-xs text-rose-400">{validationErrors.departureTime}</p>
          )}
        </div>
      </div>

      {/* Truck Load Weight */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-medium text-slate-300" htmlFor="load-weight">
            Truck Load Weight (lb)
          </label>
          <span className="text-[11px] font-mono text-slate-400">
            {Number(formValues.loadWeightLbs || 0) > 40000
              ? 'Heavy (>40k lb rules active)'
              : Number(formValues.loadWeightLbs || 0) > 30000
              ? 'Mid-Heavy (>30k lb rules active)'
              : 'Standard load'}
          </span>
        </div>
        <div className="relative">
          <Scale className="w-4 h-4 text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="load-weight"
            type="number"
            min="1"
            max="120000"
            step="500"
            value={formValues.loadWeightLbs}
            onChange={(e) => updateField('loadWeightLbs', e.target.value)}
            placeholder="38000"
            className="w-full rounded-lg border border-navy-600 bg-navy-950/90 pl-9 pr-12 py-2 text-sm font-mono text-slate-100 focus:border-teal-400 focus:outline-none focus:ring-1 focus:ring-teal-400"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">lb</span>
        </div>
        {validationErrors.loadWeightLbs && (
          <p className="mt-1 flex items-center gap-1 text-xs text-rose-400">
            <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.loadWeightLbs}
          </p>
        )}
      </div>

      {/* Weather Sampling Interval */}
      <div>
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
          <Radar className="w-3.5 h-3.5 text-teal-400" />
          Weather Sampling Interval
        </label>
        <div className="grid grid-cols-3 gap-2">
          {INTERVAL_OPTIONS.map((miles) => {
            const active = Number(formValues.samplingIntervalMiles) === miles;
            return (
              <button
                key={miles}
                type="button"
                onClick={() => updateField('samplingIntervalMiles', miles)}
                className={`rounded-lg border py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-teal-400 bg-teal-500/20 text-teal-200 shadow-sm'
                    : 'border-navy-600 bg-navy-950/70 text-slate-300 hover:border-navy-500 hover:bg-navy-800'
                }`}
              >
                {miles} miles
              </button>
            );
          })}
        </div>
        {validationErrors.samplingIntervalMiles && (
          <p className="mt-1 text-xs text-rose-400">{validationErrors.samplingIntervalMiles}</p>
        )}
      </div>

      {/* Corridor Quick-Fill Shortcuts (inputs only; still calls live routing + weather APIs) */}
      <div className="pt-1">
        <p className="text-[11px] uppercase tracking-wider text-slate-500 mb-1.5">
          Quick Corridor Presets
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('Chicago, IL', 'Minneapolis, MN', 42000)}
            className="rounded-md border border-navy-600 bg-navy-950 px-2 py-1 text-[11px] text-slate-300 hover:border-teal-500/60 hover:text-teal-300 transition"
          >
            Chicago → Minneapolis (42k lb)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('Denver, CO', 'Cheyenne, WY', 35000)}
            className="rounded-md border border-navy-600 bg-navy-950 px-2 py-1 text-[11px] text-slate-300 hover:border-teal-500/60 hover:text-teal-300 transition"
          >
            Denver → Cheyenne (35k lb)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('Dallas, TX', 'Oklahoma City, OK', 28000)}
            className="rounded-md border border-navy-600 bg-navy-950 px-2 py-1 text-[11px] text-slate-300 hover:border-teal-500/60 hover:text-teal-300 transition"
          >
            Dallas → OKC (28k lb)
          </button>
        </div>
      </div>

      {/* Prominent Submit Button */}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-3 text-sm font-bold text-navy-950 shadow-lg shadow-teal-500/20 transition flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analyzing Corridors &amp; Weather...
          </>
        ) : (
          'Find Safest Route'
        )}
      </button>
    </form>
  );
}
