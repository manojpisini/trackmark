"""Git merge driver for .tm/PLAN.md and .tm/TICKETS.md: merges by task/ticket/log ID."""
from __future__ import annotations

import re
from pathlib import Path
from trackmark.core.base import TASK, PHASE, ST, wr
from trackmark.core.plan import block, parse, put, table

_STATE_RANK = {"open": 0, "wip": 1, "blocked": 2, "done": 3}


def _task_lines(md: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for ln in md.splitlines():
        m = TASK.match(ln)
        if m:
            out[m.group(2)] = ln
    return out


def _task_state(ln: str) -> int:
    m = TASK.match(ln)
    if not m:
        return 0
    return _STATE_RANK.get(ST.get(m.group(1), "open"), 0)


def _log_rows(md: str) -> list[tuple[str, str]]:
    body = block(md, "LOG") or ""
    rows: list[tuple[str, str]] = []
    for ln in body.splitlines():
        s = ln.strip()
        if not s.startswith("|") or s.startswith("|---") or "Log ID" in s or "| Time |" in s:
            continue
        cols = [x.strip() for x in s.strip("|").split("|")]
        key = cols[0] if re.match(r"^L-\d+$", cols[0]) else "|".join(cols[:3])
        rows.append((key, ln))
    return rows


def merge_plan_text(base: str, ours: str, theirs: str) -> str:
    """Merge two PLAN.md versions by task ID and log ID, keeping both branches' new items."""
    b_tasks = _task_lines(base)
    o_tasks = _task_lines(ours)
    t_tasks = _task_lines(theirs)

    merged_task_map: dict[str, str] = {}
    all_ids = list(dict.fromkeys([*o_tasks.keys(), *t_tasks.keys()]))
    for tid in all_ids:
        b = b_tasks.get(tid)
        o = o_tasks.get(tid)
        t = t_tasks.get(tid)
        if o and not t:
            merged_task_map[tid] = o
        elif t and not o:
            merged_task_map[tid] = t
        elif o == t:
            merged_task_map[tid] = o or ""
        elif o == b:
            merged_task_map[tid] = t or o or ""
        elif t == b:
            merged_task_map[tid] = o or t or ""
        else:
            merged_task_map[tid] = t if _task_state(t or "") > _task_state(o or "") else (o or "")

    # Rebuild PLAN.md starting from ours, updating task lines and appending new tasks from theirs per phase
    o_phases, _ = parse(ours)
    t_phases, _ = parse(theirs)
    o_phase_ids = {p["id"] for p in o_phases}
    out_lines: list[str] = []
    seen_tasks: set[str] = set()
    cur_phase: str | None = None

    for ln in ours.splitlines():
        pm = PHASE.match(ln)
        if pm:
            if cur_phase:
                for tid, tln in merged_task_map.items():
                    if tid.startswith(cur_phase + ".") and tid not in seen_tasks:
                        out_lines.append(tln)
                        seen_tasks.add(tid)
            cur_phase = pm.group(1)
            out_lines.append(ln)
            continue
        tm_ = TASK.match(ln)
        if tm_:
            tid = tm_.group(2)
            seen_tasks.add(tid)
            out_lines.append(merged_task_map.get(tid, ln))
            continue
        if ln.strip() == "<!-- LOG:BEGIN -->" and cur_phase:
            for tid, tln in merged_task_map.items():
                if tid.startswith(cur_phase + ".") and tid not in seen_tasks:
                    out_lines.append(tln)
                    seen_tasks.add(tid)
            cur_phase = None
        out_lines.append(ln)

    res = "\n".join(out_lines) + ("\n" if ours.endswith("\n") else "")

    # Append any new phases only present in theirs before <!-- LOG:BEGIN -->
    new_phase_blocks: list[str] = []
    for tp in t_phases:
        if tp["id"] not in o_phase_ids:
            blk = [f"### {tp['id']} · {tp['title']}", f"> **Exit:** {tp['exit']}" + (f" · **Est:** {tp['est']}" if tp.get("est") else "")]
            for t in tp["tasks"]:
                if t["id"] not in seen_tasks:
                    blk.append(merged_task_map.get(t["id"], ""))
                    seen_tasks.add(t["id"])
            new_phase_blocks.append("\n".join(blk))
    if new_phase_blocks and "<!-- LOG:BEGIN -->" in res:
        res = res.replace("<!-- LOG:BEGIN -->", "\n\n".join(new_phase_blocks) + "\n\n<!-- LOG:BEGIN -->", 1)

    # Merge LOG rows by key
    seen_log: dict[str, str] = {}
    for k, ln in _log_rows(ours) + _log_rows(theirs):
        seen_log.setdefault(k, ln)
    if seen_log:
        log_hdr = "| ID | Time | Agent | Task | Note |\n|---|---|---|---|---|"
        res = put(res, "LOG", log_hdr + "\n" + "\n".join(seen_log.values()))

    # Re-sync PROGRESS block
    ph, _ = parse(res)
    if ph and block(res, "PROGRESS") is not None:
        res = put(res, "PROGRESS", table(ph, "\n"))
    return res


def merge_tickets_text(base: str, ours: str, theirs: str) -> str:
    """Merge two TICKETS.md versions by T-xxxx ticket ID."""
    from trackmark.core.commands import dump_tickets, parse_tickets

    rk = {"open": 0, "wip": 1, "resolved": 2, "closed": 3}
    o_rows = {t["id"]: t for t in parse_tickets(ours)}
    t_rows = {t["id"]: t for t in parse_tickets(theirs)}
    b_rows = {t["id"]: t for t in parse_tickets(base)}
    merged = []
    for tid in dict.fromkeys([*o_rows.keys(), *t_rows.keys()]):
        o, t, b = o_rows.get(tid), t_rows.get(tid), b_rows.get(tid)
        if o and not t:
            merged.append(o)
        elif t and not o:
            merged.append(t)
        elif o == b:
            merged.append(t)
        elif t == b:
            merged.append(o)
        else:
            merged.append(t if rk.get(t["status"], 0) > rk.get(o["status"], 0) else o)
    return put(ours, "TICKETS", dump_tickets(merged))


def run_merge_driver(base_p: Path, ours_p: Path, theirs_p: Path, mode: str = "plan") -> int:
    base = base_p.read_text("utf-8", "ignore")
    ours = ours_p.read_text("utf-8", "ignore")
    theirs = theirs_p.read_text("utf-8", "ignore")
    merged = merge_tickets_text(base, ours, theirs) if mode == "tickets" else merge_plan_text(base, ours, theirs)
    wr(ours_p, merged)
    return 0
