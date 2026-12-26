# Data Pipeline Context (`scripts/` → `public/data/`)

## Inputs (`data/raw/` — gitignored)
- `rekapangapeka2026.html`: Embedded `var T = { jj: 262, lk: 316, cm: 1149, br: 88 }` from official KP-DJKA 116 Tahun 2026 (Java, effective 2026-12-01). Row format: `[kaNo, class, name, relation, depHHMM, arrHHMM, flag]`.
- GTFS ZIPs (2026–2027, exact `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt`, `shapes.txt`):
  - `krl-jabodetabek.zip` (6 routes, 1,168 trips)
  - `mrt-jakarta.zip` (1 route, 504 trips)
  - `whoosh.zip` (1 route, 62 trips)
  - `lrt-jabodebek.zip` (2 routes, 700 trips)
  - `lrt-jakarta.zip` (1 route, 167 trips)
  - `lrt-palembang.zip` (1 route, 94 trips)
- `all-national-stations.json`: 673 Java & Sumatra KAI/KRL/MRT/LRT/Whoosh stations (`{id, name, code, coords:[lat,lng], island, type, network}`).
- `station_coordinates.csv` & `holidays.json`: KCI WGS-84 coordinates & SKB 3 Menteri holidays.
- `indonesia-railway.geojson` (3.3 MB) & `krl-routes.geojson` (1.3 MB): Physical OSM railway lines.
- `precalculated-track-paths.json` (1.1 MB): Baseline track-snapped `[lat, lng]` pairs.
- `national-gapeka.json`: Reference stops for Sumatra Divre I–IV passenger services & airport/regional rail.

## Build Scripts (`scripts/`)
- `scripts/build_gapeka_data.py` — Parses `rekapangapeka2026.html`, all 6 GTFS ZIPs, Sumatra trains, and `all-national-stations.json` to emit chunked JSON files under `public/data/`.
- `scripts/build_rail_spines.mjs` — Converts/snaps every unique station-pair from all generated `public/data/schedules-*.json` onto real OSM tracks + GTFS `shapes.txt`, outputting `public/data/rail-spines.json` (in `[lng, lat]` GeoJSON order for MapLibre GL JS!) and `public/data/rail-network.geojson`.

## Output Contracts (`public/data/`)
- `meta.json`: `{ edition, regulation, effectiveDate, generatedAt, counts: { stations, trains, intercity, local, commuter, mrt, lrt, whoosh, airport, freight, sumatra } }`
- `stations.json`: `Array<{ code, name, lat, lng, island, daop, network, isMajor }>`
- `schedules-intercity.json`, `schedules-local.json`, `schedules-commuter.json`, `schedules-urban.json`, `schedules-freight.json`:
  Each item (`TrainSchedule`):
  `{ id, kaNumber, name, category, serviceClass, relation, origin, destination, originName, destinationName, depTime, arrTime, facultative, days, maxSpeedKmh, lineColor, corridor, stops: Array<{ code, arr, dep, pass?: boolean, dwell?: number }> }`
  - `category`: `'intercity' | 'local' | 'commuter' | 'mrt' | 'lrt' | 'whoosh' | 'airport' | 'freight'`
  - `arr` / `dep`: integer minutes since `00:00` WIB (`>= 1440` for next-day overnight arrivals!).
  - `pass: true` marks intermediate non-stop pass-through (`Ls`) stations along the physical Master Rail Spine; `dwell = dep - arr` (minutes).
- `rail-spines.json`: `Record<string, Array<[number, number]>>` where each coord is `[lng, lat]` (5 decimals), keyed by `"FROM->TO"` and `"MODE:FROM->TO"`.
- `rail-network.geojson`: Compact GeoJSON FeatureCollection of major rail corridors (`network`: `KAI`, `KRL`, `MRT`, `LRT`, `WHOOSH`, `SUMATRA`) for crisp MapLibre line rendering.
