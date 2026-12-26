# Backend Context (Laravel for Go v0.5.0 + Cloud Run)

## Runtime & Cloud Run Packaging
- Go `1.27.5` (`~/.local/go/bin/go`), module `app`, framework `go.laravel.com v0.5.0`.
- Stateless Cloud Run target (`--no-build --base-image=osonly24`, `Procfile`: `web: ./server`, `.gcloudignore` bundles `./server`, `Procfile`, `public/`, `storage/`).
- `bootstrap/app.go` `configure`:
  - Detects `K_SERVICE != ""` on Cloud Run: binds `0.0.0.0:$PORT` (default `8080`), sets `Session.Driver = "cookie"`, `Cache.Store = "memory"`, `Queue.Default = "sync"`.
  - Auto-generates an ephemeral 32-byte `base64:` `APP_KEY` if unset so Cloud Run Starter Tier boots cleanly without plaintext secret env vars.
  - Trusts Cloud Run proxy (`m.Proxies = []string{"*"}`) and hostnames (`*.run.app`, `*.cloud.run`, `localhost`, `127.0.0.1`).
  - Removes `auth.Session` (authentication is handled by Firebase Auth Google Sign-In).

## Routes & Handlers
- `routes/web.go` (Inertia v3):
  - `GET /` → `handlers/radar.Index` → `inertia.Render("Radar/Index", { meta, focusTrainId, focusStationCode })`
  - `GET /schedules` → `handlers/schedules.Index` → `inertia.Render("Schedules/Index", { meta, initialQuery, initialCategory })`
  - `GET /stations/{code}` → `handlers/stations.Show` → `inertia.Render("Stations/Show", { stationCode, meta })`
- `routes/api.go`:
  - `GET /api/version`
- Health check: `GET /up` (`200 OK`)
- Static assets: `public/build/*` and `public/data/*` served automatically by Laravel Go.

## Persistence & Realtime
- Crowdsourced Live GPS (`live_gps_sessions`) and railfan sightings (`spotting_reports`) are persisted and synced in real time via **Firestore Enterprise** (`live-gapeka-db`, region `asia-south1`) and secured by `./firestore.rules` (see `./firebase-blueprint.json` and `./firebase-applet-config.json`).
