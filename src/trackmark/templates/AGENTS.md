# TrackMark — agent protocol (read fully once, then use §0)

**Scripts do the heavy lifting; you fill in the data.** Never hand-write tracker lines — call a command. Markdown = for agents (truth). Dashboard = for humans (read-only view; never an input).
`TM` = `uv run scripts/trailmark/trailmark.py` · plan = path in `.tm/config.json` (`plan`, default `docs/PLAN.md`).

## 0. Cheat sheet
| Need | Command |
|---|---|
| Verify setup (**run first, every session**) | `TM doctor` |
| **Cheapest session primer** (use instead of re-reading the plan) | `TM context` |
| What next (ready tasks only; honours dependencies) | `TM next 5` |
| New task with dependencies / estimate | `TM add P1 "Verb + artifact + check" --after P1.01,P1.02 --est 2h` |
| Project inventory (script-generated: stack, layout, entry points, tests, TODOs, git history, docs) | read `.tm/SCAN.md`; refresh with `TM scan` |
| One-time onboarding | follow the ONBOARDING block at the end of AGENTS.md → `TM onboarding done` |
| Check a commit message · install the hook · internal planning prompt | `TM commit-check "Added …"` · `TM hooks install` · `TM prompt` (full planning prompt with this project's context) |
| Log with level + expandable detail · templates → plan data · rebuild the map | `TM log --level warn --detail @file "note"` · `TM ingest` · `TM map --force` |
| Typed tools for MCP clients / other agent products | `TM mcp` (stdio server) · `TM agents-sync` writes CLAUDE.md, GEMINI.md, Cursor and Copilot pointers + `.mcp.json` |
| Start / block / finish a task | `TM set ID '~' --agent NAME --note "plan"` · `TM set ID '!' … --note "why + needed"` · `TM set ID x --run --agent NAME` (runs the profile Test command itself, records its exit code + output tail; refuses on failure) or `TM set ID x … --note "ran X → result"` |
| New task / phase / milestone | `TM add P1 "Verb + artifact + check"` · `TM phase P2 "Title" --exit "measurable" --est "2 d"` · `TM milestone "v1.0" 2026-12-01 P0,P1 "note"` |
| Fill project profile | `TM profile Language="Go 1.23" Build="go build ./..." Test="go test ./..." Lint="golangci-lint run" Run="go run ."` (keys: Name Language Build Test Lint Run Rules Vocabulary Caveats) |
| Tickets & SLAs (P0: 4h · P1: 24h · P2: 72h · P3: 7d) | `TM ticket add "Title" --priority P1 --sla 24h` · `TM ticket resolve T-0001 --note "evidence"` · `TM ticket check` |
| Multi-agent handoff checkpoint | `TM handoff` (view active) · `TM handoff --from ME --to NEXT --task ID --note "objective"` |
| Regenerate / gate | `TM sync` · `TM check` (0 ok · 1 out of sync · 5 lint warnings) |
| Human dashboard | `TM serve --open` (setup, plan, dev, tickets, files, map, terminal are in the browser) |

## 1. Preflight — `TM doctor` must end `all checks passed`
Every ✗ prints its own `fix:`. Apply fixes top-down, re-run. Never continue on a ✗ except by logging why. If `uv` is missing: install from docs.astral.sh/uv, or run stdlib-only commands with `python scripts/trailmark/trailmark.py <cmd>` (only `serve` needs uv/uvicorn).

## 2. File contract
| Region | Who writes | How |
|---|---|---|
| `<!-- PROGRESS -->` block, `<!-- LOG -->` rows, task checkboxes | **commands only** | `set`/`sync` (atomic writes, UTC-free local timestamps `YYYY-MM-DD HH:MM`) |
| New tasks / phases / schedule rows | commands only | `add` / `phase` / `milestone` (they allocate IDs, validate, keep line endings) |
| `<!-- BRIEF -->` block | you or human | free markdown: goal, scope, non-goals, constraints (≤ 1 page) |
| `<!-- PROFILE -->` block (§9) | `TM profile` or dashboard | never hand-edit values to non-`TODO` guesses |
| Task *text* | you, only to clarify | keep the `- [ ] **ID** text` shape; never touch the ID |
Exact shapes (for reading/regex only): phase `### P1 · Title` + `> **Exit:** … · **Est:** …` · task `- [ ] **P1.01** text` (`[ ]`/`[~]`/`[x]`/`[!]`) · log row `| 2026-10-05 14:32 | agent | P1.01 [done] | note |` · schedule row `| Name | YYYY-MM-DD | P0,P1 | note |`. IDs are permanent: never renumber, reuse or delete.

## 2b. IDs, origins, logs, templates, map (what the dashboard shows)
- **IDs are permanent and script-assigned:** phase `P1` · task `P1.02` · log `L-0042`. Position in the plan is free: `add --at P1.02` inserts a task right after P1.02 (new ID, same phase).
- **Origin tag** on every phase/task (`(src: …)`, written by scripts — never edit it): `initial` (from the template) · `user` (added in the dashboard) · `agent` (added by you via CLI/MCP — the default) · `import` (created by `ingest`/seeding from documents).
- **Logs:** every `set`/`add`/`phase` writes a row (ID, time, agent, level `info|ok|warn|error`; inferred from the state if omitted). For anything non-trivial: `log --level warn --task P1.02 --agent NAME --detail @file "one-line note"`. The dashboard expands it with the detail, the task and linked commits. Write the detail using `.tm/docs/LOG_ENTRY.md`.
- **Templates → data (scripts interpret them):** fill `.tm/docs/BRIEF.md`, `IMPLEMENTATION_PLAN.md`, `RELEASE_PLAN.md` (and `BUILD_PLAN.md`, shown on the Plan tab) in their exact format, delete the `<!-- TEMPLATE -->` line, run `ingest`. Token-lean agent templates in `.tm/docs/` (`LEDGER.md`, `ADR.md`, `EVIDENCES.md`, `BLOCKERS.md`, `HANDOFF.md`, `TICKETS.md`) let any agent resume context with minimal token usage.
- **Architecture Decision Records (ADRs):** `.tm/docs/ADR.md` is initialized with `ADR-001` capturing the stack architecture baseline during onboarding. Record new decisions chronologically with options, rationale, and verification receipts.
- **Multi-Agent Handoff:** `TM handoff` records structured transition checkpoints into `.tm/docs/HANDOFF.md`, providing incoming agents with immediate target tasks, verification receipts, and execution commands.
- **Codebase & Dev Intelligence:** The dashboard `Dev` tab surfaces full codebase metrics (LOC, test code ratio %, language shares), runtime toolchains, script runners, and production vs. dev dependencies categorized by function.
- **Rich Agent Document Cards:** Dashboard `Plan` tab provides interactive card views for ADRs, Blockers, Evidences, Ledger, and Handoff with instant Raw Markdown toggles.
- **Tickets & SLAs:** `.tm/TICKETS.md` tracks tickets with SLA tiers (P0: 4h · P1: 24h · P2: 72h · P3: 7d). Resolving requires `--note` with resolution evidence and optional linked task ID. Checked via `TM ticket check` and visualized on the dashboard.
- **Dependency map:** `.tm/MAP.json` (graph, analysis and layout) is built by scripts in the background; the dashboard only reads it. If static analysis misses links (dynamic imports, services), add them to `.tm/map.overrides.json` (`edges`, `notes`, `ignore`, `external`) and run `map --force`.
- **Exclusions:** the user may exclude folders/files from TrackMark (`config.json` → `exclude`). They are hidden from the tree, treemap, map, scans and hotspots; you may still read them whenever the user asks.

## 3. Task loop (one task `~` at a time; lowest open ID of the current phase)
1. `TM next 1` → `TM set ID '~' --agent <you> --note "approach"`
2. Smallest change meeting the task text; tests in the same change.
3. Run the §9 Build/Test/Lint commands; keep the real output.
4. `TM set ID x --agent <you> --note "<command> → <result>"` (refused without a note — evidence is what you ran and saw, never "done").
5. Commit `ID: imperative summary` (ID first; the dashboard links commits to tasks) including the plan file.
6. `TM check` → `in sync`. Exit 5 = fix lint warnings.
Discovered work → `TM add` (never silent scope creep). Blocked → `'!'` with what is needed, then take an *independent* task or stop.

## 3b. Git commit rules (enforced by the commit-msg hook; `TM commit-check "message"` explains any rejection)
1. **Past tense, always.** Subject starts with a past-tense verb: *Added, Fixed, Removed, Renamed, Refactored, Replaced, Moved, Extracted, Documented, Tested, Bumped, Built…* Present/imperative/third-person (*Add, Adds, Adding*) is rejected, as are ambiguous forms (*Set, Put, Cut, Read*) - rephrase.
2. **Never mention process or tooling:** phases, plans, tasks, milestones, roadmap, backlog, sprints, tickets, IDs like `P1.02` or `L-0042`, onboarding, agents, AI/LLM/assistant names, the tracker, or its files. Describe the *code change* only.
3. One sentence, ≤ 72 characters, capital first letter, no trailing period, no emoji, no `feat:`/`fix(x):` prefixes, ≥ 3 words, specific (no *WIP, misc, stuff, various, changes, updates, tweaks*).
4. Optional body after a blank line, wrapped at 72, explaining **why** (not what). Bullets also start with past-tense verbs. No "I", "we", "this commit".
5. One logical change per commit; never mix a refactor with a behaviour change. Merges and reverts get your own wording ("Merged the export work into main", "Reverted the cache change that broke startup") - git's defaults are rejected.
6. Good: *Added symlink-safe directory walking to the scanner* · *Fixed the crash on empty project folders*. Bad: *feat: add walker (P1.02)*, *Updates*, *Added the TrackMark task list*.
7. Before committing you may run `TM commit-check "message"` (or the MCP tool `trailmark_commit_check`). Never bypass the hook with `--no-verify`.

## 4. Handoff (final `--note` of a session)
`DONE: <ids> · NEXT: <id> · CHECKS: <cmd → result> · NOTES: <risks/decisions>`

## 5. Safety defaults (extend in §9, never weaken)
No deleting/overwriting data you didn't create · no secrets read/printed (`.env*`, keys) · no new dependency or network install without a log note · destructive actions: dry-run first, human confirms · tests never touch real user data · subprocess arg lists, never `sh -c` on interpolated text · stop and ask on product decisions, API/schema freezes, credentials. The dashboard terminal is a real shell: loopback only, per-run token; `TM_TERMINAL=0` disables it.

## 6. Fail cases
| Symptom | Cause → action |
|---|---|
| `no .tm/config.json` | not onboarded → run `onboard` (or `init <dir>`) from the TrackMark checkout |
| `unknown task X; did you mean …` | typo → use a suggested ID; `TM next` lists valid ones |
| `PROGRESS/LOG markers missing` | hand-edited/foreign plan → copy blocks from `templates/PLAN.md`, `TM doctor` |
| `marking done requires --note` | add evidence |
| `unknown phase` / `phase exists` | `TM phase …` first / pick next free ID |
| `OUT OF SYNC` | someone edited checkboxes by hand → `TM sync` |
| lint: `[x] with no log evidence` | ticked by hand → `TM set ID x --note …` to log it (or revert the tick) |
| lint: `more than one in progress` | finish or `o`-reset extras |
| `plan is locked by another writer` | another agent/server is writing → retry in seconds; a crashed holder's lock self-clears after 30 s (`.tm/lock`) |
| lint: `in progress for Nh (stale?)` | task `~` > 8 h → finish, `'!'` block, or `o` reset it |
| `kept your modified X (… .new)` after `upgrade` | you changed tooling locally → diff `X.new`, merge by hand |
| `waits on unknown task` / `started before its dependency` / `dependency cycle` | fix the `(after: …)` list on that task (IDs must exist; start only when dependencies are `x`) |
| `onboarding pending` (doctor) | do the ONBOARDING block steps, then `TM onboarding done` |
| Dashboard blank / not live | server not running → `TM serve`; port busy → `--port N` |
| Terminal "closed" | idle > `term_idle_min` (30), already `term_max` (3) sessions, `"terminal": false` in config, or: | needs Windows 10 1809+ (ConPTY via pywinpty, installed by uv) or POSIX; origin/token checks fail if opened via a non-localhost URL |
| Map empty | no supported source files in scanned tree (skips `.git node_modules .venv target dist build`) |
| CRLF/LF mixed | commands preserve the file's existing line endings — don't normalise manually |

**Tooling maintenance:** `uv run pytest -q` (48 self-tests: every command, CRLF, concurrent writers, locks, upgrade safety, all 28 language plugins) · update a project's copy: run `@@SRC@@scripts/trailmark/trailmark.py upgrade` inside it (never overwrites files you edited). Front-end libraries are vendored in `scripts/trailmark/vendor/` (works offline; licences in `vendor/licenses/`).

## 7. Verify before ending a session (cross-check)
`TM doctor` ✓ · `TM check` = `in sync` · `git status` shows only intended files · every `x` has a log row with evidence · no task left `~` without a handoff note · build/test/lint from §9 re-run green at the final commit.

## 8. Adapting TrackMark to any project (in order; each step is verifiable)
1. From your TrackMark checkout run `uv run @@SRC@@scripts/trailmark/trailmark.py onboard` (browser UI: pick the project folder → stack, versions and commands are auto-detected → everything installs into `<project>/.tm/` and this section is added to the project's AGENTS.md). CLI alternative: `... init <dir>`.
2. **Onboard** in the browser (Overview → *Finish setup*: goal + stack + commands) **or** `TM profile …` and edit the BRIEF block. Profile values must come from files you read (manifests, CI, README), then run each command once; a failing one becomes task `P0.xx`.
3. **Phases** (risk-ordered, independently shippable): P0 build/test green → foundation/safety → core features → UX → quality (coverage/perf/a11y) → docs/packaging → release. `TM phase P1 "…" --exit "<measurable>" --est "<n d>"` then `TM add P1 "…"` per task: ≤ half a day, starts with a verb, names the artifact and the check; split anything containing "and"; last task of each phase `Phase exit verified; merge`.
4. **Milestones**: `TM milestone "Beta" <date> P0,P1,P2` (dashboard Plan tab shows progress, days left, late/at-risk).
5. **Gates**: measure the current baseline first (coverage, perf, size), set thresholds from it, ratchet later.
6. **New stack**: add idioms + *pinned versions* to Rules/Caveats; verify APIs against installed docs/`--help` instead of memory.
7. **Monorepo**: one `.tm/config.json` per tracked root (`name`, `plan`, `port`).
8. `TM doctor` → all ✓; add `TM check` to CI.
Dependency map covers Assembly, Bash, C, C++, Docker, Dockerfile, Elixir, Erlang, Go, Java, JavaScript, JSON, Kotlin, Lua, Node, Odin, PostgreSQL, PowerShell, Python, Regex, Rust, SQL, Swift, TOML, TypeScript, Web, YAML, Zig — one plugin file each in `scripts/trailmark/langs/` (add a language by adding a file).

## 9. PROJECT PROFILE (managed by `TM profile` / dashboard; `TODO` = unfilled → do §8 first)
<!-- PROFILE:BEGIN -->
```
Name: TODO
Language: TODO
Build: TODO
Test: TODO
Lint: TODO
Run: TODO
Rules: TODO
Vocabulary: TODO
Caveats: TODO
```
<!-- PROFILE:END -->

**Definition of done** — task: behaviour implemented · tests added and passing · lint clean · docs touched if behaviour changed · evidence logged. Phase: all tasks `x` · full suite + CI green · exit criteria measured and logged · merged.
**Anti-patterns** — ticking on intent · batching ticks · vague evidence · hand-editing generated regions · renumbering IDs · giant or per-file tasks · hiding blockers · treating the dashboard as input.
