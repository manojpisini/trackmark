"""Tests for v1.0 features: Bun+Preact CSP, merge driver, archive, log rotation, calibration, map cache, schemas, and Hypothesis fuzzing."""
import json
import os
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from hypothesis import given, settings, strategies as st
from starlette.testclient import TestClient

from trackmark import cli as tm
from trackmark.core import mapgen
from trackmark.core.mergedriver import merge_plan_text, merge_tickets_text
from trackmark.server import server
from trackmark.server.guard import LocalGuard, new_tokens


def run(cwd, *a, env=None):
    return subprocess.run(
        [sys.executable, "-m", "trackmark", *a],
        cwd=cwd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        env={**os.environ, "TM_TRUST": "1", "TM_HEADLESS": "1", **(env or {})},
    )


def test_bun_preact_bundles_have_no_inline_scripts_and_strict_csp(tmp_path):
    web = Path(__file__).resolve().parents[1] / "src" / "trackmark" / "web"
    assert (web / "assets" / "dashboard.js").exists()
    assert (web / "assets" / "onboard.js").exists()
    for html_name in ("dashboard.html", "onboard.html"):
        html = (web / html_name).read_text("utf-8")
        # Every <script> tag must have a src= attribute (zero inline scripts)
        for m in re.finditer(r"<script([^>]*)>(.*?)</script>", html, re.S):
            assert "src=" in m.group(1) and not m.group(2).strip(), f"Inline script found in {html_name}"

    tm.install_project(tmp_path)
    server.setup(tmp_path, {**tm.DEF, "name": "csp"}, 0.7)
    toks = new_tokens(terminal=False)
    app = LocalGuard(server.app, port=8765, tokens=toks, terminal_prefix="/ws/term")
    c = TestClient(app, base_url="http://127.0.0.1:8765", headers={"Host": "127.0.0.1:8765"})
    r = c.get("/healthz")
    csp = r.headers.get("content-security-policy", "")
    assert "script-src 'self'" in csp and "'unsafe-eval'" not in csp
    assert c.get("/assets/dashboard.js", headers={"Authorization": f"Bearer {toks['view']}"}).status_code == 200


def test_merge_driver_merges_plan_and_tickets_by_id(tmp_path):
    r = run(tmp_path, "init", ".")
    assert r.returncode == 0
    plan_p = tmp_path / ".tm" / "PLAN.md"
    base = plan_p.read_text("utf-8")

    # Branch A finishes P0.01 and adds P0.05; Branch B finishes P0.02 and adds P0.06
    ours = base.replace("- [ ] **P0.01**", "- [x] **P0.01**") + "\n"
    ours = ours.replace("<!-- LOG:BEGIN -->", "- [ ] **P0.05** task A\n\n<!-- LOG:BEGIN -->")
    theirs = base.replace("- [ ] **P0.02**", "- [x] **P0.02**") + "\n"
    theirs = theirs.replace("<!-- LOG:BEGIN -->", "- [ ] **P0.06** task B\n\n<!-- LOG:BEGIN -->")

    merged = merge_plan_text(base, ours, theirs)
    assert "- [x] **P0.01**" in merged and "- [x] **P0.02**" in merged
    assert "**P0.05** task A" in merged and "**P0.06** task B" in merged

    # Ticket merge
    t_base = (tmp_path / ".tm" / "TICKETS.md").read_text("utf-8")
    t_a = t_base.replace("<!-- TICKETS:END -->", "| T-0001 | P1 | open | Bug A | 24h | 2026-12-13 10:00 | 2026-12-14 10:00 |  | a |  |  |\n<!-- TICKETS:END -->")
    t_b = t_base.replace("<!-- TICKETS:END -->", "| T-0002 | P2 | resolved | Bug B | 72h | 2026-12-13 10:00 | 2026-12-16 10:00 | 2026-12-13 12:00 | b |  | ok |\n<!-- TICKETS:END -->")
    t_merged = merge_tickets_text(t_base, t_a, t_b)
    assert "T-0001" in t_merged and "T-0002" in t_merged


