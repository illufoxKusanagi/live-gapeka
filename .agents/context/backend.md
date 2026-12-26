# Backend Context (Laravel for Go v0.5.0 + SQLite + Reverb)

## Runtime & Driver
- Go `1.27.5` (`~/.local/go/bin/go`), module `app`, framework `go.laravel.com v0.5.0`.
- Pure Go SQLite driver (`go.laravel.com/db/sqlite` → `sqlite.Driver` in `bootstrap/app.go`).
- `.env`: `APP_NAME="Live GAPEKA 2026"`, `DATABASE_URL=sqlite:storage/database.sqlite`, `BROADCAST_CONNECTION=reverb`, `REVERB_APP_ID=live-gapeka`, `REVERB_APP_KEY=live-gapeka-key`, `REVERB_APP_SECRET=live-gapeka-local-secret`, `REVERB_HOST=localhost`, `REVERB_PORT=8080`, `REVERB_SCHEME=http`.

## Database Tables (`database/migrations/`)
1. `2026_12_26_000001_create_live_gps_sessions_table.go` (`live_gps_sessions`):
   - `id`, `session_token` (string unique), `train_id` (string indexed), `ka_number` (string), `train_name` (string), `reporter_name` (string), `lat` (double), `lng` (double), `speed_kmh` (double default 0), `heading` (double default 0), `accuracy_m` (double default 0), `expires_at` (timestamp indexed), `timestamps`.
2. `2026_12_26_000002_create_spotting_reports_table.go` (`spotting_reports`):
   - `id`, `train_id` (string indexed), `ka_number` (string), `train_name` (string), `station_code` (string indexed), `station_name` (string), `locomotive` (string nullable), `consist_notes` (string nullable), `delay_minutes` (integer default 0), `status` (string default `'on_time'`), `notes` (text nullable), `reporter_name` (string), `timestamps`.
Register both in `database/migrations/migrations.go` `All`.

## Models (`models/`)
- `models/live_gps_session.go`: `LiveGPSSession` embedding `model.Model` (`TableName() string { return "live_gps_sessions" }` if needed — check pluralization).
- `models/spotting_report.go`: `SpottingReport` embedding `model.Model`.

## Broadcast Events (`events/radar.go`)
- `GPSUpdated` (`BroadcastOn() -> [broadcast.Public("radar.gps")]`, `BroadcastAs() -> "gps.updated"`, `BroadcastNow() -> true`)
- `GPSStopped` (`BroadcastOn() -> [broadcast.Public("radar.gps")]`, `BroadcastAs() -> "gps.stopped"`, `BroadcastNow() -> true`)
- `SpottingReported` (`BroadcastOn() -> [broadcast.Public("radar.spotting")]`, `BroadcastAs() -> "spotting.reported"`, `BroadcastNow() -> true`)
Note: Wrap `event.Dispatch` errors softly in handlers (log warning rather than failing HTTP 500 when local Reverb isn't running) so GPS/spotting persistence still works cleanly even if only the web server is up!

## Routes & Handlers
- `routes/web.go` (Inertia v3):
  - `GET /` → `handlers/radar.Index` → `inertia.Render("Radar/Index", ...)`
  - `GET /schedules` → `handlers/schedules.Index` → `inertia.Render("Schedules/Index", ...)`
  - `GET /stations/{code}` → `handlers/stations.Show` → `inertia.Render("Stations/Show", ...)`
- `routes/api.go` (auto-prefixed `/api`):
  - `GET /api/version`
  - `GET /api/live-gps` → `handlers/livegps.Index` (returns non-expired sessions where `expires_at > now`)
  - `POST /api/live-gps` → `handlers/livegps.Store` (validates Indonesia lat `-11..6`, lng `95..141`, upserts by `session_token`, sets `expires_at = now + 5m`, dispatches `events.GPSUpdated`)
  - `DELETE /api/live-gps/{token}` → `handlers/livegps.Destroy` (deletes by `session_token`, dispatches `events.GPSStopped`)
  - `GET /api/spotting` → `handlers/spotting.Index` (latest 100, optional `train_id` / `station_code` query filter)
  - `POST /api/spotting` → `handlers/spotting.Store` (validates & inserts report, dispatches `events.SpottingReported`)
- `bootstrap/app.go`: Share `name`, `status`, and `reverb` (`key`, `host`, `port`, `scheme`, `enabled`) via `inertia.Middleware.Share`. Also note `public/data/*` is served automatically by Laravel Go's static file middleware from `public/`.
