# Getting Started & Onboarding

## Installation

TrackMark's core CLI is **standard-library only** (Python `>= 3.11`). Web dashboard and Windows terminal support are optional extras:

```bash
# Full installation as a global CLI tool (dashboard server + Windows PTY terminal)
uv tool install "trackmark[all]"

# Core CLI only (stdlib)
uv tool install trackmark

# Run directly without installing
uvx trackmark --help

# Add as a dependency in an existing uv project
uv add trackmark

# Or from a local source checkout
uv sync --extra all
```

## Launching TrackMark

| Command | Behavior |
|---|---|
| `tm` or `trackmark` | Opens the unified **Projects Hub** (`http://127.0.0.1:8765/?token=...`) showing all registered projects |
| `tm -o` / `tm --onboard` | Opens **global onboarding** (`http://127.0.0.1:8760/?token=...`) to pick or create any project folder |
| `tm init` / `tm init o` / `tm -o .` | Opens **project-scoped onboarding** pre-filled with the current (or target) project directory |
| `tm init --headless` | Scaffolds `.tm/` silently in the terminal (ideal for CI and scripts) |
| `tm serve --open` | Starts or attaches to the single-port hub on `8765` for the current project |
| Terminal tab / Settings → Dashboard | Enables interactive shells per project without restarting the dashboard (off by default) |

## Onboarding Steps

1. **Project:** Select an existing repository or create a new folder (with optional `git init`).
2. **Detect:** Auto-detects 28+ languages, package managers, build/test/lint commands, and existing docs (`README`, `PRD`, `ROADMAP`).
3. **Scope:** Configure exclusions (excluded paths disappear from File Tree, Treemap, Map, and Hotspots).
4. **Documents:** Preview how headings and checkboxes are parsed before seeding.
5. **Plan & Deadline:** Choose precision (`outline`, `standard`, `fine`), progress policy (`evidence`, `trust`, `none`), and review/override the **auto-estimated target deadline**.
6. **Install:** Writes `.tm/config.json`, `PLAN.md`, `TICKETS.md`, `SCAN.md`, `MAP.json`, `docs/*`, and updates `AGENTS.md`.

## Global vs. Vendored Mode

- **Global mode (default):** `tm init` stores only project data and templates in `.tm/`.
- **Vendored mode (`tm vendor` or `tm init --vendor`):** Copies a pinned version of TrackMark into `.tm/tool/` for offline or air-gapped environments.
- **Upgrading legacy `.trailmark/` projects:** Run `tm upgrade` inside the project. TrackMark safely migrates `.trailmark/` → `.tm/` only when our marker is present, preserving any user-edited files as `<file>.new`.