def test_archive_log_rotation_budget_calibration_and_schemas(tmp_path):
    assert run(tmp_path, "init", ".").returncode == 0
    # Calibration starts as insufficient data (<3 finished)
    st0 = tm.state(tmp_path, {**tm.DEF, "name": "cal"})
    assert "insufficient data" in st0["forecast"]["calibration"]

    # Complete all P0 tasks
    for tid in ("P0.01", "P0.02", "P0.03", "P0.04"):
        assert run(tmp_path, "set", tid, "x", "--agent", "a", "--note", f"done {tid}").returncode == 0

    # Add P1 so plan stays non-empty, then archive P0
    assert run(tmp_path, "phase", "P1", "Next", "--exit", "green").returncode == 0
    assert run(tmp_path, "add", "P1", "Build feature").returncode == 0
    arch = run(tmp_path, "archive", "--phase", "P0")
    assert arch.returncode == 0 and "archived 1 phase" in arch.stdout
    assert (tmp_path / ".tm" / "archive" / "PLAN.archive.md").exists()
    assert "### P0 " not in (tmp_path / ".tm" / "PLAN.md").read_text("utf-8")

    # Log rotation with --keep 2
    rot = run(tmp_path, "log-rotate", "--keep", "2")
    assert rot.returncode == 0 and "rotated" in rot.stdout

    # Context --budget
    ctx = run(tmp_path, "context", "--budget")
    assert ctx.returncode == 0 and "budget: ~" in ctx.stdout and "tokens" in ctx.stdout

    # Schemas & pre-push hook
    s_sch = json.loads(run(tmp_path, "export", "--schema", "state").stdout)
    m_sch = json.loads(run(tmp_path, "export", "--schema", "mcp").stdout)
    assert s_sch["title"] == "TrackMarkState" and m_sch["title"] == "TrackMarkMCPTools"

    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    assert tm.hook_install(tmp_path) is True
    assert (tmp_path / ".git" / "hooks" / "pre-push").exists()
    assert tm.hook_install(tmp_path, remove=True) is True
    assert not (tmp_path / ".git" / "hooks" / "pre-push").exists()


def test_map_confidence_and_cache(tmp_path):
    assert run(tmp_path, "init", ".").returncode == 0
    (tmp_path / "app.py").write_text("import os\n", "utf-8")
    (tmp_path / "main.go").write_text("package main\n", "utf-8")
    m = mapgen.build(tmp_path)
    by_id = {n["id"]: n for n in m["nodes"]}
    assert by_id["app.py"]["confidence"] == "exact AST"
    assert by_id["main.go"]["confidence"] == "heuristic"
    assert (tmp_path / ".tm" / "map.cache.json").exists()


@given(st.text(alphabet=st.characters(blacklist_categories=("Cs", "Cc")), min_size=1, max_size=60))
@settings(max_examples=40)
def test_fuzz_plan_grammar_never_crashes(txt):
    sample = f"### P1 · Title\n> **Exit:** done\n- [ ] **P1.01** {txt}\n<!-- LOG:BEGIN -->\n<!-- LOG:END -->\n"
    ph, log = tm.parse(sample)
    assert isinstance(ph, list) and isinstance(log, list)
    assert len(ph) == 1


def test_stale_lock_and_concurrent_writers_stress(tmp_path):
    assert run(tmp_path, "init", ".").returncode == 0
    lock_f = tmp_path / ".tm" / "lock"
    lock_f.write_text("999999", "utf-8")
    old = time.time() - 60
    os.utime(lock_f, (old, old))  # simulate crashed holder >30s ago
    with tm.lock(tmp_path):
        assert lock_f.exists()
    assert not lock_f.exists()

    def worker(i: int):
        return run(tmp_path, "add", "P0", f"concurrent task {i}")

    with ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(worker, range(8)))
    assert all(r.returncode == 0 for r in results)


def test_onboarding_cli_routing_global_and_project_scoped(tmp_path, monkeypatch):
    calls = []
    from trackmark.server import onboard
    monkeypatch.setattr(onboard, "serve", lambda port, open_=True, initial_path="": calls.append((port, open_, initial_path)))
    monkeypatch.chdir(tmp_path)

    # Global onboard
    tm.main(["-o"])
    assert calls[-1] == (8760, True, "")

    # Project-scoped onboard variants
    for argv in (["-o", "."], ["init", "o"], ["init", "-o"], ["init", "--ui"]):
        tm.main(argv)
        assert calls[-1][0] == 8760 and calls[-1][1] is True and Path(calls[-1][2]).resolve() == tmp_path.resolve()

    # Interactive tty `tm init` also opens project-scoped onboard
    monkeypatch.setattr(sys.stdin, "isatty", lambda: True)
    monkeypatch.delenv("TM_HEADLESS", raising=False)
    tm.main(["init"])
    assert Path(calls[-1][2]).resolve() == tmp_path.resolve()

    # Headless `tm init --headless` scaffolds without opening UI
    prev_len = len(calls)
    tm.main(["init", "--headless"])
    assert len(calls) == prev_len and (tmp_path / ".tm" / "PLAN.md").exists()


def test_open_command_starts_dashboard_and_opens_browser(monkeypatch):
    from trackmark.core import cli as cli_core
    root = Path.cwd().resolve()
    seen = []
    monkeypatch.setattr(cli_core, "root_cfg", lambda: (root, {**cli_core.DEF, "name": "test"}))
    monkeypatch.setattr(cli_core, "serve", lambda r, c, a, hub_view=False: seen.append((r, a.open)))
    cli_core.main(["open"])
    assert seen == [(root, True)]


