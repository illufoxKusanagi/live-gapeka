# Live GAPEKA 2026

Real-time Indonesian railway radar, timetable explorer, station spotting board, and crowdsourced Live GPS / railfan reporting web application powered by **GAPEKA 2026 (KP-DJKA No. 116 Tahun 2026)**, **2026–2027 GTFS feeds**, and **OpenStreetMap physical railway track geometry**.

## Live Deployment

- **Cloud Run Service:** `live-gapeka` (`asia-south1`)
- **Live URL:** https://live-gapeka-948010164862.asia-south1.run.app

## Tech Stack

- **Backend:** [Laravel for Go](https://laravel.com/go/docs) (`go.laravel.com v0.5.0`, Go 1.27+) compiled to a static Linux binary (`./server`) deployed on **Google Cloud Run** (`osonly24`)
- **Database & Auth:** **Firestore Enterprise** (`live-gapeka-db`) with real-time `onSnapshot` sync, audited [`firestore.rules`](firestore.rules), and **Firebase Auth (Google Sign-In)**
- **Frontend:** **Inertia v3** + **React 19** + **TypeScript** + **Tailwind CSS v4** + **shadcn/ui** (Radix UI) + **MapLibre GL JS v6** (WebGL)

## Dataset Coverage (`public/data/`)

- **662 stations** across Java (DAOP 1–9), Sumatra (DIVRE I–IV), KCI Jabodetabek, MRT Jakarta, LRT Jabodebek, LRT Jakarta, LRT Sumsel, and KCIC Whoosh
- **3,419 train services**:
  - **290 Intercity** (262 Java KP-DJKA 116 + 28 Sumatra)
  - **278 Local** & **165 Airport Rail** (Soetta, YIA, Adi Soemarmo, Kualanamu, Minangkabau)
  - **1,202 Commuter** (1,168 Jabodetabek KRL from 2026–2027 GTFS + 34 KRL Jogja–Solo)
  - **374 MRT Jakarta**, **960 LRT** (Jabodebek, Jakarta, Palembang), **62 KCIC Whoosh** (exact GTFS stop-by-stop schedules)
  - **88 Freight / Parcel**
- **1,502 track-snapped rail spines** (`public/data/rail-spines.json`) and **613 simplified railway corridor features** (`public/data/rail-network.geojson`) — zero straight-line fallbacks (`direct: 0`).

> **Data Accuracy Note:** KRL Jabodetabek, MRT Jakarta, LRT Jabodebek/Jakarta/Palembang, and KCIC Whoosh use exact stop-by-stop 2026–2027 GTFS timetables. Java KAI Intercity, Local, and Freight schedules use official KP-DJKA 116 origin/destination departure & arrival times with intermediate commercial stops and non-stop pass-through (`Ls`) timings computed distance-proportionally along the physical Master Rail Spines.

## Local Development Setup

```bash
git clone https://github.com/illufoxKusanagi/live-gapeka.git
cd live-gapeka

cp .env.example .env
laravel key:generate
go mod tidy
npm install

# Run Go server + Vite dev server
laravel dev
```

## Verification & Testing

```bash
go vet ./...
go test -v ./tests/feature/...
npm run types:check
npm run check
npm run build
```

## Deploying to Google Cloud Run

```bash
npm run build
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o server .
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy live-gapeka \
  --project=scientific-doodad-kc43l \
  --source . --no-build --base-image=osonly24 --run-upload \
  --region=asia-south1 --allow-unauthenticated \
  --max=1 --no-cpu-boost \
  --set-env-vars="APP_ENV=production,APP_DEBUG=false,APP_NAME=Live GAPEKA 2026" \
  --labels=managed-by=antigravity --quiet
```
