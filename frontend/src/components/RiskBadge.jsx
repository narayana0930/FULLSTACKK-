import React from 'react';

export const RISK_STYLES = {
  LOW: {
    label: 'Low Risk',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    dot: 'bg-emerald-400',
    hex: '#22c55e',
  },
  MODERATE: {
    label: 'Moderate Risk',
    badge: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    dot: 'bg-yellow-400',
    hex: '#eab308',
  },
  HIGH: {
    label: 'High Risk',
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    dot: 'bg-orange-400',
    hex: '#f97316',
  },
  SEVERE: {
    label: 'Severe Risk',
    badge: 'bg-red-500/15 text-red-300 border-red-500/40',
    dot: 'bg-red-500',
    hex: '#ef4444',
  },
  NO_TRAVEL: {
    label: 'No Travel',
    badge: 'bg-rose-950/90 text-rose-200 border-rose-600/70',
    dot: 'bg-rose-700',
    hex: '#991b1b',
  },
  UNAVAILABLE: {
    label: 'Data Unavailable',
    badge: 'bg-slate-700/40 text-slate-300 border-slate-500/40',
    dot: 'bg-slate-400',
    hex: '#94a3b8',
  },
};

export function normalizeRiskKey(risk) {
  if (!risk) return 'UNAVAILABLE';
  const upper = String(risk).toUpperCase().replace(/\s+/g, '_');
  return RISK_STYLES[upper] ? upper : 'UNAVAILABLE';
}

export default function RiskBadge({ risk, size = 'sm' }) {
  const key = normalizeRiskKey(risk);
  const style = RISK_STYLES[key];
  const sizeClass =
    size === 'lg'
      ? 'px-3 py-1 text-xs font-semibold tracking-wide'
      : 'px-2.5 py-0.5 text-[11px] font-semibold tracking-wide';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border uppercase ${style.badge} ${sizeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