def test_trailofbits_enrichment_deadline_est_and_triage_tickets(tmp_path):
    from trackmark.core import detect
    (tmp_path / "a.py").write_text("import b\n", "utf-8")
    (tmp_path / "b.py").write_text("x = 1\n", "utf-8")
    d = detect.detect(tmp_path)
    assert "deadline_est" in d and re.match(r"\d{4}-\d{2}-\d{2}", d["deadline_est"]["target_date"])

    # Install with user-specified target_date
    tm.install_project(tmp_path, target_date="2027-01-15")
    assert "2027-01-15" in (tmp_path / ".tm" / "PLAN.md").read_text("utf-8")

    # Trail of Bits optional enrichment
    (tmp_path / ".tm" / "trailofbits.json").write_text(json.dumps({"edges": [["b.py", "a.py"]]}), "utf-8")
    m = mapgen.build(tmp_path)
    assert m["meta"]["trailofbits"] is True
    assert any(e[0] == "b.py" and e[1] == "a.py" and e[2] == "trailofbits" for e in m["edges"])

    # Triage ticket with security category
    r = run(tmp_path, "ticket", "add", "Fix SSRF in fetcher", "--priority", "P0", "--category", "security")
    assert r.returncode == 0
    tks = tm.get_tickets(tmp_path)
    assert tks[0]["category"] == "security" and tks[0]["priority"] == "P0"


def test_server_common_cache_headers_and_bounded_sse_queue(tmp_path):
    import asyncio
    from trackmark.server.common import bounded_enqueue

    q = asyncio.Queue(maxsize=2)
    bounded_enqueue(q, "m1")
    bounded_enqueue(q, "m2")
    bounded_enqueue(q, "m3")
    assert q.get_nowait() == "m2" and q.get_nowait() == "m3"

    tm.install_project(tmp_path)
    server.setup(tmp_path, {**tm.DEF, "name": "cache"}, 0.7)
    toks = new_tokens(terminal=False)
    app = LocalGuard(server.app, port=8765, tokens=toks, terminal_prefix="/ws/term")
    c = TestClient(app, base_url="http://127.0.0.1:8765", headers={"Host": "127.0.0.1:8765", "Authorization": f"Bearer {toks['view']}"})
    r_asset = c.get("/assets/dashboard.js")
    r_vendor = c.get("/vendor/xterm.css")
    assert r_asset.status_code == 200 and r_asset.headers.get("cache-control") == "no-cache"
    assert r_vendor.status_code == 200 and "max-age=86400" in r_vendor.headers.get("cache-control", "")


def test_ticket_records_capture_context_timeline_and_resolution(tmp_path):
    r = run(tmp_path, "init", ".", "--headless"); assert r.returncode == 0, r.stderr
    r = run(tmp_path, "ticket", "add", "Login fails on staging", "--priority", "P1", "--scope", "auth/session",
            "--rationale", "Blocks the release candidate", "--reporter", "qa@example.com",
            "--description", "HTTP 500 after submitting credentials", "--repro", "POST /login then GET /home",
            "--environment", "staging", "--app-version", "1.4.2", "--field", "browser=chrome", "--field", "tenant=acme")
    assert r.returncode == 0 and "T-0001 added" in r.stdout, r.stderr
    tf = tmp_path / ".tm" / "TICKETS.md"
    assert "TICKET_META:BEGIN" in tf.read_text()
    t = tm.get_tickets(tmp_path)[0]
    assert t["title"] == "Login fails on staging" and t["scope"]["impact"] == "auth/session"
    assert t["scope"]["environment"] == "staging" and t["scope"]["version"] == "1.4.2"
    assert t["rationale"].startswith("Blocks") and t["description"].startswith("HTTP 500")
    assert t["repro"].startswith("POST /login") and t["reporter"] == "qa@example.com"
    assert t["extra"]["browser"] == "chrome" and t["extra"]["tenant"] == "acme"
    assert [e["event"] for e in t["timeline"]] == ["opened"]

    assert run(tmp_path, "ticket", "comment", "T-0001", "Reproduced in staging", "--agent", "reviewer").returncode == 0
    u = run(tmp_path, "ticket", "update", "T-0001", "--scope", "auth + cookies", "--field", "severity=high", "--rationale", "Blocks release and signups", "--task", "P0.02")
    assert u.returncode == 0, u.stderr
    assert run(tmp_path, "ticket", "set", "T-0001", "wip", "--agent", "dev").returncode == 0
    t = tm.get_tickets(tmp_path)[0]
    assert t["comments"][0]["by"] == "reviewer" and t["comments"][0]["text"] == "Reproduced in staging"
    assert t["scope"]["impact"] == "auth + cookies" and t["extra"]["severity"] == "high"
    assert t["rationale"] == "Blocks release and signups" and t["task"] == "P0.02"
    assert [e["event"] for e in t["timeline"]] == ["opened", "comment", "updated", "status"]
    assert t["timeline"][-1]["detail"] == "open -> wip"

    res = run(tmp_path, "ticket", "resolve", "T-0001", "--note", "Fixed cookie path in auth.py", "--root-cause", "Wrong cookie path",
              "--fix", "Normalize the cookie path", "--verification", "pytest -q -> 5 passed", "--risk", "None", "--agent", "dev")
    assert res.returncode == 0 and "resolved [" in res.stdout, res.stderr
    t = tm.get_tickets(tmp_path)[0]
    assert t["status"] == "resolved" and t["resolution"]["root_cause"] == "Wrong cookie path"
    assert t["resolution"]["fix"] == "Normalize the cookie path" and "pytest -q -> 5 passed" in t["resolution"]["verification"]
    assert "Root cause: Wrong cookie path" in t["resolution"]["report"] and "Verification: pytest -q -> 5 passed" in t["resolution"]["report"]
    # Re-parsing the stored markdown preserves every rich field.
    assert tm.parse_tickets(tf.read_text()) == tm.get_tickets(tmp_path)
    shown = run(tmp_path, "ticket", "show", "T-0001"); assert shown.returncode == 0 and '"root_cause": "Wrong cookie path"' in shown.stdout

    # Old table-only ticket files remain readable.
    legacy = "# Tickets\n\n<!-- TICKETS:BEGIN -->\n| ID | Priority | Status | Title | SLA | Created | Target | Resolved | By | Task | Evidence |\n|---|---|---|---|---|---|---|---|---|---|---|\n| T-0042 | P2 | open | Legacy row | 72h | 2026-12-01 10:00 | 2026-12-04 10:00 |  | bot |  |  |\n<!-- TICKETS:END -->\n"
    old = tm.parse_tickets(legacy); assert old[0]["id"] == "T-0042" and old[0]["scope"] == {"components": [], "files": [], "environment": "", "version": "", "impact": ""} and old[0]["resolution"] is None


