<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/SVGs/trackmark_full_logo_lateral_white.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/SVGs/trackmark_full_logo_lateral.svg">
    <!-- Fallback if no preference matches -->
    <img src="assets/SVGs/trackmark_full_logo_lateral.svg" alt="TrackMark logo" width="340">
  </picture>
</p>

<p align="center">
  <strong>Plan-driven progress tracking and multi-project orchestration for AI agents & human developers.</strong>
</p>

<p align="center">
  <a href="#philosophy">Philosophy</a> •
  <a href="#core-features">Features</a> •
  <a href="#quickstart--installation">Quickstart</a> •
  <a href="#shared-multi-project-dashboard">Multi-Project Hub</a> •
  <a href="#tickets-resolutions--slas">Tickets & SLAs</a> •
  <a href="#agent-handoff-templates">Agent Templates</a> •
  <a href="#cli-reference">CLI Reference</a> •
  <a href="#mcp-server">MCP Server</a>
</p>

---

> **Note:** **TrackMark** (`tm` / `trackmark`, `.tm/`) is plan, evidence, and handoff tracking for AI coding agents and developers. It is unrelated to Trail of Bits' `trailmark` security code-graph tool.

## Philosophy

Most AI coding assistants struggle with long-running autonomy: context windows get saturated, tasks drift from initial specifications, progress claims lack verified evidence, and hand-offs between sessions or agent models leak state.

**TrackMark solves this with a strict separation of concerns:**
* **Markdown is for AI Agents (The Source of Truth):** Atomic, deterministic, script-managed tracker lines and structured templates that AI agents parse and update via strict CLI and MCP commands.
* **The Dashboard is for Humans (The Read-Only View):** A reactive, real-time web interface providing bird's-eye visibility across all your projects without agents ever touching HTML or browser DOMs.

> **Rule #1:** Agents never hand-edit tracker lines or tick markdown checkboxes manually — all mutations flow through validated atomic scripts (`TM set`, `TM add`, `TM ticket`).

---

## Core Features

- 🌲 **Clean Aesthetics & Light Mode Default:** Built with modern typography, dynamic whitespace management, and an accent theme (`#183a32` pine forest) with instantaneous light/dark toggle.
- 🗂️ **Shared Multi-Project Dashboard:** Host a single centralized TrackMark dashboard that discovers and switches seamlessly across all registered repository workspaces.
- ⏱️ **Native Ticket, Resolution & SLA Tracking:** Track bugs, maintenance, and features with priority tiers (`P0: 4h`, `P1: 24h`, `P2: 72h`, `P3: 7d`), countdown timers, health badges (`on-track`, `at-risk`, `breached`), and mandatory resolution evidence.
- 📑 **Token-Lean Agent Templates:** Standardized markdown formats (`LEDGER.md`, `ADR.md`, `EVIDENCES.md`, `BLOCKERS.md`, `HANDOFF.md`, `TICKETS.md`) designed to let any agent resume context with minimal token spend.
- 🧭 **Repository Intelligence & Dependency Map:** Multi-language AST dependency parser across 28 languages (Assembly to Zig), structural git hotspot heatmaps, interactive treemaps, and file trees.
- 🤖 **First-Class MCP Server & Agent Sync:** Embedded stdio Model Context Protocol (MCP) server providing typed tools, plus automated synchronization for Claude Code, Gemini CLI, Cursor, and GitHub Copilot.
- 🛡️ **Safety & Verification First:** Automated lockfiles (`.tm/lock`), atomic file writes, deterministic task dependency graphs (`--after`), and test command verification before marking tasks complete (`--run`).

---

## Quickstart & Installation

