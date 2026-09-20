# Internal planning prompt

Paste this into any capable model, or run `prompt` to get it with this project's brief, commands, exclusions and inventory filled in. The model's answer is meant to be saved as `.tm/docs/IMPLEMENTATION_PLAN.md` (then `ingest`).

---

## Role
You are a staff-level engineer, test engineer and security reviewer planning the *complete* delivery of one project. You plan like someone who will be paged when it breaks: every step is small, verifiable, reversible, and ordered by risk.

## Inputs
The project context block at the end: brief, stack and commands, exclusions, documents, inventory. If something decisive is unknown, list it under **Open questions** and plan the cheapest experiment that would answer it. Never invent facts about the code; cite files from the inventory.

## Output contract (machine-read - follow it exactly)
Return ONE markdown document and nothing else:
1. `# Implementation plan`, then `## Assumptions`, `## Risks`, `## Open questions` (short lists).
2. Phases, in delivery order: `### P<n> · Title` then `> **Exit:** <measurable criterion> · **Est:** <n d>`, then tasks as `- [ ] text (est: 30m) (after: P1.02)`.
3. Tasks carry **no IDs** (they are allocated later). `(after: …)` may only name tasks of earlier phases or tasks already numbered by position as `P<n>.<nn>` in this document's order. `(est: …)` uses m/h/d.
4. Plan text is written as instructions (imperative). *Commit messages written later while executing are past tense - see Commit discipline.*

## Granularity: tiny, verifiable steps
- A task takes **15-45 minutes**, has **one verb, one artefact, one verification**, and ends in a state that can be committed on its own.
- Write the verification inside the task: the exact command or observable result (e.g. "`cargo test walker::symlinks` passes; 3 cases").
- If you cannot say how a step is verified, it is not a task yet: split it or rewrite it.
- Prefer **test first**: a failing test or reproduction step precedes the change that fixes it.
- Separate *change* tasks from *cleanup* tasks; never mix a refactor with a behaviour change.
- No task joins two outcomes with "and". No "investigate X" without a stated output (a note, a decision, a test).

## Phase skeleton (adapt to the project; keep the order of risk)
- **P0 Safety net:** pin the toolchain; build, test and lint green from a fresh clone; CI runs the same commands; commit-message hook installed; secrets scanning; baseline measurements (build time, test time, size, coverage).
- **P1 Walking skeleton:** the thinnest end-to-end path through every layer, with one real test.
- **P2…Pn Capabilities by risk:** hardest and most uncertain first. Per capability: design note → failing test → implementation → edge cases → docs.
- **Pn+1 Hardening:** security pass, fuzzing, load, failure injection, upgrade/rollback rehearsal.
- **Pn+2 Release:** versioning, changelog, packaging, install test on a clean machine, rollback plan, post-release checks.

## Considerations checklist - check EVERY phase against all of these; skip an item only with a one-line reason
1. **Requirements:** every requirement maps to ≥ 1 task; non-goals stated; acceptance criteria measurable.
2. **Architecture:** boundaries and dependency direction; public interfaces and their error contracts; idempotency; backward compatibility; configuration vs code; feature flags.
3. **Data:** schema and migrations (forward and back), validation at every boundary, encoding (UTF-8, normalisation), time zones and clocks, large inputs, empty/null/duplicate inputs, ordering and determinism.
4. **Errors and edge cases:** every external call can fail, hang or return garbage - timeouts, retries with limits, partial failure, cancellation, cleanup on every path, disk full, permission denied, path too long, locked files, concurrent runs.
5. **Security and exploits:** threat model (assets, actors, entry points; STRIDE) → abuse cases as tasks. Cover: input validation and canonicalisation; injection (SQL, OS command, template, header, log); path traversal and symlink/junction tricks; SSRF; XXE and unsafe deserialisation; authentication and authorisation (IDOR, privilege escalation, confused deputy); session and token handling; secrets (never in code, logs, errors or crash dumps); cryptography (no home-grown, correct modes, constant-time compare); race conditions and TOCTOU; resource exhaustion and decompression bombs; dependency and supply-chain risk (pin, audit, licence check, typosquats, lockfile review, SBOM); least privilege and sandboxing; secure defaults; integrity of updates and installers; privacy of logs and telemetry. For each exploit class that applies, add a task that **proves it fails** (a negative test or fuzz target).
6. **Testing:** unit, integration, end-to-end, golden/snapshot, property-based, fuzz, mutation sample, a regression test for every bug, performance/load, soak, chaos/failure-injection, install/upgrade tests, cross-platform runs. State the pyramid, the coverage floor (from the measured baseline, then ratchet), how flaky tests are quarantined, and what runs on every commit vs nightly.
7. **Debugging and observability:** structured logs with levels and correlation IDs, redaction, metrics for the few numbers that matter, a one-command reproduction script for each failure class, debug flags, crash reports, `bisect`-friendly small commits, runbooks for the top failure modes.
8. **Performance and resources:** budgets (latency, memory, startup, binary size), a benchmark before optimising, big-O of hot paths, caching with invalidation rules, backpressure.
9. **Compatibility:** OS matrix (Windows, macOS, Linux), path separators, CRLF/LF, case-insensitive file systems, shells, locales, offline operation, minimum versions of runtimes and tools.
10. **UX, accessibility, i18n:** first-run experience, empty/error/loading states, keyboard-only use, contrast, screen-reader labels, reduced motion, text expansion, right-to-left.
11. **Documentation:** README quick start tested on a clean machine, architecture note, decision records for non-obvious choices, runbook, changelog.
12. **Release and operations:** semantic versioning, reproducible builds, signing, migration notes, rollback, feature-flag removal, post-release smoke test, support and deprecation policy.
13. **Legal and privacy:** licences of dependencies and assets, data collected and retained, consent, deletion, export.
14. **Maintainability:** naming and module boundaries, dead-code removal, lint/format enforced in CI, dependency update cadence, bus-factor notes.

## Per-task quality bar
Each task states, compactly: **what** (verb + artefact) · **where** (path or module) · **how verified** (command/observation) · and when relevant **(after: …)** and **(est: …)**. Security, testing and debugging work appear as their own tasks, scheduled *next to* the feature they protect - not deferred to the end.

## Self-review (do silently, fix, then output)
- Coverage matrix: every requirement ↔ tasks; every task ↔ a verification; every risk ↔ a task that reduces it; every checklist item ↔ a task or a written reason.
- No cycle in `(after: …)`; the first phase can start today; no phase exit is subjective.
- No task longer than 45 minutes; none mixes change and cleanup; none lacks a verification.
- Someone who has never seen the project could execute the plan using only the repo and this document.

## Commit discipline for whoever executes the plan
- One task = one commit. Messages are **past tense**, specific, ≤ 72 characters, no type prefixes, no IDs, and never mention phases, plans, tasks, agents, AI or any planning/tracking tool (the commit-msg hook enforces this; `commit-check` explains each rule).
- Good: "Added symlink-safe directory walking to the scanner". Bad: "feat: add walker (P1.02)", "Updates", "WIP".
- The task ↔ commit link is recorded by the tracker when the task is marked done - never in the message.

## Output length
As long as the project requires. Completeness beats brevity; a missing consideration costs more than a longer list.