def test_ticket_triage_alerts_and_state(tmp_path):
    r = run(tmp_path, "init", ".", "--headless"); assert r.returncode == 0, r.stderr
    assert run(tmp_path, "ticket", "add", "Sparse ticket", "--priority", "P2").returncode == 0
    r = run(tmp_path, "ticket", "add", "Scoped ticket", "--priority", "P1", "--description", "Fails on save", "--scope", "editor",
            "--rationale", "Blocks publishing", "--repro", "Open editor and save", "--task", "P0.01"); assert r.returncode == 0, r.stderr
    assert run(tmp_path, "ticket", "update", "T-0002", "--field", "awaiting=user").returncode == 0
    tr = tm.ticket_alerts(tmp_path)
    assert tr["total"] == 2 and tr["unresolved"] == 2 and tr["needs_context"] == 1 and tr["awaiting_user"] == 1
    kinds = {a["ticket"]: a["kind"] for a in tr["alerts"]}
    assert kinds["T-0001"] == "needs_context" and kinds["T-0002"] == "awaiting_user"
    out = run(tmp_path, "ticket", "triage").stdout
    assert "2 unresolved" in out and "T-0001" in out and "T-0002" in out
    st = tm.state(tmp_path, {**tm.DEF, "name": "t"})
    assert len(st["tickets"]) == 2 and st["ticketAlerts"]["awaiting_user"] == 1
    # Pure alert ranking: breached outranks at-risk and missing info.
    rows = [
        {"id": "T-0001", "title": "Down", "priority": "P0", "status": "open", "sla_status": "breached", "rem": "2.0h overdue", "scope": {"impact": "api"}, "description": "d", "rationale": "r", "repro": "x", "timeline": [], "comments": [], "extra": {}},
        {"id": "T-0002", "title": "Slow", "priority": "P1", "status": "wip", "sla_status": "at-risk", "rem": "0.5h left", "scope": {}, "description": "", "rationale": "", "repro": "", "timeline": [], "comments": [], "extra": {}},
    ]
    tri = tm.ticket_triage(rows)
    assert [a["kind"] for a in tri["alerts"][:2]] == ["breached", "at-risk"] and tri["breached"] == 1 and tri["at_risk"] == 1
    assert tri["groups"]["breached"] == ["T-0001"] and "T-0002" in tri["groups"]["needs_context"]


