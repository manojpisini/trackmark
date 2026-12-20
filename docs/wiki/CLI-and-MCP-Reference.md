# CLI & MCP Reference

All commands can be run as `tm <cmd>` or `trackmark <cmd>`.

## Core Planning & Execution

| Command | Description |
|---|---|
| `tm doctor` | Verify repo, plan markers, lint, profile, and architecture rules |
| `tm open` | Open or attach to this project's dashboard in the browser |
| `tm context [--since-handoff] [--budget]` | Token-lean session primer with optional handoff diff and token budget |
| `tm next [N]` | List next ready tasks whose `--after` dependencies are met |
| `tm add PHASE "text" [--after ID] [--est 2h] [--at ID]` | Add a task (origin `agent`) |
| `tm phase ID "Title" --exit "..." --est "2 d"` | Add a new phase |
| `tm set ID '~' --agent NAME --note "plan"` | Start a task |
| `tm set ID x --run [--trust] [--files a.py,b.py]` | Run `Test` command, write SHA-256 evidence receipt, mark done |
| `tm set ID '!' --agent NAME --note "reason"` | Mark a task blocked |
| `tm claim ID --agent NAME --ttl 2h` | Claim an exclusive time-bounded lease on a task |
| `tm release ID --agent NAME` | Release a task claim |
| `tm check [--strict]` | Verify plan sync, lint, and evidence receipt freshness (`--strict` fails on stale evidence) |

## Tickets, Logs, Archive & Export

| Command | Description |
|---|---|
| `tm ticket add "Title" --priority P1 --category security` | Open a triage ticket (`bug`, `error`, `security`, `perf`, `tech-debt`, `ops`) |
| `tm ticket resolve T-0001 --note "evidence" [--task ID]` | Resolve a ticket with mandatory evidence |
| `tm ticket check` | Exit non-zero if any ticket SLA is breached |
| `tm log --level warn --detail @file "note"` | Write an `L-xxxx` log entry with expandable markdown detail |
| `tm archive [--phase P0]` | Archive completed phases to `.tm/archive/PLAN.archive.md` |
| `tm log-rotate [--keep 200]` | Rotate older log rows to `.tm/logs/archive-YYYYMM.md` |
| `tm export --json` | Export full state JSON (`api_version: "1.0"`) |
| `tm export --schema state\|mcp` | Print JSON Schema (Draft 2020-12) for `/api/state` or MCP tools |

## Git, Hooks & Multi-Agent

| Command | Description |
|---|---|
| `tm commit-check "message"` | Validate commit message against past-tense, process-free rules |
| `tm hooks install\|remove\|status` | Manage `commit-msg` and `pre-push` git hooks |
| `tm merge-driver <base> <ours> <theirs> [--mode plan\|tickets]` | Merge `.tm/PLAN.md` or `.tm/TICKETS.md` by ID |
| `tm handoff --from A --to B --task ID --note "..."` | Record structured handoff checkpoint |
| `tm agents-sync` | Generate/update `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/trailmark.mdc`, `.github/copilot-instructions.md`, and `.mcp.json` |
| `tm mcp` | Run stdio MCP server (`trackmark_*` typed tools) |
