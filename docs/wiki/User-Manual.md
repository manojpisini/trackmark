# Dashboard User Manual

TrackMark serves a **single-port multi-project hub** on `127.0.0.1:8765` with isolated Server-Sent Events (`/events?p=<slug>`) so multiple open browser tabs never cross-contaminate.

## Projects Hub (`http://127.0.0.1:8765/`)
- Displays all registered repositories with completion percentages, active phases, branches, languages, and open/breached ticket counts.
- Use the top header dropdown to switch projects or return to the Hub.

## The 11 Dashboard Tabs

1. **Overview:** 6 KPI cards (Progress, Velocity, Forecast ETA with `p50`/`p80` and calibration, Blockers, Active Phase, Open Tickets), Chart.js burn-up chart, Schedule & Deadlines with interactive calendar picker, Quality & Risk, and frosted scrollable summary cards.
2. **Tasks:** Aligned 6-column phase/task grid (`ID`, `Title`, `Progress Bar`, `Fraction`, `Est`, `+ task`), origin tags (`initial`, `user`, `agent`, `import`), dependency badges (`after:`), and inline task insertion (`--at`).
3. **Tickets (Triage & SLAs):** Issue, error, and security triage register stored in `.tm/TICKETS.md` with priority tiers (`P0: 4h`, `P1: 24h`, `P2: 72h`, `P3: 7d`), categories (`bug`, `error`, `security`, `perf`, `tech-debt`, `ops`), live SLA countdowns, and mandatory resolution evidence. Also includes the **Blockers Register** view.
4. **Plan:** Live markdown viewer/editor for `Brief`, `Build Plan`, `Implementation Plan`, `Release Plan`, `ADR-001`, `Evidences`, `Handoff Notes`, and the `PLANNING PROMPT`.
5. **Dev:** Codebase intelligence — LOC, test-to-code ratio ring, language composition, toolchain versions, and categorized production vs. development dependencies.
6. **Log:** Chronological `L-xxxx` activity log with level filters (`error`, `warn`, `info`, `ok`), expandable markdown details, linked commits, and the **Cost & Token Ledger** view.
7. **Git:** Interactive repository controls, commit-message rule enforcement toggle, 6/12-month activity heatmap, multi-branch commit graph, tags & releases, churn hotspots (`+`/`-`), and GitHub (`gh`) / GitLab (`glab`) PR & CI status.
8. **Files:** Zoomable D3 treemap (colour by file type, language, or folder) and interactive file tree with one-click exclusions.
9. **Map:** Precomputed Cytoscape dependency graph (`.tm/MAP.json`) with confidence labels (`exact AST` vs `heuristic`), cycle detection, architecture rule violations, fan-in/fan-out, and orphan detection.
10. **Terminal:** Tabbed interactive PTY shells and a read-only activity log stream (`ro` mode), controlled per project from Settings → Dashboard without restarting.
11. **Settings:** Profile & stack re-detection, Light/Dark/Auto theme + accent colour, Scope & exclusions, Dashboard/Terminal mode, Danger Zone (delete dashboard), and the **Shortcuts & Agent Cheat-Sheet**.
