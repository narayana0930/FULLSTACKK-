# Weather-Aware Truck Routing System (RouteGuard AI)

A full-stack commercial logistics and dispatch platform built with **React + Vite + Tailwind CSS + Leaflet** and **Python + Django + Django REST Framework** that evaluates up to three alternative truck routes against arrival-time weather forecasts, truck load weight rules, and travel duration.

---

## 1. Project Overview & Problem Statement

Commercial freight carriers face severe safety and schedule risks from high winds, heavy rain, and winter storms—particularly when hauling heavy loads. Standard navigation tools optimize purely for shortest distance or fastest ETA without considering how weather evolves along a multi-hour corridor or how cargo weight amplifies crosswind rollover risk.

**RouteGuard AI** solves this by:
1. Fetching up to **three genuine alternative routes** from OpenRouteService.
2. Sampling **weather checkpoints** every `10`, `25`, or `50` miles and computing each checkpoint's **estimated arrival time (ETA)** from cumulative route duration.
3. Fetching **Open-Meteo hourly weather forecasts** matching each checkpoint's arrival hour (wind speed in mph, rainfall in in/hr, snowfall in in/hr) plus a **0–48 hour corridor forecast timeline**.
4. Classifying every checkpoint using exact weather thresholds and **truck load weight escalation rules**.
5. Recommending the safest route strictly by assessment priority while excluding any route with **No Travel** segments.

---

## 2. Key Features

- **Dispatch Input Dashboard**: Origin, destination, departure date/time, truck load weight (lb), and selectable weather sampling interval (`10`, `25`, or `50` miles) with client- and server-side validation.
- **Multi-Route Generation (OpenRouteService)**: Up to 3 distinct route corridors with distance, travel duration, and geometry; never duplicates a single route when fewer than 3 alternatives exist.
- **Arrival-Time Weather Integration (Open-Meteo)**: Batched hourly forecast retrieval evaluated at each checkpoint's estimated arrival time, with explicit `"Unavailable"` reporting when forecast data is missing or out of range.
- **Weather & Truck Load Risk Engine**:
  - **Wind**: `<25` Low, `25–34` Moderate, `35–44` High, `45–54` Severe, `>=55 mph` No Travel
  - **Rain**: `<0.10` Low, `0.10–0.25` Moderate, `>0.25–0.50` High, `>0.50–1.00` Severe, `>1.00 in/hr` No Travel
  - **Snow**: `<0.5` Low, `0.5–1.0` Moderate, `>1.0–2.0` High, `>2.0–3.0` Severe, `>3.0 in/hr` No Travel
  - **Load Rules**:
    - Wind `>= 55 mph` → **No Travel** for every load
    - Wind `45–54 mph` and load `> 30,000 lb` → **No Travel**
    - Wind `35–44 mph` and load `> 40,000 lb` → **Severe**
  - **Overlapping Conditions**: Highest applicable risk level applies.
- **Route Recommendation Engine**:
  - Excludes all routes containing `NO_TRAVEL` conditions.
  - Ranks viable routes by: `(1) Fewest Severe miles → (2) Fewest High miles → (3) Lowest distance-weighted average risk → (4) Shortest travel time`.
  - Displays `"No safe route is currently available. Please reconsider the departure time."` if all routes contain `NO_TRAVEL`.
- **Interactive Leaflet Map & 0–48h Corridor Weather Heatmap**:
  - Displays all alternative routes in distinct colors, risk-colored checkpoint markers, origin/destination markers, route selection highlighting, and detailed checkpoint popups/inspector.
  - Synchronized **0–48 hour forecast slider** (with play/pause animation and Risk / Wind / Rain / Snow metric modes).
- **5 Enterprise Dashboard Views**: `Overview`, `Route Planner`, `Weather Analysis`, `Route Comparison`, and `Trip Details`, backed by persisted route analysis history (`GET /api/routes/history/`).

---