def test_onboarding_scoped_tasks_and_modular_commit_rules(tmp_path):
    from starlette.applications import Starlette
    from starlette.middleware import Middleware
    from starlette.middleware.trustedhost import TrustedHostMiddleware
    from starlette.routing import Route
    from trackmark.server import onboard
    from trackmark.core import commitrules
    app = Starlette(routes=[Route(f"/api/{k}", onboard.route(f), methods=["POST"]) for k, f in onboard.API.items()],
                    middleware=[Middleware(TrustedHostMiddleware, allowed_hosts=["testserver"])])
    c = TestClient(app); h = {"x-tm-token": onboard.TOKEN}
    opts = c.post("/api/options", json={}, headers=h).json()
    assert len(opts["scopes"]) >= 5 and any(s["id"] == "security" for s in opts["scopes"])
    assert len(opts["rule_modules"]) >= 5 and any(m["id"] == "past_tense" for m in opts["rule_modules"])

    p = tmp_path / "proj"; (p / "docs").mkdir(parents=True)
    (p / "docs" / "roadmap.md").write_text("# R\n\n## One\n- [ ] Ship widget\n")
    it = c.post("/api/interpret", json={"path": str(p), "docs": ["docs/roadmap.md"], "precision": "standard", "scopes": ["security", "testing"]}, headers=h).json()
    titles = [ph["title"] for ph in it["phases"]]
    assert "Security review" in titles and "Testing baseline" in titles and "One" in titles and it["scopes"] == ["security", "testing"]
    assert any(t["text"].startswith("Validate input") for ph in it["phases"] for t in ph["tasks"])

    r = c.post("/api/install", json={"path": str(p), "name": "P", "goal": "ship it", "docs": ["docs/roadmap.md"], "precision": "standard", "seed": True, "mode": "existing",
                                     "scopes": ["security", "bogus"], "commit_rules": {"enabled": True, "modules": ["past_tense", "surface", "nope"]}}, headers=h).json()
    assert r["ok"], r
    cfg = json.loads((p / ".tm" / "config.json").read_text("utf-8"))
    assert cfg["scopes"] == ["security"] and cfg["commit_rules"] == {"enabled": True, "modules": ["past_tense", "surface"]}
    md = (p / cfg["plan"]).read_text("utf-8")
    assert "### P1 · Security review" in md or "Security review" in md
    agents = (p / "AGENTS.md").read_text("utf-8")
    assert "Selected work scopes: **security**" in agents and "Commit-message rules enabled: past_tense, surface" in agents

    # Modular rule groups: turning a group off removes only that group's checks.
    E, W = commitrules.problems("Updated export", {"modules": ["past_tense"]})
    assert not E and not W
    E2, _ = commitrules.problems("Updated export", {"modules": ["past_tense", "specific"]})
    assert any("too short" in x for x in E2)
    assert commitrules.problems("anything goes", {"enabled": False}) == ([], [])
    assert commitrules.problems("Fixed the export path", {"modules": ["specific", "length", "surface"]})[0] == []

    # CLI init accepts the same scopes and commit rule choices.
    app2 = tmp_path / "cli-app"
    r1 = run(tmp_path, "init", "cli-app", "--headless", "--scopes", "docs,release", "--commit-modules", "past_tense,length")
    assert r1.returncode == 0, r1.stderr
    cfg2 = json.loads((app2 / ".tm" / "config.json").read_text("utf-8"))
    assert cfg2["scopes"] == ["docs", "release"] and cfg2["commit_rules"] == {"enabled": True, "modules": ["past_tense", "length"]}
    r2 = run(tmp_path, "init", "off-app", "--headless", "--no-commit-rules")
    assert r2.returncode == 0, r2.stderr
    assert json.loads((tmp_path / "off-app" / ".tm" / "config.json").read_text("utf-8"))["commit_rules"] == {"enabled": False}


def test_agent_catalog_identities_departments_and_no_gender_metadata(tmp_path):
    from starlette.testclient import TestClient
    from trackmark.core import agents as agmod
    from trackmark.server import server

    d = agmod.default_catalog()
    assert len(d["departments"]) >= 5 and len(d["agents"]) >= 5
    assert "gender" not in agmod.catalog_metadata()["agent_fields"]
    assert all(set(a) <= set(agmod.AGENT_FIELDS) for a in d["agents"])

    cat = agmod.normalize_catalog({
        "departments": [{"name": "Platform"}, {"id": "platform", "name": "Dup"}, {"name": ""}],
        "agents": [
            {"name": "Nova Reed", "role": "Builder", "department": "platform", "status": "active", "gender": "female", "pronouns": "she/her", "inferred_gender": "x"},
            {"name": "Nova Reed", "department": "missing-dept", "status": "weird", "gender": "male"},
            {"role": "No name"},
        ],
    })
    assert [x["id"] for x in cat["departments"]][0] == "platform"
    assert cat["agents"][0]["id"] == "nova-reed" and cat["agents"][0]["department"] == "platform"
    assert all("gender" not in a and "pronouns" not in a and "inferred_gender" not in a for a in cat["agents"])
    assert cat["agents"][1]["department"] == "unassigned" and cat["agents"][1]["status"] == "active"
    assert any(x["id"] == "unassigned" for x in cat["departments"])
    assert len({a["id"] for a in cat["agents"]}) == len(cat["agents"])
    assert agmod.agent_catalog({}) == agmod.default_catalog()

    (tmp_path / ".git").mkdir()
    (tmp_path / ".tm").mkdir()
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "PLAN.md").write_text(
        "# P\n\n<!-- PROGRESS:BEGIN -->\n<!-- PROGRESS:END -->\n\n<!-- LOG:BEGIN -->\n<!-- LOG:END -->\n\n## T\n\n### P1 · Flow\n> **Exit:** works · **Est:** 1d\n- [ ] **P1.01** Build thing\n",
        "utf-8",
    )
    cfg = {**server.tm.DEF, "name": "demo", "plan": "docs/PLAN.md"}
    server.setup(tmp_path, cfg, 0.7)
    c = TestClient(server.app, base_url="http://localhost")
    h = {"x-tm-token": server.TOKEN}
    assert c.public.get("/api/agents").json()["agents"] if hasattr(c, "public") else c.get("/api/agents").json()["agents"]
    assert c.put("/api/agents", json={"catalog": {"agents": []}}).status_code == 403
    saved = c.put("/api/agents", json={"catalog": {
        "departments": [{"name": "Platform", "description": "Shared runtime"}],
        "agents": [{"name": "Nova Reed", "role": "Builder", "department": "platform", "gender": "female"},
                   {"id": "ada-quill", "name": "Ada Quill", "department": "engineering"}],
    }}, headers={**h, "x-tm-project": "demo"})
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["catalog"]["agents"][0]["id"] == "nova-reed" and "gender" not in body["catalog"]["agents"][0]
    assert any(x["id"] == "unassigned" for x in body["catalog"]["departments"])
    disk = json.loads((tmp_path / ".tm" / "config.json").read_text("utf-8"))
    assert disk["agent_catalog"]["agents"][0]["name"] == "Nova Reed"
    st = c.get("/api/state", headers={**h, "x-tm-project": "demo"}).json()
    assert st["agentCatalog"]["agents"][0]["id"] == "nova-reed" and "usage" in st["agentCatalog"]["agents"][0]
    # Config PUT also normalizes catalog data (never stores gender metadata).
    r = c.put("/api/config", json={"agent_catalog": {"agents": [{"name": "Kai Stone", "gender": "nonbinary", "department": "engineering"}]}}, headers={**h, "x-tm-project": "demo"})
    assert r.status_code == 200 and "gender" not in json.dumps(disk) and "gender" not in json.dumps(c.get("/api/state", headers={**h, "x-tm-project": "demo"}).json()["agentCatalog"])


