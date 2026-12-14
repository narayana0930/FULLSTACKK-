import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RoutingProvider } from './context/RoutingContext';
import Layout from './components/Layout';
import OverviewPage from './pages/OverviewPage';
import RoutePlannerPage from './pages/RoutePlannerPage';
import WeatherAnalysisPage from './pages/WeatherAnalysisPage';
import RouteComparisonPage from './pages/RouteComparisonPage';
import TripDetailsPage from './pages/TripDetailsPage';

export default function App() {
  return (
    <RoutingProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/planner" element={<RoutePlannerPage />} />
          <Route path="/weather" element={<WeatherAnalysisPage />} />
          <Route path="/comparison" element={<RouteComparisonPage />} />
          <Route path="/trip" element={<TripDetailsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </RoutingProvider>
  );
}
