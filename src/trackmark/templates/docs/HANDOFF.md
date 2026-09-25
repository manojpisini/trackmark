# Multi-Agent Session Handoff & Identity Register
<!-- TEMPLATE: update active handoff before ending a session so the next agent resumes with zero token waste -->

## Active Handoff Checkpoint: [YYYY-MM-DD HH:MM]
- **Checkpoint ID:** HO-0001
- **Outgoing Agent:** [Agent Name | Model | Assigned Role]
- **Incoming Agent:** [Target Agent Name or Next Available Agent]
- **Current Phase:** [e.g. P1]
- **Session Objective:** [Goal accomplished or attempted in this session]

### 1. Completed in this Session
- [x] **[Task ID]** summary + verification command (`cmd -> exit 0`)
- [x] **[Task ID]** summary + verification command (`cmd -> exit 0`)

### 2. Current State & In-Flight Context
- **Branch:** `branch-name` (clean or dirty?)
- **Modified files:**
  - `path/to/file1` — [what was changed]
  - `path/to/file2` — [what was changed]
- **Active Task:** [Task ID if `[~]` WIP, or none]
- **Architectural Invariants Left Intact:** [Key assumptions or constraints preserved]

### 3. Blockers & Surprises
- **Blockers:** [None, or link to B-XXXX in BLOCKERS.md]
- **Surprises / Pitfalls:** [Any non-obvious behavior discovered during execution]

### 4. Immediate Next Step (For Incoming Agent)
- **Run this first:** `tm context`
- **Target task:** `[Task ID]`
- **Action plan:** [1-2 actionable sentences on what to do next]
- **Key files to read:** `path/to/relevant_file`

### 5. Multi-Agent Roster & Identity Registry
| Agent Identity | Model / Tooling | Primary Role | Active Responsibilities |
|---|---|---|---|
| Antigravity | gemini-2.5-pro | Lead Architect / Fullstack | Architecture, system design, core engine, frontend UI |
| Claude Code | claude-3-7-sonnet | Implementation Lead | Complex refactoring, algorithms, testing |
| Gemini CLI | gemini-2.5-flash | Research & Fast Ops | Research lookups, documentation, benchmark runs |
| Cursor / Copilot | inline models | In-IDE Assistant | Local file edits, completions, unit tests |
| Human Operator | manual | Product Owner | Requirements, reviews, approvals, escalations |

---

### 6. Handoff History Log
| Checkpoint ID | Timestamp | Outgoing Agent | Incoming Agent | Completed Tasks | Next Target | Status |
|---|---|---|---|---|---|---|
| HO-0001 | YYYY-MM-DD HH:MM | outgoing-agent | incoming-agent | P1.01 | P1.02 | verified green |
