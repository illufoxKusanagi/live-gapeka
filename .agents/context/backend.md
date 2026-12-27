# Backend Context (Laravel for Go v0.5.0 + Cloud Run)

## Runtime & Cloud Run Packaging
- Go `1.27.5` (`~/.local/go/bin/go`), module `app`, framework `go.laravel.com v0.5.0`.
- Stateless Cloud Run deployment (`live-gapeka` in `asia-south1`, project `scientific-doodad-kc43l`, `--no-build --base-image=osonly24`, `Procfile`: `web: ./server`, `.gcloudignore` bundles `./server`, `Procfile`, `public/`, `storage/`).
- `bootstrap/app.go` `configure`:
  - Detects `K_SERVICE != ""` on Cloud Run: binds `0.0.0.0:$PORT` (default `8080`), sets `Session.Driver = "cookie"`, `Cache.Store = "memory"`, `Queue.Default = "sync"`.
  - Auto-generates an ephemeral 32-byte `base64:` `APP_KEY` if unset so Cloud Run Starter Tier boots cleanly without plaintext secret env vars.
  - Trusts Cloud Run proxy (`m.Proxies = []string{"*"}`) and hostnames (`*.run.app`, `*.cloud.run`, `localhost`, `127.0.0.1`).
  - Zero server-side login or local database dependency required at runtime.
  - Mail defaults: outside `testing`, non-empty `RESEND_API_KEY` switches `log`/empty `MAIL_MAILER` to `resend`; `resend` defaults `MAIL_FROM_ADDRESS` (`hello@example.com`/empty) to `onboarding@resend.dev` and empty `MAIL_FROM_NAME` to `APP_NAME`.

## Services & Mail
- `services/services.go`: `Services.Suggestions.RecipientEmail` reads `SUGGESTION_TO_EMAIL` (default `randomin.vidz@gmail.com`).
- `mails/suggestion.go`: `mails.SuggestionSubmitted` builds `[Live GAPEKA 2026] <CategoryLabel> — Saran Pengguna` using view `mails.suggestion` (`resources/views/mails/suggestion.html` with `mail::layout`, `mail::table`, `mail::panel`) and sets `ReplyTo` when `ReplyEmail` is present.

## Routes & Handlers
- `routes/web.go` (Inertia v3):
  - `GET /` → `handlers/radar.Index` → `inertia.Render("Radar/Index", { meta, focusTrainId, focusStationCode })`
  - `GET /schedules` → `handlers/schedules.Index` → `inertia.Render("Schedules/Index", { meta, initialQuery, initialCategory })`
  - `GET /stations/{code}` → `handlers/stations.Show` → `inertia.Render("Stations/Show", { stationCode, meta })`
- `routes/api.go`:
  - `GET /api/version`
  - `POST /api/suggestions` → `handlers/suggestions.Store` (throttled `5` req / `10m` bucket `"suggestions"`): validates `category` (`feature|schedule|map|bug|other`), `name` (max 80), `reply_email` (lowercased email, max 120), `message` (10–2000), `page_url` (max 255), honeypot `website` (non-empty silently returns `200`). Returns `503` (`code: "mail_unconfigured"`) in `production` when mailer is `log`/empty or `resend` lacks `RESEND_API_KEY`, and `502` (`code: "mail_failed"`) if sending fails.
- Health check: `GET /up` (`200 OK`)
- Static assets: `public/build/*` and `public/data/*` served automatically by Laravel Go.
