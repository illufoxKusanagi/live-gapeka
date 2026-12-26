# Live GAPEKA 2026 — Laravel for Go Application Guidelines

This is a full-stack **Laravel for Go (`go.laravel.com`)** application with **Inertia v3 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + MapLibre GL JS + SQLite + Reverb WebSockets**.

## Project Layout

- `bootstrap/app.go` — Application options (`bootstrap.Options()`), routes, middleware, SQLite driver (`go.laravel.com/db/sqlite`), migrations, seeders, commands, schedule, listeners, jobs, and services.
- `routes/` — Route definitions (`web.go`, `api.go`, `channels.go`).
- `handlers/` — Lean, resource-oriented request handler packages (`radar`, `schedules`, `stations`, `livegps`, `spotting`).
- `models/` — Database models (`User`, `LiveGPSSession`, `SpottingReport`).
- `events/` & `listeners/` — Broadcast events (`GPSUpdated`, `SpottingReported`) and listeners.
- `database/` — Forward-only Go migrations (`database/migrations/`), seeders, and factories.
- `scripts/` — Reproducible GAPEKA 2026, GTFS, and OSM Master Rail Spine build scripts.
- `public/data/` — Compact precomputed GAPEKA 2026 schedules, stations, and track-snapped spines.
- `resources/js/` — Inertia v3 React pages (`pages/`), shadcn/ui primitives (`components/ui/`), MapLibre map & radar HUD (`components/`), and WIB/WITA simulation engine (`lib/`).
- `tests/feature/` — Feature tests using `tests.New(t)` and `broadcasttest.New(client)`.

## Commands

