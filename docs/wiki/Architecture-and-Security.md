# Architecture & Security

## Package Layout

```text
src/trackmark/
  __init__.py  __main__.py  _version.py  cli.py  mcp.py  py.typed
  core/
    base.py         # Grammar, config defaults, O_EXCL lockfile, atomic writes, hub registry
    plan.py         # Parser, progress table sync, lint, Monte-Carlo forecast + calibration
    receipt.py      # Content-addressed SHA-256 evidence receipts & freshness checks
    mergedriver.py  # ID-based git merge driver for PLAN.md and TICKETS.md
    gitinfo.py      # Git graph, churn, tags, GitHub/GitLab PR/CI, hook installer
    state.py        # State aggregator for /api/state and tm export
    install.py      # Global/vendored installer, .trailmark/ -> .tm/ migration, upgrade
    commands.py     # CLI command handlers, trust.json, claims, tickets, archive, rotation
    detect.py       # Stack/toolchain/doc/dependency detector & deadline estimator
    graph.py        # 28-language AST/import analyzer
    mapgen.py       # Background MAP.json builder, content-hash cache, Trail of Bits enrichment
    scope.py        # Exclusion pattern matcher
    commitrules.py  # Past-tense commit rules & pre-push gate
    mcp.py          # Stdio MCP JSON-RPC server
  langs/            # 28 language plugins (Assembly to Zig)
  server/
    common.py       # CachedStaticFiles, render_html_shell, bounded_enqueue, healthz
    guard.py        # Pure-ASGI LocalGuard (Host, Origin, Sec-Fetch-Site, tokens, CSP)
    server.py       # Starlette multi-project dashboard hub & SSE/WebSocket endpoints
    onboard.py      # Starlette onboarding wizard server
  web/              # Zero-inline-script HTML shells, vendored JS, compiled Bun+Preact assets
  templates/        # Project templates installed into .tm/
  schemas/          # JSON Schemas for /api/state and MCP tools
```

## Security Controls

1. **`LocalGuard` Pure-ASGI Middleware:** Covers HTTP, SSE (`/events`), and WebSockets (`/ws/term`), enforcing loopback `Host`, `Origin`, and `Sec-Fetch-Site` checks.
2. **Three-Tier Token Model:** `view` (`GET`/`HEAD`/`OPTIONS`), `control` (mutating endpoints), and `terminal` (`/ws/term`). `view` and `control` tokens are saved with owner-only permissions in `~/.tm/hub.json`; `terminal` is off by default and never persisted.
3. **Strict Content Security Policy:** Compiled Bun + Preact bundles eliminate all inline `<script>` tags and `eval()`, enabling `script-src 'self'`.
4. **Untrusted Repo Execution Guard:** `tm set --run` verifies per-project command trust in `~/.tm/trust.json` (keyed by canonical path + command SHA-256).
5. **Bounded SSE Queues:** Connected tabs use `asyncio.Queue(maxsize=32)` with oldest-event dropping so stalled tabs cannot exhaust server memory.
