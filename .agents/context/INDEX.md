# Context Index (`live-gapeka`)

Read only the 1–2 sheets relevant to your task before opening source files.

| Module Sheet | Scope |
| :--- | :--- |
| `.agents/context/data-pipeline.md` | Raw GAPEKA 2026 + GTFS + OSM inputs (`data/raw/`), build scripts (`scripts/`), and generated JSON contracts (`public/data/*.json`). |
| `.agents/context/backend.md` | Laravel Go v0.5.0 (`bootstrap/app.go`, SQLite, migrations, models, Reverb broadcast events, web Inertia & JSON API handlers). |
| `.agents/context/frontend.md` | React 19 + Inertia v3 + Tailwind v4 + shadcn/ui + MapLibre GL JS + WIB/WITA simulation engine + Laravel Echo Reverb wiring. |
