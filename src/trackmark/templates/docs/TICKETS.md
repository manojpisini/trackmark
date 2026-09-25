# Tickets, Resolutions & SLA Register
<!-- TEMPLATE: Track tickets, SLA targets, and verified resolutions -->

Active and resolved tickets with service level agreements (SLAs). Resolved tickets must link to an evidence note and optional task ID or commit hash.

<!-- TICKETS:BEGIN -->
| ID | Priority | Status | Title | SLA | Created | Target | Resolved | By | Task | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
<!-- TICKETS:END -->

---

### SLA Priority Tiers
- **P0 (Critical):** 4-hour SLA. Production outage, blocker bug, or critical security flaw.
- **P1 (High):** 24-hour SLA. Major feature defect or urgent impediment.
- **P2 (Normal):** 72-hour SLA. Standard defect, enhancement, or planned maintenance.
- **P3 (Low):** 7-day SLA. Minor polish, documentation fix, or housekeeping.

### CLI Usage
- `TM ticket add "Title" [--p P0|P1|P2|P3] [--sla 4h] [--agent NAME] [--task ID]`
- `TM ticket resolve <ID> --note "evidence of fix" [--task ID] [--agent NAME]`
- `TM ticket set <ID> <open|wip|closed>`
- `TM ticket list [--status open|wip|resolved]`
- `TM ticket check` (verifies active SLAs)