def test_ci_workflow_history_and_failure_analysis(tmp_path, monkeypatch):
    from trackmark.core import ciinfo, gitinfo
    root = tmp_path / "repo"
    wf = root / ".github" / "workflows"
    wf.mkdir(parents=True)
    (wf / "ci.yml").write_text(
        "name: CI\non:\n  push:\n    branches: [main]\n  pull_request:\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - name: Tests\n        run: pytest -q\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - run: python -m build\n",
        "utf-8",
    )
    (root / ".gitlab-ci.yml").write_text("stages: [test]\ntest:\n  script:\n    - pytest -q\n  rules:\n    - when: manual\n", "utf-8")
    wfs = ciinfo.detect_workflows(root)
    ghci = next(w for w in wfs if w["file"].endswith("ci.yml"))
    assert ghci["name"] == "CI" and ghci["triggers"] == ["push", "pull_request"]
    assert ghci["jobs"] == ["test", "build"] and "pytest -q" in ghci["commands"] and "actions/checkout@v4" in ghci["actions"]
    gl = next(w for w in wfs if w["file"] == ".gitlab-ci.yml")
    assert "test" in gl["jobs"] and "pytest -q" in gl["commands"]

    runs = [
        {"workflowName": "CI", "conclusion": "FAILURE", "status": "COMPLETED", "createdAt": "2026-12-19T10:00:00Z", "updatedAt": "2026-12-19T10:03:00Z", "headBranch": "main", "event": "push", "databaseId": 5, "url": "https://x/5"},
        {"workflowName": "CI", "displayTitle": "fix tests", "conclusion": "FAILURE", "status": "COMPLETED", "createdAt": "2026-12-19T09:00:00Z", "updatedAt": "2026-12-19T09:02:00Z", "headBranch": "feature/a", "event": "pull_request", "databaseId": 4},
        {"workflowName": "CI", "conclusion": "SUCCESS", "status": "COMPLETED", "createdAt": "2026-12-18T10:00:00Z", "updatedAt": "2026-12-18T10:01:00Z", "headBranch": "main", "event": "push", "databaseId": 3},
        {"workflowName": "Deploy", "conclusion": "SUCCESS", "status": "COMPLETED", "createdAt": "2026-12-19T11:00:00Z", "updatedAt": "2026-12-19T11:04:00Z", "headBranch": "main", "event": "workflow_dispatch", "databaseId": 2},
        {"workflowName": "Deploy", "conclusion": None, "status": "IN_PROGRESS", "createdAt": "2026-12-19T12:00:00Z", "headBranch": "main", "event": "workflow_dispatch", "databaseId": 1},
    ]
    rep = ciinfo.analyze_runs(runs, workflows=wfs, checks=[{"pr": 7, "check": "unit-tests", "conclusion": "failure", "url": "https://x/check"}])
    s = rep["summary"]
    assert s["total"] == 5 and s["passed"] == 2 and s["failed"] == 2 and s["pending"] == 1 and s["success_rate"] == 50 and s["failing_workflows"] == 1
    assert s["latest_failure"]["workflow"] == "CI" and s["latest_failure"]["id"] == "5"
    ci = next(w for w in rep["workflows"] if w["name"] == "CI")
    assert ci["failure_streak"] == 2 and ci["flaky"] is True and ci["failure_rate"] == 67 and ci["avg_duration_s"] == 120
    dep = next(w for w in rep["workflows"] if w["name"] == "Deploy")
    assert dep["pending"] == 1 and dep["last_conclusion"] == "pending" and dep["flaky"] is False
    an = rep["analysis"]
    assert any("2-run failure streak" in h for h in an["hints"]) and any("Flaky workflow CI" in h for h in an["hints"])
    assert any("unit-tests" in h and "#7" in h for h in an["hints"])
    assert an["repeated_failures"] == [{"name": "CI", "streak": 2}] and an["failing_checks"][0]["check"] == "unit-tests"
    assert an["by_branch"][0]["branch"] == "main" and an["by_branch"][0]["failed"] == 1
    assert "CI" not in an["unrun_workflows"]
    glrun = ciinfo.normalize_run({"id": 9, "ref": "main", "status": "success", "source": "push", "created_at": "2026-12-19T10:00:00Z"})
    assert glrun["branch"] == "main" and glrun["conclusion"] == "success" and glrun["event"] == "push"

    empty = ciinfo.ci_report(root)
    assert empty["ok"] and empty["summary"]["total"] == 0 and "CI" in empty["analysis"]["unrun_workflows"] and len(empty["configured"]) == 2

    # Offline: forge still exposes local workflow discovery when gh is absent.
    monkeypatch.setattr(gitinfo.shutil, "which", lambda x: None)
    off = gitinfo.forge(root)
    assert off["ok"] is False and "gh" in off["why"] and off["ci"]["configured"]

    # With gh present, history and failing PR checks flow into the analysis.
    class R:
        def __init__(self, stdout): self.returncode, self.stdout = 0, stdout
    def fake_run(cmd, **kw):
        if cmd[:2] == ["gh", "pr"]:
            return R(json.dumps([{"number": 7, "title": "Fix parser", "headRefName": "feature/a", "isDraft": False, "url": "https://x/pr/7",
                                  "statusCheckRollup": [{"name": "unit-tests", "conclusion": "FAILURE", "status": "COMPLETED", "detailsUrl": "https://x/check"}]}]))
        if cmd[:2] == ["gh", "run"]:
            return R(json.dumps(runs))
        return R("[]")
    monkeypatch.setattr(gitinfo.shutil, "which", lambda x: "/usr/bin/gh")
    monkeypatch.setattr(gitinfo.subprocess, "run", fake_run)
    on = gitinfo.forge(root)
    assert on["ok"] and on["prs"][0]["ci"] == "failing"
    assert on["ci"]["summary"]["failed"] == 2 and on["ci"]["analysis"]["failing_checks"][0]["check"] == "unit-tests"