- Run app dev stack: `laravel dev` (starts Go server, queue worker, Vite) + `laravel reverb:start` (in a second terminal for live WebSockets)
- Run migrations: `laravel migrate` (or `go run . migrate`)
- Run Go tests: `go test ./...` *(tell the user to run tests manually when appropriate)*
- Vet & format Go: `go vet ./...` / `gofmt -w .`
- Typecheck frontend: `npm run types:check`
- Lint & format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build`
- Build Go binary: `go build -o app .`

## Laravel for Go Conventions

- **Check installed framework docs first.** Never guess Laravel for Go APIs from Laravel PHP or other Go frameworks—locate the version-matched docs with `.agents/skills/writing-laravel-go-apps/scripts/docs-path.sh` and read the relevant guide.
- **Load bundled skills** under `.agents/skills/` (`writing-laravel-go-apps`, `database-and-models`, `validation-and-input`, `auth-and-authorization`, `queues-and-workflows`, `testing-laravel-go-apps`, `inertia-frontend`).
- **Keep handlers thin & resource-oriented** (`Index`, `Show`, `Create`, `Store`, `Edit`, `Update`, `Destroy`). Extract sub-resource packages under `handlers/` instead of custom verbs.
- **Use typed validation (`r.Validate[T]()`)** with `validation.For` and `rule.Field`, and pass `r` (as `context.Context`) into `model.*` and `event.Dispatch`.
- **Use `date.Now(ctx)`** instead of `time.Now()` in backend domain logic so tests can control time.
- **Add `json` tags on all structs** (`encoding/json/v2` uses exact field matching) and `json:"-"` on secrets.
- **Frontend**: Use Inertia `<Link>` for internal navigation, Tailwind v4 `@theme` in `resources/css/app.css` (no `tailwind.config.js`), and accessible shadcn/ui Radix primitives in `resources/js/components/ui/`.

---

=== token & execution constraints ===

# Strict Execution & Anti-Drift Rules

- **Sycophant isn't allowed**: Be transparent to your answer, if what user want is unrealistic, say it as it is. Do not approve all user's request if it could cause a problem, cause errors, or cause vulnerabilities in the future.
- **Read-Only Until Approved**: Never edit a file or run terminal commands automatically. First show the user an analysis and then the exact files and lines intended to change which must be formulated as implementation plan, and wait for confirmation before calling any write or bash tools.
- **Zero Speculative Discovery**: If a prompt or task is ambiguous, underspecified, or brief (e.g. "fix some things"), DO NOT attempt to "figure it out" by running codebase search loops, grep, or find. Stop and ask for clarification immediately (except when resuming via "continue" as defined below).
- **Forbidden Directories**: NEVER read, search, or inspect `vendor/`, `node_modules/`, or framework internal code unless explicitly asked by the user to debug a vendor package.
- **Forbidden Discovery Commands**: DO NOT use `run_command` to inspect or find files (`find`, `grep`, `tail transcript`, etc.). Only use `view_file` on paths explicitly provided by the user.
- **Single-Turn Bias**: Never chain autonomous investigative tool calls without either executing the required code change or stopping to report back.
- **Strict Scope Boundaries**: Touch only the exact files requested by the user. Do not explore, refactor, or edit untouched files.
- **Implementation Plan Artifacts**: Whenever proposing an implementation plan, design, or multi-step changes, always write an Antigravity implementation plan artifact (`write_to_file` in the artifact directory with `RequestFeedback: true`) instead of writing out plans or proposals in conversational response text.
- **User Frustration Halt Protocol**: If the user expresses anger, frustration, or reprimands the AI, it means the AI is in the wrong. The AI is strictly forbidden from running tools or making changes. It must acknowledge the error without making excuses, confirm understanding, clarify what AI had wrong, and do not ask an open question to let the user direct the next step unless AI is unsure or have less confident about what must do.
- **Subagent Driven Development is Mandatory**: If you're a frontier model (like Gemini Argon, Gemini Neon, Gemini Carbon, Claude Sonnet, Claude Opus), do not write bulk implementation code by yourself—delegate coding tasks to subagents using the fast/cheaper executor tier (**Gemini 4 Helium**, passed as `Model: 'flash'` in `invoke_subagent`). Do not let subagents do open-ended architecture or analysis; give them exact module context sheets and file-level specs, and never kill a running subagent without explicit user instruction.
- **Halted Process & Context Recovery**: Whenever the user says "continue" or "continue the halted process", immediately read the tail of `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and the most recent halted subagent's `transcript.jsonl` if a subagent was interrupted) using `view_file` to recover the exact prior state and findings before resuming or delegating to a subagent.
- **Clarify First — Never Jump to Unsolicited Implementation**:
  - When the user asks a question, provides feedback, or discusses architecture/rules, **EXPLAIN AND STOP**.
  - Do NOT edit files or run modifying commands unless the user explicitly commands you to implement or gives explicit approval.
  - Clarify trade-offs and confirm the exact requirements first.
- **Long Responses & Documentation**:
  - Write extensive architectural guides, migration steps, or long documentation directly to a `.md` file in `docs/` instead of massive text blocks in chat. Provide a concise summary and link in chat.
- **Use `ask_question` for Multi-Option Decisions**:
  - Whenever presenting 2+ architectural, product, or edge-case decisions with discrete options, call the `ask_question` tool (with `(Recommended)` first) instead of writing a wall of numbered text questions in chat.

---

=== agy-fast-lite & persistent context ===

# Persistent Context & Fast Execution (`agy-fast-lite`)

- **Context-First Lookup**: Before exploring source files, read `.agents/context/INDEX.md` and only the 1–2 relevant module sheets (`.agents/context/<module>.md`), then jump directly to target files.
- **Parallel Bounded Reads & Batched Edits**: Batch independent `view_file` calls and multi-hunk edits in a single turn; read bounded line windows on large files and never re-read unchanged lines already in context.
- **Subagent Context Handoff**: Include the exact `.agents/context/<module>.md` path in `invoke_subagent` prompts so subagents get module context in one read without discovery loops.
- **Anti-Staleness Maintenance**: Verify exact target lines with `view_file` before editing, and update only affected `.agents/context/<module>.md` entries (keeping each sheet `< 130` lines) whenever routes, file paths, schemas, or invariants change.
