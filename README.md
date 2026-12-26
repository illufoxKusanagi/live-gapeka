# Live GAPEKA 2026

Real-time Indonesian railway radar, timetable explorer, station spotting board, and crowdsourced GPS/railfan reporting web application powered by **GAPEKA 2026 (KP-DJKA No. 116 Tahun 2026)**, **2026–2027 GTFS feeds**, and **OpenStreetMap physical railway track geometry**.

## Tech Stack

- **Backend:** [Laravel for Go](https://laravel.com/go/docs) (`go.laravel.com v0.5.0`, Go 1.27+), pure-Go **SQLite** (`go.laravel.com/db/sqlite`), and local **Reverb WebSockets** (`go.laravel.com/broadcast`)
- **Frontend:** **Inertia v3** + **React 19** + **TypeScript** + **Tailwind CSS v4** + **shadcn/ui** (Radix UI) + **MapLibre GL JS v6** (WebGL) + `laravel-echo` / `pusher-js`

## Dataset Coverage (`public/data/`)

- **662 stations** across Java (DAOP 1–9), Sumatra (DIVRE I–IV), KCI Jabodetabek, MRT Jakarta, LRT Jabodebek, LRT Jakarta, LRT Sumsel, and KCIC Whoosh
- **3,419 train services**:
  - **290 Intercity** (262 Java KP-DJKA 116 + 28 Sumatra)
  - **278 Local** & **165 Airport Rail** (Soetta, YIA, Adi Soemarmo, Kualanamu, Minangkabau)
  - **1,202 Commuter** (1,168 Jabodetabek KRL from 2026–2027 GTFS + 34 KRL Jogja–Solo)
  - **374 MRT Jakarta**, **960 LRT** (Jabodebek, Jakarta, Palembang), **62 KCIC Whoosh** (exact GTFS stop-by-stop schedules)
  - **88 Freight / Parcel**
- **1,502 track-snapped rail spines** (`public/data/rail-spines.json`) and **613 simplified railway corridor features** (`public/data/rail-network.geojson`) — zero straight-line fallbacks (`direct: 0`).

> **Data Accuracy Note:** KRL Jabodetabek, MRT Jakarta, LRT Jabodebek/Jakarta/Palembang, and KCIC Whoosh use exact stop-by-stop GTFS timetables. Java KAI Intercity, Local, and Freight schedules use official KP-DJKA 116 origin/destination departure & arrival times with intermediate commercial stops and non-stop pass-through (`Ls`) timings computed distance-proportionally along the physical Master Rail Spines.

## Local Development Setup

### Prerequisites
- **Go 1.27+**
- **Node.js 22+** (`npm`)
- **Laravel CLI** (`laravel` — see Laravel for Go installation docs)

### Quick Start

```bash
git clone https://github.com/illufoxKusanagi/live-gapeka.git
cd live-gapeka

# 1. Configure environment
cp .env.example .env
laravel key:generate

# 2. Install dependencies & run SQLite migrations
go mod tidy
npm install
laravel migrate

# 3. Start the Go server, queue worker, and Vite dev server
laravel dev

# 4. (Optional, second terminal) Start local Reverb WebSockets for live GPS & spotting broadcasts
laravel reverb:start
```

Open the app URL shown by `laravel dev` (default `http://localhost:8000`). If Reverb is not running, the radar and SQLite persistence continue working seamlessly in local mode.

## Verification & Testing

```bash
# Backend checks & Go feature tests
go vet ./...
go test -v ./tests/feature/...

# Frontend typecheck, lint/format check, and production build
npm run types:check
npm run check
npm run build
```

## Rebuilding Dataset from Raw Sources

Reproducible build scripts live in [`scripts/build_gapeka_data.py`](scripts/build_gapeka_data.py) and [`scripts/build_rail_spines.mjs`](scripts/build_rail_spines.mjs). Precomputed JSON/GeoJSON datasets are already committed under `public/data/`, so raw source files in `data/raw/` (gitignored) are not required to run the application.
