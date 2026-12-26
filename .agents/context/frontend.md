# Frontend Context (React 19 + Inertia v3 + shadcn/ui + MapLibre GL JS)

## Tech & Tooling
- Entrypoint: `resources/js/app.tsx`, stylesheet: `resources/css/app.css` (Tailwind CSS v4 `@import 'tailwindcss';` + `@theme` design tokens, dark-first with Light toggle), Vite Plus (`vite.config.ts`, alias `@` → `resources/js`).
- Realtime & Auth: Firebase Web SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`) initialized from `firebase-applet-config.json` (`live-gapeka-db`), with auth-gated `onSnapshot` subscriptions (`lib/firebase.ts`, `lib/firestore-radar.ts`, `components/radar/FirebaseAuthContext.tsx`).
- Map: `maplibre-gl` v6 (`import 'maplibre-gl/dist/maplibre-gl.css'`). **CRITICAL (MapLibre v6 + Vite):** Always call `setWorkerUrl(maplibreWorkerUrl)` with `import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'` before creating any `Map` instance, otherwise GeoJSON/vector sources fail to load.

## Directory Structure (`resources/js/`)
- `types/gapeka.ts`: Shared TS interfaces (`Station`, `TrainStop`, `TrainSchedule`, `TrainCategory`, `ActiveTrainState`, `LiveGPSSession`, `SpottingReport`, `DatasetMeta`, `RailSpinesMap`, `RealtimeSyncStatus`).
- `lib/firebase.ts`, `lib/firestore-radar.ts`: Firebase initialization, `handleFirestoreError`, popup-only Google Sign-In with `127.0.0.1` -> `localhost` guard & embedded preview fallback, and Firestore CRUD / `onSnapshot` subscriptions.
- `lib/utils.ts`: `cn(...inputs)` helper (`clsx` + `tailwind-merge`), WIB/WITA timezone formatting helpers (`Intl.DateTimeFormat` with `timeZone: 'Asia/Jakarta'`), `formatShortStationCode`, `formatTrainRelation`.
- `lib/simulation/engine.ts`: Pure 60 FPS train positioning & schedule engine:
  - `getWibMinutesNow()` (live `Asia/Jakarta` UTC+7 minutes + fractional seconds)
  - `computeActiveTrains(trains, spines, stationsMap, liveGpsMap, simMinutes, options)`:
    - Handles overnight wraparound (`dep` < 1440, `arr` >= 1440; also checks `simMinutes + 1440` for post-midnight trains that departed yesterday!).
    - Exact dwell-stop state machine: when `arr <= t <= dep` and `!stop.pass` and `dwell > 0`, locks coords to station, `speedKmh = 0`, `status = 'dwelling'`, `dwellMinutesLeft`.
    - When traveling between `stops[i]` and `stops[i+1]`: looks up `MODE:FROM->TO` (`COMMUTER`, `MRT`, `LRT`, `WHOOSH`, `KAI`) or `FROM->TO` in `rail-spines.json` (fallback: straight line), applies sinusoidal acceleration/deceleration curve at commercial stops (smooth constant cruise across `pass: true` `Ls` stations!), computes exact `[lng, lat]`, `bearingDeg`, `speedKmh`, `progressPct`, `nextStop`, `etaMinutes`.
    - Live GPS override: if fresh `LiveGPSSession` matches `train.id`, sets `isLiveGps = true`, uses live `[lng, lat]`, `speedKmh`, `heading`, `reporterName`.
  - `getStationBoard(stationCode, trains, simMinutes, windowMinutes = 180)`: Returns upcoming departures, arrivals, and `Ls` pass-throughs sorted by ETA + detects imminent **Junction Meets / Parallel Runs** (`<= 3 min` gap between two trains at the same station!).
- `components/ui/`: shadcn/ui Radix primitives (`button.tsx`, `badge.tsx`, `card.tsx`, `dialog.tsx`, `input.tsx`, `label.tsx`, `scroll-area.tsx`, `select.tsx`, `separator.tsx`, `sheet.tsx`, `switch.tsx`, `tabs.tsx`, `tooltip.tsx`).
- `components/map/RailMap.tsx`: Full-viewport MapLibre GL JS WebGL map:
  - Basemaps (keyless): Esri World Dark Gray Base + Reference, Esri World Imagery (Satellite), Esri World Light Gray Base + Reference.
  - OpenRailwayMap toggleable overlay (`standard`, `maxspeed`, `electrification`, `signals`, `gauge`, `none`).
  - GeoJSON sources for national rail network (`rail-network.geojson`), highlighted selected train route (passed vs remaining), station pins, and GPU-rendered live train markers (with pulsing amber dwell ring & emerald LIVE GPS halo).
  - Click train → opens `TrainInspector`; click station → opens `StationBoard`; Follow Mode locks camera to selected train.
- `components/radar/`:
  - `RadarHud.tsx`: Top floating bar (search trigger, category filter chips, region quick-jump, basemap & OpenRailwayMap layer picker, active stats pill, theme toggle, Inertia links to `/schedules`).
  - `TimeController.tsx`: Bottom-left floating WIB live clock, Play/Pause, `1×`/`5×`/`15×`/`60×` speed selector, 24h scrubber slider, "Live WIB" reset.
  - `TrainInspector.tsx`: Right shadcn `Sheet` showing selected train telemetry, LIVE GPS badge, Follow toggle, complete Stop + `Ls` Pass-Through timeline, spotting reports for this train, and buttons to Share GPS or Log Spotting.
  - `StationBoard.tsx`: Right shadcn `Sheet` showing station departures/arrivals/`Ls` pass-throughs, Spotting Mode toggle, imminent Junction Meet alerts, and link to `/stations/{code}`.
  - `SearchCommandDialog.tsx`: `⌘K` / `/` fast search dialog across all 673 stations and 3,400+ trains.
  - `ShareGpsDialog.tsx`: Geolocation API (+ optional simulated on-board test mode) → `POST /api/live-gps` & `DELETE /api/live-gps/{token}`.
  - `SpottingReportDialog.tsx`: Form for logging KA locomotive, consist, delay, status, notes → `POST /api/spotting`.
- Pages: `pages/Radar/Index.tsx`, `pages/Schedules/Index.tsx`, `pages/Stations/Show.tsx`.

## Accessibility & Modern Web Standards
- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), single `<h1>` per page, `<th scope="col">` + `<caption>` on schedule tables, `:focus-visible` outlines, WCAG AA contrast, `prefers-reduced-motion` respected, native `Intl.DateTimeFormat` for `Asia/Jakarta` WIB.
