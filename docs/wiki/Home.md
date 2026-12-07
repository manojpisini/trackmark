# TrackMark Wiki

Welcome to the **TrackMark** documentation! TrackMark is a local-first, plan-driven progress tracking, evidence verification, and multi-project orchestration tool for **AI coding agents and developers**.

> **Note:** **TrackMark** (`tm` / `trackmark`, `.tm/`) is unrelated to Trail of Bits' `trailmark` security code-graph tool (though TrackMark can optionally ingest its JSON export to enrich dependency maps).

## Documentation Index

- **[Getting Started & Onboarding](Getting-Started)** — Installation, extras, global vs. project-scoped onboarding (`tm -o`, `tm init`), and upgrading legacy `.trailmark/` projects.
- **[Dashboard User Manual](User-Manual)** — Complete guide to the Projects Hub and all 11 dashboard tabs (Overview, Tasks, Tickets & Triage, Plan, Dev, Log, Git, Files, Map, Terminal, Settings).
- **[CLI & MCP Reference](CLI-and-MCP-Reference)** — Every `tm` command, evidence receipts, task claims/leases, git merge driver, archiving, and MCP stdio tools.
- **[Architecture & Security](Architecture-and-Security)** — `src/trackmark/` layout, Bun + Preact frontend, `LocalGuard` ASGI middleware, scoped tokens, strict CSP, and trust verification.
- **[Troubleshooting & Bug Reporting](Troubleshooting-and-Bugs)** — Diagnostics with `tm doctor`, lock recovery, Windows/macOS/Linux notes, and reporting bugs or security issues.
