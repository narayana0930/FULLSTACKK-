import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { analyzeRoutes, fetchHealth, fetchRouteHistory } from '../api/client';

const RoutingContext = createContext(null);

function getDefaultDate() {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

function getDefaultTime() {
  const now = new Date();
  now.setHours(now.getHours() + 1, 0, 0, 0);
  return now.toTimeString().slice(0, 5);
}

export function RoutingProvider({ children }) {
  const [formValues, setFormValues] = useState({
    origin: '',
    destination: '',
    departureDate: getDefaultDate(),
    departureTime: getDefaultTime(),
    loadWeightLbs: '38000',
    samplingIntervalMiles: 25,
  });

  const [analysisResult, setAnalysisResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState(null);
  const [forecastHourOffset, setForecastHourOffset] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [healthStatus, setHealthStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadSystemState = useCallback(async () => {
    try {
      const health = await fetchHealth();
      setHealthStatus(health);
    } catch {
      setHealthStatus({ status: 'unreachable', ors_configured: false });
    }

    setHistoryLoading(true);
    try {
      const items = await fetchRouteHistory();
      setHistory(items);
    } catch {
      // Keep existing history if network fails
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSystemState();
  }, [loadSystemState]);

  const runAnalysis = useCallback(
    async (overrides = null) => {
      const payloadInput = overrides || formValues;
      setLoading(true);
      setErrorMessage('');
      setSelectedCheckpoint(null);

      try {
        const result = await analyzeRoutes({
          origin: payloadInput.origin.trim(),
          destination: payloadInput.destination.trim(),
          departure_date: payloadInput.departureDate,
          departure_time: payloadInput.departureTime,
          load_weight_lbs: Number(payloadInput.loadWeightLbs),
          sampling_interval_miles: Number(payloadInput.samplingIntervalMiles),
        });

        setAnalysisResult(result);
        const preferred =
          result?.recommendation?.recommended_route_id ||
          result?.routes?.[0]?.route_id ||
          null;
        setSelectedRouteId(preferred);
        setForecastHourOffset(0);
        loadSystemState();
        return result;
      } catch (err) {
        const detail =
          err?.response?.data?.error ||
          err?.response?.data?.detail ||
          err?.message ||
          'Unable to analyze routes. Please verify backend connectivity and API configuration.';
        setErrorMessage(detail);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [formValues, loadSystemState]
  );

  const loadSavedSnapshot = useCallback((record) => {
    if (!record?.payload_snapshot?.routes) return;
    setAnalysisResult(record.payload_snapshot);
    setFormValues({
      origin: record.origin_query || record.origin_label,
      destination: record.destination_query || record.destination_label,
      departureDate: (record.departure_iso || '').slice(0, 10) || getDefaultDate(),
      departureTime: (record.departure_iso || '').slice(11, 16) || getDefaultTime(),
      loadWeightLbs: String(record.load_weight_lbs || 38000),
      samplingIntervalMiles: record.sampling_interval_miles || 25,
    });
    const preferred =
      record.recommended_route_id ||
      record.payload_snapshot.routes?.[0]?.route_id ||
      null;
    setSelectedRouteId(preferred);
    setSelectedCheckpoint(null);
    setForecastHourOffset(0);
    setErrorMessage('');
  }, []);

  const selectedRoute =
    analysisResult?.routes?.find((r) => r.route_id === selectedRouteId) ||
    analysisResult?.routes?.[0] ||
    null;

  return (
    <RoutingContext.Provider
      value={{
        formValues,
        setFormValues,
        analysisResult,
        selectedRoute,
        selectedRouteId,
        setSelectedRouteId,
        selectedCheckpoint,
        setSelectedCheckpoint,
        forecastHourOffset,
        setForecastHourOffset,
        loading,
        errorMessage,
        setErrorMessage,
        healthStatus,
        history,
        historyLoading,
        runAnalysis,
        loadSavedSnapshot,
        refreshSystemState: loadSystemState,
      }}
    >
      {children}
    </RoutingContext.Provider>
  );
}

export function useRouting() {
  const ctx = useContext(RoutingContext);
  if (!ctx) {
    throw new Error('useRouting must be used inside RoutingProvider');
  }
  return ctx;
}
