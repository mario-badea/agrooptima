# AgroOptima

A full-stack farm management web app for tracking fields, irrigation, fertilization, and daily operating costs. Built as a personal project to explore SvelteKit and Node.js.

## Features

- **Field management** — add fields with area, location (interactive map), crop type, and priority
- **Irrigation tracking** — real-time water level estimates using live weather data (Open-Meteo API) and an evapotranspiration model per crop
- **Fertilizer tracking** — exponential decay model for fertilizer levels, daily kg/cost estimates per field
- **Analytics** — daily water and fertilizer usage charts across all fields
- **Finance** — daily operating cost breakdown with EUR / USD / RON currency conversion
- **Dashboard** — overview KPIs, upcoming harvests, fields needing irrigation, and cost insights
- **Auth** — register / login with JWT and bcrypt; demo mode for quick access

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | SvelteKit 2, Svelte 5, TypeScript |
| Backend | Node.js, Express 5 |
| Maps | Leaflet |
| Weather | Open-Meteo API (free, no key required) |
| Auth | JWT, bcrypt |
| Storage | File-based JSON (no database dependency) |
| Build | Vite |

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### 1. Set up the backend

```bash
cd backend
cp .env.example .env
# Edit .env and set JWT_SECRET to a strong random string
npm install
node server.js
```

The API will run on `http://localhost:3000`.

### 3. Set up the frontend

```bash
# From the project root
npm install
npm run dev -- --open
```

Open `http://localhost:5173` in your browser.

### Environment variables

See `backend/.env.example`:

```env
JWT_SECRET=your-secret-key-here
JWT_EXPIRES=7d
BCRYPT_ROUNDS=12
PORT=3000
```

## Project Structure

```
├── backend/
│   ├── server.js       # Express API (auth, fields, water/fertilizer estimates)
│   ├── db/             # File-based JSON storage (gitignored)
│   └── .env.example
└── src/
    ├── lib/
    │   ├── components/ # Navbar, Sidebar, field cards, add-field wizard
    │   ├── stores/     # Auth store
    │   └── api.ts      # Fetch wrapper
    └── routes/         # SvelteKit pages (dashboard, fields, irrigation, nutrition, analytics, finance)
```

## How the water model works

Water level is estimated using a simplified evapotranspiration formula:

```
ETc (mm/day) = base_evap × Kc × priority_factor
base_evap = clamp(0.12 × (temp + 5) × (1 - 0.5 × RH), 1, 8)
```

Where `Kc` is a crop coefficient (corn: 1.15, wheat: 1.05) and `RH` is relative humidity from live weather. Rain over the past 24 hours reduces the net depletion. The soil is modelled as a simple bucket (default 60 mm capacity).