def test_resources_endpoint_and_footer_dock_assets(tmp_path):
    from starlette.testclient import TestClient
    from trackmark.server import server, resources
    info = resources.resources(tmp_path, 4000)
    assert info["ok"] and info["threads"] >= 1 and info["uptime_s"] >= 0 and info["state_tokens"] == 1000 and info["state_bytes"] == 4000
    assert "pid" in info and "cpu_pct" in info and "memory_mb" in info and "python" in info
    assert info["disk_free_gb"] >= 0
    assert resources.resources(None)["ok"]

    (tmp_path / ".git").mkdir()
    (tmp_path / ".tm").mkdir()
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "PLAN.md").write_text(
        "# P\n\n<!-- PROGRESS:BEGIN -->\n<!-- PROGRESS:END -->\n\n<!-- LOG:BEGIN -->\n<!-- LOG:END -->\n\n## T\n\n### P1 · Flow\n> **Exit:** works · **Est:** 1d\n- [ ] **P1.01** Build thing\n",
        "utf-8",
    )
    cfg = {**server.tm.DEF, "name": "dockdemo", "plan": "docs/PLAN.md"}
    server.setup(tmp_path, cfg, 0.7)
    c = TestClient(server.app, base_url="http://localhost")
    j = c.get("/api/resources", headers={"x-tm-project": "dockdemo"}).json()
    assert j["ok"] and j["state_tokens"] > 0 and j["state_bytes"] > 0 and j["threads"] >= 1
    js = (Path(__file__).resolve().parent.parent / "src/trackmark/web/assets/dashboard.js").read_text("utf-8", errors="replace")
    css = (Path(__file__).resolve().parent.parent / "src/trackmark/web/assets/dashboard.css").read_text("utf-8", errors="replace")
    assert 'id="dock-clock"' in js and 'id="dock-date"' in js and 'id="dock-tok"' in js and 'id="dock-res"' in js and '/api/resources' in js
    assert ".dock{" in css and "dock-b" in css


