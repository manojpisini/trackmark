# Changelog

## [1.0.4] - 2026-12-20

- Added direct project dashboard launcher (`tm open`), expanded ticket records with scope/timeline/comments/resolutions, and added unresolved ticket triage alerts.
- Added configurable agent identities, department catalog, tone/voice/personality settings, scoped task generation, and modular commit rules.
- Added CI/CD workflow discovery and failure analysis, persistent footer dock with live status/calendar/resource indicators, and shared bottom panel for Terminal, Logs, and Files (Treemap/File tree).
- Added Dev headless command runner with live output, Codebase attack-surface/findings/snapshots analysis with optional Trail of Bits integration, consolidated Settings, and tab-width stability fixes.
- Fixed terminal attachment guard in `serve` and cleaned up remaining project naming references.

## [1.0.3] - 2026-12-16

- Enabled dashboard controlled terminal sessions per project without restarts.
- Scoped terminal working directories and resource limits to the selected project.
- Pre-filled onboarding with the current directory when launched through `tm init`.
- Updated terminal and onboarding documentation.

## [1.0.2] - 2026-12-16

- Fixed dashboard shell authentication to use the terminal credential.
- Kept terminal credentials out of read-only dashboard pages.
- Clarified when an active server must be restarted with terminal support.

## [1.0.1] - 2026-12-16

- Replaced hard-coded dashboard marks with the official TrackMark logo assets.
- Added the TrackMark browser icon to the dashboard and onboarding pages.
- Corrected visible TrackMark labels and the onboarding command.

## [0.7.0.dev0] - Unreleased

- Renamed project from Trailmark to TrackMark (`.tm/`, `trackmark` / `tm` CLI).
- Restructured into `src/trackmark/` PyPI package layout with stdlib-only core.
- Added `LocalGuard` ASGI security middleware with `view`/`control`/`terminal` tokens.
- Added content-addressed evidence receipts (`receipt.py`) with SHA-256 freshness checks.
- Added dual-mode install (`global` vs `tm vendor`) and `.tm/` migrations.