## 3. Technology Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, Leaflet, React Leaflet, Lucide Icons
- **Backend**: Python 3.14, Django 5, Django REST Framework, Django CORS Headers, Requests, python-dotenv, Gunicorn, WhiteNoise
- **External APIs**:
  - [Mapbox Directions & Geocoding API](https://www.mapbox.com/) or [OpenRouteService API](https://openrouteservice.org/) (Routing & Geocoding)
  - [Open-Meteo Forecast API](https://open-meteo.com/) (Hourly Wind, Rain, Snowfall)
  - [OpenStreetMap](https://www.openstreetmap.org/) (Map tiles & Nominatim geocoding fallback)

---

## 4. Architecture & Project Structure

```text
weather-aware-truck-routing/
├── backend/
│   ├── config/                     # Django project settings, URLs, WSGI
│   ├── routing/
│   │   ├── models.py               # RouteAnalysisHistory persistence model
│   │   ├── views.py                # /api/health/, /api/routes/analyze/, /api/routes/history/
│   │   ├── urls.py
│   │   ├── services/
│   │   │   ├── analyzer.py         # End-to-end analysis orchestration pipeline
│   │   │   ├── checkpoints.py      # Distance sampling (10/25/50 mi) & cumulative ETA engine
│   │   │   ├── geocoding.py        # ORS Geocode + Nominatim + lat/lng parser
│   │   │   ├── recommendation.py   # Distance-weighted route ranking & NO_TRAVEL handling
│   │   │   ├── risk_engine.py      # Wind/Rain/Snow thresholds & truck load rules
│   │   │   ├── routing_ors.py      # OpenRouteService directions & deduplication
│   │   │   ├── validation.py       # Request payload validation
│   │   │   └── weather_open_meteo.py # Batched Open-Meteo client & unit conversions
│   │   └── tests/                  # 31 automated unit & integration tests
│   ├── Procfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js           # Axios API client
│   │   ├── context/RoutingContext.jsx
│   │   ├── components/             # Layout, RouteMap, WeatherHeatmapControl, RouteInputForm, etc.
│   │   └── pages/                  # Overview, RoutePlanner, WeatherAnalysis, RouteComparison, TripDetails
│   ├── vercel.json
│   └── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## 5. API Endpoints

- `GET /api/health/` — Service readiness check and `ors_configured` boolean.
- `POST /api/routes/analyze/` — Validates inputs, geocodes origin/destination, retrieves up to 3 alternative routes, samples checkpoints, evaluates Open-Meteo arrival weather & risk rules, returns recommendation, and saves history.
- `GET /api/routes/history/` — Returns the 20 most recent saved route evaluations.

---

## 6. Installation & Local Setup

### Prerequisites
- Python 3.12+ (tested on Python 3.14)
- Node.js 20+ & npm
- A **Mapbox access token** (https://account.mapbox.com/) or **OpenRouteService / HeiGIT API key** (https://account.heigit.org/)

### Environment Variables
Copy `.env.example` to `backend/.env` (and optionally `frontend/.env` if customizing `VITE_API_BASE_URL`):

| Variable | Required | Description |
| --- | --- | --- |
| `ROUTING_PROVIDER` | No | `mapbox` (default when `MAPBOX_ACCESS_TOKEN` is set) or `ors` |
| `MAPBOX_ACCESS_TOKEN` | Yes (for Mapbox) | Mapbox API access token (kept strictly on backend) |
| `ORS_API_KEY` | Yes (for ORS) | HeiGIT / OpenRouteService API token (kept strictly on backend) |
| `ORS_BASE_URL` | No | Defaults to `https://api.heigit.org/openrouteservice` |
| `ORS_GEOCODE_URL` | No | Defaults to `https://api.heigit.org/pelias/v1/search` |
| `OPEN_METEO_BASE_URL` | No | Defaults to `https://api.open-meteo.com/v1/forecast` |
| `DJANGO_SECRET_KEY` | Yes (prod) | Django secret key |
| `DJANGO_DEBUG` | No | `True` for local dev, `False` for production |
| `DJANGO_ALLOWED_HOSTS` | No | Comma-separated hostnames |
| `CORS_ALLOWED_ORIGINS` | No | Allowed frontend origins (e.g., `http://localhost:5173`) |
| `VITE_API_BASE_URL` | No | Frontend API base URL (defaults to `/api` via Vite proxy in dev) |

### Run Backend (Django)
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 8000
```
*(If creating a fresh venv: `python -m venv .venv`, `.\.venv\Scripts\pip.exe install -r requirements.txt`.)*

### Run Frontend (React + Vite)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173` in your browser.

---

## 7. Running Automated Tests & Production Build

### Backend Tests (31 Unit & Integration Tests)
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test -v 2
```
Covers all wind, rain, and snow threshold boundaries, truck load rules (`>30,000 lb` and `>40,000 lb`), overlapping weather conditions, checkpoint sampling (`10`/`25`/`50` miles), cumulative ETA arrival weather lookup, all 4 recommendation priority levels, `NO_TRAVEL` exclusion, and external API failure handling.

### Frontend Production Build
```powershell
cd frontend
npm.cmd run build
```

---

## 8. Deployment Guide

- **Backend**: Deploy `backend/` on Render, Railway, or Fly.io using `Procfile` (`gunicorn config.wsgi:application`) and WhiteNoise static file serving (`python manage.py collectstatic --noinput`). Set `ORS_API_KEY`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS`.
- **Frontend**: Deploy `frontend/` on Vercel or Netlify (`npm run build`, output directory `dist`, SPA rewrites configured in `frontend/vercel.json`). Set `VITE_API_BASE_URL` to your deployed backend URL (e.g., `https://your-api.onrender.com/api`).

---

## 9. Known Limitations

1. **Corridor Heatmap Approximation**: The 0–48h weather heatmap is interpolated along the selected route polyline using real Open-Meteo hourly forecast points sampled at the chosen checkpoint interval (`10`/`25`/`50` miles); it is not a continuous Doppler radar feed.
2. **OpenRouteService Alternative Route Limits**: Public OpenRouteService instances enforce maximum distance/waypoint limits for `alternative_routes` on certain corridors and profiles. When fewer than 3 distinct alternatives are returned by ORS, the app displays only genuine routes returned by the API and surfaces a warning notice rather than duplicating routes.
3. **Open-Meteo Forecast Window**: Open-Meteo standard forecasts cover up to ~16 days ahead. Departure dates/times outside the available forecast window return `"Data Unavailable"` rather than fabricated weather values.
