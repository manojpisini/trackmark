# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `0.7.x` (current) | Yes |
| `< 0.7.0` | No (upgrade to `.tm/` via `tm upgrade`) |

## Security Model & Threat Boundaries

TrackMark is a local-first developer and agent tool:
- **Loopback-Only Binding:** `tm serve` and `tm -o` bind to `127.0.0.1` by default. Non-loopback `--host` binding prints a loud warning.
- **`LocalGuard` ASGI Middleware:** Every HTTP and WebSocket request validates `Host`, `Origin`, and `Sec-Fetch-Site` to prevent DNS rebinding, CSRF, and cross-site WebSocket hijacking.
- **Scoped Per-Session Tokens (`view`, `control`, `terminal`):**
  - `view` and `control` tokens are stored only in `~/.tm/hub.json` with owner-only permissions.
  - The interactive web terminal is **off by default** (`--terminal` enables it for a single session; the `terminal` token is printed in the CLI only and never persisted).
  - Browser sessions bootstrap via `/?token=...` → `303` redirect + `HttpOnly; SameSite=Strict` cookie.
- **Strict Content Security Policy:** `script-src 'self'` with zero inline scripts or `eval`.
- **Command Execution Trust (`tm set --run`):** Executing a repository's `Test` command requires explicit per-project trust in `~/.tm/trust.json` keyed by canonical path + command SHA-256.
- **Untrusted Plan Data:** `tm context` fences `.tm/PLAN.md` fields as untrusted data and caps field lengths.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, report them privately via:
- **GitHub Security Advisories:** https://github.com/manojpisini/trackmark/security/advisories/new
- **Email:** `manojpisini.dev@gmail.com`

Include reproduction steps, affected version, and impact. You will receive an acknowledgment within 48 hours.