TrackMark is powered by Python and [uv](https://docs.astral.sh/uv/) for lightning-fast virtual environment management with zero setup friction.

### 0. Install with `uv`
```bash
# Install globally as a CLI tool (exposes `trackmark` and `tm` on PATH)
uv tool install "trackmark[all]"

# Or core CLI only (stdlib)
uv tool install trackmark

# Or run once without installing
uvx trackmark --help

# Or add to a Python project
uv add trackmark
```

### 1. Interactive Web Onboarding (Recommended)
From your TrackMark repository:
```bash
tm onboard
```
This opens the guided onboarding wizard in your browser:
1. Select an existing project directory or initialize a new workspace.
2. Stack, package managers, and test/build commands are auto-detected across 28+ languages.
3. Relevant specification documents (`PRD`, `ROADMAP`, `BRIEF`) are discovered and structured.
4. Tooling installs directly into `<project>/.tm/` without touching existing source code.

### 2. Fast CLI Initialization
Initialize TrackMark directly from the terminal inside any repository:
```bash
tm init .
```

### 3. Launching the Dashboard
Start the local dashboard for your project:
```bash
cd <project>
tm serve --open
```
*Pass `--dev` to enable live hot-reloading on the Python server backend.*

### 4. Upgrading Existing Projects
When TrackMark is updated, upgrade projects safely without overwriting your customized plans or files:
```bash
cd <project>
tm upgrade
```
*User-edited files are never overwritten; newer versions are staged non-destructively as `<file>.new`.*

---

## Shared Multi-Project Dashboard

Rather than running isolated dashboard servers on separate ports for every project, TrackMark provides a **Unified Projects Hub**:

* **Projects Hub View:** Overview of all onboarded repositories, their overall progress, active phases, open ticket statuses, and quick-launch links.
* **Header Project Switcher:** Easily switch the active workspace from the top navigation dropdown without restarting the server.
* **Dynamic State Sync:** The dashboard dynamically rebinds its SSE stream, terminal shells, ticket registers, and dependency maps to the newly selected project in real time.

---

## Tickets, Resolutions & SLAs

TrackMark includes an enterprise-grade, evidence-driven ticket management system stored right in `.tm/TICKETS.md`.

### SLA Priority Tiers
| Tier | SLA Target | Typical Use |
|---|---|---|
| **P0** | **4 hours** | Critical outages, security vulnerabilities, blocker defects |
| **P1** | **24 hours** | Major feature regressions, urgent blocker items |
| **P2** | **72 hours** | Standard bugfixes, routine enhancements |
| **P3** | **7 days** | Housekeeping, documentation updates, non-critical polish |

### Ticket CLI Commands
```bash
# Add a new ticket with automatic SLA calculation
tm ticket add "Fix memory leak in websocket listener" --priority P1 --sla 24h

# Check SLA health status (fails with exit code 1 if any SLA is breached)
tm ticket check

# List open or in-progress tickets
tm ticket list --status open

# Resolve a ticket (Strict requirement: MUST provide verifiable evidence note)
tm ticket resolve T-0001 --note "pytest tests/test_ws.py -> passed; memory profile flat" --task P1.04
```

---

## Agent Handoff Templates

Located in `.tm/docs/`, these templates allow any autonomous agent or human developer to pause, resume, and switch contexts with minimal token usage:

* **[`LEDGER.md`](src/trackmark/templates/docs/LEDGER.md):** Chronological, high-density state transition log with verification receipts.
* **[`ADR.md`](src/trackmark/templates/docs/ADR.md):** Architecture Decision Records capturing options considered, trade-offs, and decisions made.
* **[`EVIDENCES.md`](src/trackmark/templates/docs/EVIDENCES.md):** Reference repository for benchmark proofs, test runs, reproduction scripts, and external literature citations.
* **[`BLOCKERS.md`](src/trackmark/templates/docs/BLOCKERS.md):** Explicit tracking of active blockers, root causes, and prerequisites required to proceed.
* **[`HANDOFF.md`](src/trackmark/templates/docs/HANDOFF.md):** Compact session primer: what was accomplished, open threads, and the exact next action.
* **[`TICKETS.md`](src/trackmark/templates/docs/TICKETS.md):** Native issue register and SLA compliance table.

---

## CLI Reference

`TM` = `uv run .tm/tool/trackmark.py` (installed via `uv tool install trackmark`, `uv add trackmark`, or `uv sync`):

| Need | Command |
|---|---|
| **Verify Setup** | `TM doctor` *(Run at session start; all checks must pass)* |
| **Session Primer** | `TM context` *(Token-lean summary of active phase, ready tasks, last log)* |
| **Next Ready Tasks** | `TM next 5` *(Respects dependency `--after` graph)* |
| **Start a Task** | `TM set ID '~' --agent NAME --note "approach plan"` |
| **Complete a Task** | `TM set ID x --run --agent NAME` *(Runs test command automatically as proof)* |
| **Block a Task** | `TM set ID '!' --agent NAME --note "reason + unblock requirement"` |
| **Add New Task** | `TM add P1 "Verb + artifact + check" --after P1.01 --est 2h` |
| **Define Phase** | `TM phase P2 "Title" --exit "measurable criteria" --est "3 d"` |
| **Define Milestone** | `TM milestone "v1.0" 2026-12-01 P0,P1 "Release note"` |
| **Project Profile** | `TM profile Language="Python 3.12" Test="pytest" Build="uv sync"` |
| **Detailed Log** | `TM log --level warn --task P1.02 --detail @file "one-line note"` |
| **Ingest Templates** | `TM ingest` *(Converts filled markdown templates into plan tasks)* |
| **Rebuild Map** | `TM map --force` *(Re-computes AST dependency graph)* |
| **Gatekeeper / Lint** | `TM check` *(0 = ok, 1 = out of sync, 5 = lint warnings)* |

---

## MCP Server

TrackMark includes an embedded stdio **Model Context Protocol (MCP)** server. AI coding agents using MCP (such as Claude Code, Cursor, Gemini CLI, Windsurf) can interact with TrackMark via strongly-typed tools rather than raw text parsing.

Start the MCP server:
```bash
tm mcp
```

Sync pointer files and `.mcp.json` automatically:
```bash
tm agents-sync
```
This generates configuration and rules for:
* Claude Code (`CLAUDE.md`)
* Gemini CLI (`GEMINI.md`)
* Cursor (`.cursor/rules/trackmark.mdc`)
* GitHub Copilot (`.github/copilot-instructions.md`)
* Root `.mcp.json`

---

## Verification & Testing

TrackMark includes comprehensive unit and integration tests covering concurrent file locks, CLI commands, CRLF preservation, dependency graph resolution, upgrade safety, and language analyzers.

Run the test suite:
```bash
uv run pytest -q
```

---

## Documentation & Community

- **[TrackMark Wiki](https://github.com/manojpisini/trackmark/wiki)** — Full setup guide, user manual, CLI/MCP reference, architecture, and troubleshooting (`docs/wiki/`).
- **[Security Policy](SECURITY.md)** — Threat model, `LocalGuard` tokens, and vulnerability reporting.
- **[Contributing Guide](CONTRIBUTING.md)** — Local dev setup (`uv` + `bun`) and test guidelines.
- **[Code of Conduct](CODE_OF_CONDUCT.md)** — Community standards.
- **[License](LICENSE)** — MIT License © 2026 Manoj Pisini.

---

<p align="center">
  <sub>TrackMark is open-source software built for robust, trustworthy agentic workflows.</sub>
</p>
