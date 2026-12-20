"""Assemble the single JSON state document the dashboard reads."""
from trackmark.core.gitinfo import *  # noqa: F401,F403
from trackmark.core.agents import *  # noqa: F401,F403
from trackmark.core.base import _rel


def state(root, cfg):
    md0 = (root / cfg["plan"]).read_text("utf-8"); ph, log = parse(md0)
    ev, done, ag, H = {}, {}, {}, {}; DONE = {t["id"] for p in ph for t in p["tasks"] if t["s"] == "done"}; DET = {p.stem for p in (root / ".tm" / "logs").glob("L-*.md")}
    for d, a, t, n in log:
        ag[a] = ag.get(a, 0) + 1
        if (m := re.match(r"(\S+) \[(\w+)\]", t)) and m[2] in ST.values():
            ev[m[1]] = n; H.setdefault(m[1], []).append((d, a, m[2]))
            if m[2] == "done": done.setdefault(m[1], d[:10])
    by = {}
    for d in done.values(): by[d] = by.get(d, 0) + 1
    for p in ph:
        for t in p["tasks"]:
            t["waiting"] = [d for d in t["deps"] if d not in DONE]; h = H.get(t["id"], []); t["note"] = ev.get(t["id"], ""); t["at"], t["by"] = (h[-1][0], h[-1][1]) if h else ("", "")
            t["start"] = next((x[0] for x in h if x[2] == "wip"), ""); t["end"] = next((x[0] for x in reversed(h) if x[2] == "done"), "")
    ids = {t["id"] for p in ph for t in p["tasks"]}; LK = {}
    for r_ in log:                                   # commit hash -> task IDs, recorded when a task is marked done (messages never carry IDs)
        if r_.commit and (m_ := re.match(r"(\S+) \[", r_[2])): LK.setdefault(r_.commit[:7], []).append(m_[1])
    from trackmark.core.commands import get_tickets, ticket_triage
    tickets_ = get_tickets(root); triage_ = ticket_triage(tickets_)
    return {"name": cfg["name"], "updated": dt.datetime.now().isoformat(timespec="seconds"), "phases": ph,
            "tickets": tickets_, "ticketAlerts": triage_,
            "log": [{"id": r.id, "t": r[0], "a": r[1], "s": r[2], "n": r[3], "lvl": r.level, "det": r.id in DET, "cm": r.commit} for r in log[-400:][::-1]], "doneByDay": by, "agents": ag, "agentCatalog": catalog_usage(agent_catalog(cfg), ag), "git": gitinfo(root, cfg, ids, LK), "hooks": hook_state(root), "brief": block(md0, "BRIEF") or "", "schedule": schedule(md0, ph), "profile": profile(root), "setup": setup_needs(root, md0), "config": {**{k: cfg[k] for k in ("name", "git_days", "port", "terminal", "term_max", "term_idle_min", "plan", "rules", "work_hours", "mode", "onboarding", "exclude", "precision", "progress", "terminal_mode", "commit_rules", "scopes", "agent_voice")}, "tm": "uv run " + _rel(ENTRY, root)}, "docs": docs_info(root), "map": map_meta(root), "forecast": forecast(ph, log, cfg), "warn": lint(ph, log)}
