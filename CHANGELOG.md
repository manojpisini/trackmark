# Changelog

## [0.7.0.dev0] - Unreleased

- Renamed project from Trailmark to TrackMark (`.tm/`, `trackmark` / `tm` CLI).
- Restructured into `src/trackmark/` PyPI package layout with stdlib-only core.
- Added `LocalGuard` ASGI security middleware with `view`/`control`/`terminal` tokens.
- Added content-addressed evidence receipts (`receipt.py`) with SHA-256 freshness checks.
- Added dual-mode install (`global` vs `tm vendor`) and `.tm/` migrations.
