# Troubleshooting & Bug Reporting

## Quick Diagnostics

Run `tm doctor` inside your project first. Every `✗` prints a concrete `fix:` command.

## Common Issues

| Symptom | Cause & Fix |
|---|---|
| `no .tm/config.json here or above` | Run `tm init` (or `tm -o .`) inside your project, or `tm upgrade` if migrating from `.trailmark/`. |
| `plan is locked by another writer (.tm/lock)` | Another agent or dashboard write is in progress; retry in a moment. Crashed locks older than 30 s auto-clear. |
| `Test command ... is not trusted` | First-time `--run` protection: re-run interactively or pass `--trust` (or `TM_TRUST=1` in CI). |
| `NOT marked done: verdict is no-tests / unverified` | Test command exited 0 without running any tests or without parseable test counts. Add real tests or set `evidence.require_counts = false` in `.tm/config.json`. |
| `covered files changed after the run` | A file recorded in `--files` changed after the test run. Re-run `tm set ID x --run` to refresh the receipt. |
| Terminal tab says `Terminal is off` | Interactive shells are off by default for security. Start with `tm serve --terminal`, or enable read-only activity mode in **Settings → Dashboard**. |
| `pywinpty missing` on Windows | Install the terminal extra: `uv tool install "trackmark[all]"` (or `uv sync --extra all` from source). |

## Reporting Bugs & Security Issues

- **Bugs & Feature Requests:** Open an issue at https://github.com/manojpisini/trackmark/issues using the Bug Report or Feature Request template. Include `tm --version`, OS, Python version, and reproduction steps.
- **Security Vulnerabilities:** Do **not** open a public issue. Email `manojpisini.dev@gmail.com` or use GitHub Security Advisories: https://github.com/manojpisini/trackmark/security/advisories/new.