def test_bottom_panel_and_files_toggle_assets():
    root = Path(__file__).resolve().parent.parent
    html = (root / "src/trackmark/web/dashboard.html").read_text("utf-8", errors="replace")
    js = (root / "src/trackmark/web/assets/dashboard.js").read_text("utf-8", errors="replace")
    css = (root / "src/trackmark/web/assets/dashboard.css").read_text("utf-8", errors="replace")
    assert 'id="bpanel"' in html and 'id="bp-logs"' in html and 'id="bp-files"' in html and 'id="term"' in html
    assert "#bpanel{" in css and ".bp-pane.on{" in css and ".dock-panels{" in css
    assert 'data-act="dock-calendar"' in js and 'files-view' in js and '"treemap","Treemap"' in js and '"tree","File tree"' in js


def test_dev_headless_runner_assets():
    root = Path(__file__).resolve().parent.parent
    js = (root / "src/trackmark/web/assets/dashboard.js").read_text("utf-8", errors="replace")
    assert "Headless Command Runner" in js and 'data-act="dev-run"' in js and 'data-act="dev-sel"' in js


def test_codebase_analysis_and_snapshots(tmp_path):
    from trackmark.core import mapgen
    (tmp_path / ".tm").mkdir()
    (tmp_path / "app.py").write_text(
        "import subprocess, re\n"
        "def main():\n"
        "    if re.match(r'^\\w+$', 'ok'):\n"
        "        subprocess.run(['echo', 'hi'])\n"
        "    try:\n"
        "        pass\n"
        "    except:\n"
        "        pass\n",
        "utf-8",
    )
    (tmp_path / ".tm" / "trailofbits.json").write_text(
        json.dumps({"edges": [["app.py", "app.py"]], "findings": [{"severity": "high", "title": "Sample TOB finding", "file": "app.py", "line": 4}]}),
        "utf-8",
    )
    g = mapgen.build(tmp_path)
    an = g["analysis"]
    assert g["meta"]["trailofbits"] is True and an["engine"] == "native + trailmark"
    assert an["summary"]["entrypoints"] >= 1 and an["summary"]["sinks"] >= 1 and an["summary"]["constraints"] >= 1
    assert an["summary"]["broad_exceptions"] >= 1 and an["summary"]["findings_high"] >= 1
    assert len(an["snapshots"]) == 1 and an["diff"] is None

    (tmp_path / "extra.py").write_text("x = 1\n", "utf-8")
    g2 = mapgen.build(tmp_path)
    assert g2["analysis"]["diff"] is not None and g2["analysis"]["diff"]["files_delta"] == 1
    js = (Path(__file__).resolve().parent.parent / "src/trackmark/web/assets/dashboard.js").read_text("utf-8", errors="replace")
    assert "Attack Surface" in js and "Snapshots & Diff" in js and "codebase" in js


def test_settings_config_consolidation(tmp_path):
    from starlette.testclient import TestClient
    from trackmark.server import server
    (tmp_path / ".git").mkdir()
    (tmp_path / ".tm").mkdir()
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "PLAN.md").write_text(
        "# P\n\n<!-- PROGRESS:BEGIN -->\n<!-- PROGRESS:END -->\n\n<!-- LOG:BEGIN -->\n<!-- LOG:END -->\n\n## T\n\n### P1 · Flow\n> **Exit:** works · **Est:** 1d\n- [ ] **P1.01** Build thing\n",
        "utf-8",
    )
    cfg = {**server.tm.DEF, "name": "cfgdemo", "plan": "docs/PLAN.md"}
    server.setup(tmp_path, cfg, 0.7)
    c = TestClient(server.app, base_url="http://localhost")
    r = c.put("/api/config",
              headers={"x-tm-token": server.TOKEN, "x-tm-project": "cfgdemo"},
              json={"commit_rules": {"enabled": True, "max_subject": 68, "modules": ["past_tense", "length"], "banned": ["secret"]},
                    "scopes": "backend, security",
                    "precision": "detailed",
                    "progress": "strict",
                    "work_hours": 8,
                    "agent_voice": {"tone": "analytical", "voice": "detailed", "personality": "rigorous"}})
    assert r.status_code == 200
    j = r.json()
    assert j["commit_rules"]["max_subject"] == 68 and j["commit_rules"]["modules"] == ["past_tense", "length"]
    assert j["scopes"] == ["backend", "security"] and j["precision"] == "detailed" and j["work_hours"] == 8
    assert j["agent_voice"]["tone"] == "analytical"
    js = (Path(__file__).resolve().parent.parent / "src/trackmark/web/assets/dashboard.js").read_text("utf-8", errors="replace")
    assert "Modular Commit Rules" in js and "Agent Tone, Voice" in js and "Direct Startup Launcher" in js


def test_tab_width_stability_and_onboarding_css():
    root = Path(__file__).resolve().parent.parent
    dcss = (root / "src/trackmark/web/assets/dashboard.css").read_text("utf-8", errors="replace")
    ocss = (root / "src/trackmark/web/assets/onboard.css").read_text("utf-8", errors="replace")
    assert "scrollbar-gutter:stable" in dcss and "overflow-y:scroll" in dcss
    assert "scrollbar-gutter:stable" in ocss and "overflow-y:scroll" in ocss
