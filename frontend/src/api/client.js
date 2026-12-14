import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchHealth() {
  const { data } = await apiClient.get('/health/');
  return data;
}

export async function fetchRouteHistory() {
  const { data } = await apiClient.get('/routes/history/');
  return data.history || [];
}

export async function analyzeRoutes(payload) {
  const { data } = await apiClient.post('/routes/analyze/', payload);
  return data;
}

export default apiClient;
