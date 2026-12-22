# SafaiRoute

> Smarter routes, cleaner city.

Ward control room dashboard for dynamic municipal waste collection and fleet route management in Mumbai (PS54).

## Tech Stack
- **Frontend:** React, Vite, `react-router-dom`, `react-leaflet`, `leaflet`, `axios`, `lucide-react`, plain CSS with CSS variables
- **Backend:** Node.js, Express, Mongoose, `cors`, `dotenv`
- **Database:** MongoDB

## Project Structure & Ownership
```text
client/src/
  api/                  # Shared: one function per API
  pages/                # Shared: Dashboard, Manage, Reports
  components/           # Shared UI primitives
  features/routing/     # OWNER: Person 1 (RoutePanel.jsx)
  features/map/         # OWNER: Person 2 (MapView, Controls, TruckMarker, Legend, EventLog)
  features/insights/    # OWNER: Person 3 (SavingsCards, AuditTable)
  features/manage/      # OWNER: Person 3 (BinForm, TruckForm, DumpYardForm)
server/src/
  index.js, models/, routes/, utils/   # Shared
  services/routing/     # OWNER: Person 1
  services/simulation/  # OWNER: Person 2
  services/prediction/  # OWNER: Person 3
  services/analytics/   # OWNER: Person 3
  seed/                 # OWNER: Person 3
docs/
  TEAM_CONTEXT.md       # Fixed contracts, models, APIs, and roadmap
```

## Setup

### 1. Prerequisites
- Node.js (v18+ recommended)
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

### 2. Environment Variables
Copy the example env file into `server/.env`:
```bash
cp server/.env.example server/.env
```
Variables in `server/.env`:
- `PORT` — API server port (default `5001`)
- `MONGO_URI` — MongoDB connection string (default `mongodb://127.0.0.1:27017/safairoute`)

Optional in `client/.env`:
- `VITE_API_URL` — API base URL (defaults to `/api`, proxied to `http://127.0.0.1:5001` by Vite)

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Seed the Database
Seeds 40 Mumbai bins (10 each in Byculla, Dadar, Andheri, Malad), 4 collection trucks, and Deonar & Kanjurmarg dump yards. Safe to run multiple times without creating duplicates.
```bash
npm run seed
```

### 5. Run Development Servers
Start backend and frontend in separate terminals:
```bash
# Terminal 1 — Express API (http://localhost:5001)
npm run dev:server

# Terminal 2 — React + Vite (http://localhost:5173)
npm run dev:client
```

## Available Scripts
From the project root:
- `npm run install:all` — Install dependencies in `server/` and `client/`
- `npm run seed` — Seed MongoDB idempotently
- `npm run dev:server` — Run backend in watch mode
- `npm run dev:client` — Run Vite dev server
- `npm run build` — Build frontend production bundle

## Team Git Branches
See [docs/TEAM_CONTEXT.md](docs/TEAM_CONTEXT.md) for the full contract and workflow:
- `main` — Shared base app & reviewed PRs (shared files frozen after base commit)
- `p1-routing` — Person 1 (Lead): Distance matrix, CVRP, 2-opt, OSRM geometry, re-optimization, `RoutePanel`
- `p2-map` — Person 2: Live route polylines, animation, simulation tick/reset, chaos buttons, `EventLog`
- `p3-insights` — Person 3: Rule-based fill prediction (weather + festivals), fixed baseline, savings, weight audit
