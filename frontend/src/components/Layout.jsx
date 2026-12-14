import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Route,
  CloudLightning,
  GitCompareArrows,
  ClipboardList,
  Truck,
  Menu,
  X,
  Activity,
} from 'lucide-react';
import { useRouting } from '../context/RoutingContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/planner', label: 'Route Planner', icon: Route },
  { to: '/weather', label: 'Weather Analysis', icon: CloudLightning },
  { to: '/comparison', label: 'Route Comparison', icon: GitCompareArrows },
  { to: '/trip', label: 'Trip Details', icon: ClipboardList },
];

export default function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { healthStatus, analysisResult } = useRouting();

  const apiHealthy = healthStatus?.status === 'ok';
  const routingReady = Boolean(
    healthStatus?.routing_configured ||
      healthStatus?.mapbox_configured ||
      healthStatus?.ors_configured
  );
  const providerLabel =
    healthStatus?.routing_provider === 'mapbox' ? 'Mapbox Routing' : 'OpenRouteService';

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between border-b border-navy-800 bg-navy-900 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
            <Truck className="w-4 h-4 text-teal-400" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">RouteGuard AI</p>
            <p className="text-[11px] text-slate-400">Weather-Aware Fleet Routing</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg border border-navy-700 bg-navy-800 p-2 text-slate-300"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'block' : 'hidden'
        } lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-navy-800 bg-navy-900/95 z-30`}
      >
        <div className="hidden lg:flex items-center gap-3 px-5 py-5 border-b border-navy-800">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-400/25 to-cyan-500/10 border border-teal-400/40 flex items-center justify-center">
            <Truck className="w-5 h-5 text-teal-400" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">RouteGuard AI</p>
            <p className="text-[11px] text-slate-400">Commercial Dispatch Suite</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30 shadow-sm'
                    : 'text-slate-300 hover:bg-navy-800/80 hover:text-white border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* System Readiness Footer */}
        <div className="p-4 border-t border-navy-800 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-teal-400" />
              Backend API
            </span>
            <span
              className={`font-mono font-medium ${
                apiHealthy ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {apiHealthy ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">{providerLabel}</span>
            <span
              className={`font-mono font-medium ${
                routingReady ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {routingReady ? 'CONFIGURED' : 'KEY NEEDED'}
            </span>
          </div>
          {analysisResult?.origin?.label && (
            <div className="pt-2 border-t border-navy-800/80">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Active Corridor</p>
              <p className="text-xs text-slate-200 truncate mt-0.5">
                {analysisResult.origin.label} → {analysisResult.destination?.label}
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-7">{children}</div>
      </main>
    </div>
  );
}
