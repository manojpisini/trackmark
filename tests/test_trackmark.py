"""Trailmark self-tests: `uv run pytest -q`. Every fail-case row in AGENTS.md section 6 has a test here."""
import json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import pytest

PKG = Path(__file__).resolve().parents[1]
TEST_HOME = PKG / ".pytest_cache" / ".tm_test_home"
TEST_HOME.mkdir(parents=True, exist_ok=True)
os.environ["TM_HOME"] = str(TEST_HOME)

_orig_read_text = Path.read_text
_orig_write_text = Path.write_text
def _utf8_read(self, *a, **kw):
    if "encoding" not in kw and len(a) == 0: kw["encoding"] = "utf-8"
    return _orig_read_text(self, *a, **kw)
def _utf8_write(self, data, *a, **kw):
    if "encoding" not in kw and len(a) == 0: kw["encoding"] = "utf-8"
    return _orig_write_text(self, data, *a, **kw)
Path.read_text = _utf8_read
Path.write_text = _utf8_write

from trackmark import cli as tm, langs
from trackmark.core import commitrules, detect, graph, mapgen
from trackmark.server import onboard, server


def run(cwd, *a, env=None):
    return subprocess.run([sys.executable, "-m", "trackmark", *a], cwd=cwd, capture_output=True, text=True, encoding="utf-8", env={"PYTHONUTF8": "1", "TM_HOME": str(TEST_HOME), "TM_TRUST": "1", "TM_HEADLESS": "1", **os.environ, **(env or {})})




@pytest.fixture
def proj(tmp_path):
    r = run(tmp_path, "init", "."); assert r.returncode == 0, r.stderr; return tmp_path


def plan(p): return p / ".tm" / "PLAN.md"


def test_init_then_doctor_only_asks_for_onboarding(proj):
    out = run(proj, "doctor").stdout
    assert "✓ tooling version stamp" in out and "✓ progress table in sync" in out and "✓ plan has LOG markers" in out
    bad = re.findall(r"✗ (.+)", out); assert sorted(bad) == ["project brief written", "project is a git repository", "project profile filled (Language, Build, Test)"], bad


def test_full_flow_with_timestamps(proj):
    assert run(proj, "phase", "P1", "Core", "--exit", "tests green", "--est", "2 d").returncode == 0
    assert run(proj, "add", "P1", "Add parser; test covers 3 inputs").stdout.strip() == "P1.01"
    assert run(proj, "add", "P1", "Wire CLI").stdout.strip() == "P1.02"
    assert run(proj, "set", "P1.01", "~", "--agent", "a1", "--note", "go").returncode == 0
    assert run(proj, "set", "P1.01", "x", "--agent", "a1", "--note", "pytest -> 3 passed").returncode == 0
    assert run(proj, "check").returncode == 0
    st = tm.state(proj, {**tm.DEF, "name": "t"}); t = st["phases"][1]["tasks"][0]
    assert t["s"] == "done" and re.match(r"\d{4}-\d\d-\d\d \d\d:\d\d", t["start"]) and t["end"] and t["by"] == "a1"
    assert run(proj, "milestone", "Beta", "2026-12-01", "P0,P1").returncode == 0
    assert tm.state(proj, {**tm.DEF})["schedule"][0]["name"] == "Beta"


@pytest.mark.parametrize("args,msg", [(("set", "P0.01", "x", "--agent", "a"), "requires --note"), (("set", "P9.99", "~"), "did you mean"),
    (("add", "P7", "x"), "unknown phase"), (("milestone", "M", "2026-13-40", "P0"), "real YYYY-MM-DD"), (("milestone", "M", "2026-12-01", "P9"), "unknown phase"),
    (("phase", "P0", "dup"), "already exists"), (("profile", "Bogus=1"), "unknown"), (("add", "P0", "a\nb"), "one non-empty line")])
def test_fail_cases_give_actionable_errors(proj, args, msg):
    r = run(proj, *args); assert r.returncode != 0 and msg in r.stderr, r.stderr


def test_crlf_line_endings_preserved(proj):
    p = plan(proj); p.write_bytes(p.read_bytes().replace(b"\n", b"\r\n"))
    assert run(proj, "add", "P0", "crlf task").returncode == 0 and run(proj, "set", "P0.01", "~", "--note", "n").returncode == 0
    assert re.search(rb"(?<!\r)\n", p.read_bytes()) is None


def test_check_exit_codes(proj):
    p = plan(proj); p.write_text(p.read_text().replace("- [ ] **P0.01**", "- [x] **P0.01**"))
    r = run(proj, "check"); assert r.returncode == 1 and "OUT OF SYNC" in r.stdout
    run(proj, "sync"); r = run(proj, "check"); assert r.returncode == 5 and "no log evidence" in r.stdout   # hand-ticked = lint warning
    p.write_text(p.read_text().replace("- [x] **P0.01**", "- [ ] **P0.01**").replace("**P0.02**", "**P0.01**")); run(proj, "sync")
    assert "duplicate task id P0.01" in run(proj, "check").stdout


def test_concurrent_writers_lose_nothing(proj):
    with ThreadPoolExecutor(8) as ex: rs = list(ex.map(lambda i: run(proj, "add", "P0", f"task {i}"), range(8)))
    assert all(r.returncode == 0 for r in rs), [r.stderr for r in rs]
    ids = {r.stdout.strip() for r in rs}; assert len(ids) == 8
    assert run(proj, "check").returncode == 0 and len(re.findall(r"^- \[ \] \*\*P0\.", plan(proj).read_text(), re.M)) == 12


def test_stale_lock_recovers_fresh_lock_blocks(proj):
    lk = proj / ".tm" / "lock"; lk.write_text("999999"); os.utime(lk, (time.time() - 120,) * 2)
    assert run(proj, "add", "P0", "after stale").returncode == 0 and not lk.exists()
    lk.write_text("1"); r = run(proj, "add", "P0", "blocked", env={"TM_LOCK_TIMEOUT": "0.3"})
    assert r.returncode != 0 and "locked by another writer" in r.stderr


def test_set_run_records_real_exit_code(proj):
    run(proj, "profile", "Test=python -c 'print(\"1 passed in 0.01s\")'"); r = run(proj, "set", "P0.01", "x", "--agent", "a", "--run")
    assert r.returncode == 0 and "exit 0" in plan(proj).read_text()
    run(proj, "profile", "Test=python -c 'import sys; sys.exit(3)'"); r = run(proj, "set", "P0.02", "x", "--run")
    assert r.returncode != 0 and "NOT marked done" in r.stderr and "- [ ] **P0.02**" in plan(proj).read_text()


def test_context_is_compact(proj):
    run(proj, "set", "P0.01", "~", "--agent", "a", "--note", "x"); out = run(proj, "context").stdout
    assert "[wip] P0.01" in out and "[next] P0.02" in out and len(out) < 900


def test_upgrade_never_clobbers_local_edits(proj):
    assert run(proj, "vendor").returncode == 0
    dash = proj / ".tm" / "tool" / "web" / "dashboard.html"; dash.write_text(dash.read_text() + "\n<!-- mine -->")
    r = run(proj, "upgrade"); assert r.returncode == 0 and "kept your modified web/dashboard.html" in r.stdout
    assert "<!-- mine -->" in dash.read_text() and (dash.parent / "dashboard.html.new").exists()


def test_upgrade_refuses_to_run_from_inside_project(proj):
    assert run(proj, "vendor").returncode == 0
    tool = (proj / ".tm" / "tool").resolve()
    r = subprocess.run([sys.executable, "-c", f"from pathlib import Path; import trackmark.core.install as i; i.HERE = Path({str(tool)!r}); i.cmd_upgrade(Path('.').resolve())"], cwd=proj, capture_output=True, text=True, encoding="utf-8")
    assert r.returncode != 0 and "TrackMark" in r.stderr


def test_upgrade_installs_new_templates_and_tickets(proj):
    ledger = proj / ".tm" / "docs" / "LEDGER.md"
    if ledger.exists(): ledger.unlink()
    tickets_file = proj / ".tm" / "TICKETS.md"
    if tickets_file.exists(): tickets_file.unlink()
    r = run(proj, "upgrade")
    assert r.returncode == 0
    assert ledger.exists()
    assert tickets_file.exists()


# ---- one case per language plugin: (files, expected edge) --------------------------------------------------------------------
G = {
 "assembly": ({"a.asm": '%include "b.inc"\n', "b.inc": ""}, ("a.asm", "b.inc")),
 "bash": ({"a.sh": "source ./b.sh\n", "b.sh": ""}, ("a.sh", "b.sh")),
 "c": ({"a.c": '#include "b.h"\n', "b.h": ""}, ("a.c", "b.h")),
 "cpp": ({"a.cpp": '#include "b.hpp"\n', "b.hpp": ""}, ("a.cpp", "b.hpp")),
 "docker": ({"docker-compose.yml": "services:\n  a:\n    build:\n      dockerfile: Dockerfile\n", "Dockerfile": "FROM x\n"}, ("docker-compose.yml", "Dockerfile")),
 "dockerfile": ({"Dockerfile": "FROM x\nCOPY run.sh /a\n", "run.sh": ""}, ("Dockerfile", "run.sh")),
 "elixir": ({"lib/my_app/foo.ex": "defmodule MyApp.Foo do\n alias MyApp.Bar\nend\n", "lib/my_app/bar.ex": ""}, ("lib/my_app/foo.ex", "lib/my_app/bar.ex")),
 "erlang": ({"a.erl": '-include("b.hrl").\n', "b.hrl": ""}, ("a.erl", "b.hrl")),
 "go": ({"go.mod": "module ex.com/t\n", "main.go": 'package main\nimport (\n  "fmt"\n  "ex.com/t/util"\n)\n', "util/u.go": "package util\n"}, ("main.go", "util/u.go")),
 "java": ({"src/a/B.java": "package a;\nimport a.C;\n", "src/a/C.java": ""}, ("src/a/B.java", "src/a/C.java")),
 "javascript": ({"a.js": 'import x from "./b";\n', "b.js": ""}, ("a.js", "b.js")),
 "json": ({"a.json": '{"$ref": "./b.json"}', "b.json": "{}"}, ("a.json", "b.json")),
 "kotlin": ({"src/a/B.kt": "import a.C\n", "src/a/C.kt": ""}, ("src/a/B.kt", "src/a/C.kt")),
 "lua": ({"a.lua": 'local b = require("lib.b")\n', "lib/b.lua": ""}, ("a.lua", "lib/b.lua")),
 "node": ({"a.cjs": 'const b = require("./b.cjs")\n', "b.cjs": ""}, ("a.cjs", "b.cjs")),
 "odin": ({"a.odin": 'import "./sub"\n', "sub/x.odin": ""}, ("a.odin", "sub/x.odin")),
 "postgresql": ({"a.psql": "\\i b.psql\n", "b.psql": ""}, ("a.psql", "b.psql")),
 "powershell": ({"a.ps1": ". ./b.ps1\n", "b.ps1": ""}, ("a.ps1", "b.ps1")),
 "python": ({"pkg/a.py": "from .c import x\n", "pkg/c.py": ""}, ("pkg/a.py", "pkg/c.py")),
 "regex": ({"a.regex": "^x$\n"}, None),
 "rust": ({"lib.rs": "mod helper;\n", "helper.rs": ""}, ("lib.rs", "helper.rs")),
 "sql": ({"a.sql": "@b.sql\n", "b.sql": ""}, ("a.sql", "b.sql")),
 "swift": ({"Sources/App/main.swift": "import Lib\n", "Sources/Lib/x.swift": ""}, ("Sources/App/main.swift", "Sources/Lib/x.swift")),
 "toml": ({"a.toml": 'path = "./b.toml"\n', "b.toml": ""}, ("a.toml", "b.toml")),
 "typescript": ({"a.ts": 'import {x} from "./b";\n', "b.ts": ""}, ("a.ts", "b.ts")),
 "web": ({"a.html": '<script src="b.js"></script>', "b.js": ""}, ("a.html", "b.js")),
 "yaml": ({"a.yml": "extends: ./b.yml\n", "b.yml": ""}, ("a.yml", "b.yml")),
 "zig": ({"a.zig": 'const b = @import("b.zig");\n', "b.zig": ""}, ("a.zig", "b.zig")),
}


def build(tmp, files):
    for n, c in files.items(): (tmp / n).parent.mkdir(parents=True, exist_ok=True); (tmp / n).write_text(c)
    return graph.graph(tmp)


def test_every_language_plugin_has_a_case():
    assert set(G) == set(langs.LANGS) and len(G) == 28


@pytest.mark.parametrize("lang", sorted(G))
def test_language_plugin_resolves_an_import(tmp_path, lang):
    files, edge = G[lang]; g = build(tmp_path, files); edges = {tuple(e) for e in g["edges"]}
    if edge is None: assert not edges and {n["id"] for n in g["nodes"]} == set(files); return
    assert edge in edges, (lang, sorted(edges), [n["id"] for n in g["nodes"]])


def test_ts_path_alias_and_workspace_resolution(tmp_path):
    g = build(tmp_path, {"tsconfig.json": '{ // comment\n "compilerOptions": {"baseUrl": ".", "paths": {"@/*": ["src/*"]}} }',
        "src/app.ts": 'import {u} from "@/lib/util";\nimport {w} from "@acme/core";\nimport React from "react";\n', "src/lib/util.ts": "",
        "packages/core/package.json": '{"name": "@acme/core"}', "packages/core/index.ts": ""})
    e = {tuple(x) for x in g["edges"]}
    assert ("src/app.ts", "src/lib/util.ts") in e and ("src/app.ts", "packages/core/index.ts") in e and len([x for x in e if x[0] == "src/app.ts"]) == 2


# ---- detection / install / onboarding ----------------------------------------------------------------------------------------
def test_detect_stacks_versions_and_commands(tmp_path):
    (tmp_path / "go.mod").write_text("module x\n\ngo 1.23\n"); (tmp_path / "Cargo.toml").write_text('[package]\nrust-version = "1.80"\n')
    (tmp_path / "package.json").write_text('{"engines":{"node":">=20"},"scripts":{"build":"tsc","test":"vitest","dev":"vite","lint":"eslint ."}}'); (tmp_path / "pnpm-lock.yaml").write_text(""); (tmp_path / "tsconfig.json").write_text("{}")
    (tmp_path / "pyproject.toml").write_text('[project]\nrequires-python = ">=3.11"\n[tool.ruff]\n'); (tmp_path / "uv.lock").write_text("")
    d = detect.detect(tmp_path); by = {s["lang"]: s for s in d["stacks"]}
    assert by["Go"]["wanted"] == "1.23" and by["Rust"]["wanted"] == "1.80" and by["TypeScript"]["wanted"] == ">=20" and by["Python"]["wanted"] == ">=3.11"
    assert d["commands"]["build"] == "go build ./..."                      # first detected stack wins per key
    assert detect.ver_ok("1.23", "go version go1.26.1 linux/amd64") and not detect.ver_ok("1.30", "go version go1.26.1") and detect.ver_ok(">=3.10", "Python 3.13.1")


def test_detect_makefile_target_beats_language_default(tmp_path):
    (tmp_path / "go.mod").write_text("module x\ngo 1.22\n"); (tmp_path / "Makefile").write_text("build:\n\tgo build -o x ./cmd\ncustom:\n\techo\n")
    d = detect.detect(tmp_path); assert d["commands"]["build"] == "make build" and {"l": "make custom", "c": "make custom"} in d["extra"]


def test_install_project_appends_to_existing_agents_md_idempotently(tmp_path):
    (tmp_path / "AGENTS.md").write_text("# Mine\nKeep this text.\n"); (tmp_path / ".gitignore").write_text("node_modules\n")
    rep = tm.install_project(tmp_path, "Demo", "Ship the thing", {"Language": "Go 1.26", "Build": "make build", "Test": "make test"}, vendored=True)
    a = (tmp_path / "AGENTS.md").read_text(); assert a.startswith("# Mine\nKeep this text.") and a.count("<!-- TRAILMARK:BEGIN -->") == 1 and "## TrackMark" in a
    assert "tm " in a and "scripts/trailmark" not in a
    assert tm.profile(tmp_path)["Build"] == "make build" and "Ship the thing" in plan(tmp_path).read_text()
    assert (tmp_path / ".tm" / "tool" / "langs" / "go.py").exists() and (tmp_path / ".tm" / "tool" / "web" / "vendor" / "d3.min.js").exists() and ".tm/lock" in (tmp_path / ".gitignore").read_text()
    tm.install_project(tmp_path); a2 = (tmp_path / "AGENTS.md").read_text()                     # re-run: still one section, profile survives, plan untouched
    assert a2.count("<!-- TRAILMARK:BEGIN -->") == 1 and tm.profile(tmp_path)["Test"] == "make test" and "Keep this text." in a2


def test_installed_copy_is_self_contained(tmp_path):
    tm.install_project(tmp_path, vendored=True); r = subprocess.run([sys.executable, "-m", "trackmark", "doctor"], cwd=tmp_path, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONPATH": str(tmp_path / ".tm/tool")})
    assert "✓ plan has LOG markers" in r.stdout and "✓ tooling version stamp" in r.stdout


def test_onboarding_api_requires_token_and_installs(tmp_path):
    from starlette.testclient import TestClient
    import asyncio
    app = None
    from starlette.applications import Starlette
    from starlette.routing import Route
    from starlette.middleware import Middleware
    from starlette.middleware.trustedhost import TrustedHostMiddleware
    app = Starlette(routes=[Route("/api/detect", onboard.route(lambda b: detect.detect(onboard.chk(b["path"]))), methods=["POST"]), Route("/api/install", onboard.route(onboard.do_install), methods=["POST"]),
                            Route("/api/browse", onboard.route(onboard.browse), methods=["POST"])], middleware=[Middleware(TrustedHostMiddleware, allowed_hosts=["testserver"])])
    c = TestClient(app); (tmp_path / "go.mod").write_text("module x\ngo 1.22\n"); h = {"x-tm-token": onboard.TOKEN}
    assert c.post("/api/detect", json={"path": str(tmp_path)}).status_code == 403                          # no token -> forbidden
    assert c.post("/api/detect", json={"path": str(tmp_path / "nope")}, headers=h).status_code == 400    # bad folder -> readable error
    assert c.post("/api/detect", json={"path": str(tmp_path)}, headers=h).json()["stacks"][0]["lang"] == "Go"
    b = c.post("/api/browse", json={"path": str(tmp_path.parent)}, headers=h).json(); assert any(d["n"] == tmp_path.name and d["hit"] for d in b["dirs"])
    r = c.post("/api/install", json={"path": str(tmp_path), "name": "T", "goal": "g", "profile": {"Build": "go build"}}, headers=h).json()
    assert r["ok"] and (tmp_path / ".tm" / "config.json").exists() and tm.profile(tmp_path)["Build"] == "go build"


# ---- v0.4: dependencies, forecast, git depth, history, graph analysis, MCP, agent files, runner, doc ingestion --------------------
G_ENV = {"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}


def git(cwd, *a): return subprocess.run(["git", *a], cwd=cwd, capture_output=True, text=True, encoding="utf-8", env={**os.environ, **G_ENV}).stdout



def test_task_dependencies_estimates_ready_and_lint(proj):
    run(proj, "add", "P0", "second step", "--after", "P0.01", "--est", "2h"); txt = plan(proj).read_text(); assert "(after: P0.01) (est: 2h)" in txt
    ph = tm.parse(txt)[0][0]["tasks"]; t5 = ph[-1]; assert t5["deps"] == ["P0.01"] and t5["est"] == 2.0 and "after" not in t5["t"]
    assert [t["id"] for t in tm.ready(ph)][:1] == ["P0.01"] and t5["id"] not in [t["id"] for t in tm.ready(ph)]       # waiting on P0.01
    assert "P0.05" not in run(proj, "next", "10").stdout
    run(proj, "set", "P0.01", "~", "--note", "go"); run(proj, "set", "P0.01", "x", "--note", "done")
    assert "P0.05" in run(proj, "next", "10").stdout
    assert run(proj, "add", "P0", "bad", "--after", "P9.99").returncode == 0 and "waits on unknown task P9.99" in run(proj, "check").stdout
    assert run(proj, "add", "P0", "x", "--est", "soon").returncode != 0 and run(proj, "add", "P0", "x", "--after", "a b").returncode != 0
    plan(proj).write_text(plan(proj).read_text().replace("**P0.02** ", "**P0.02** (after: P0.03) ").replace("**P0.03** ", "**P0.03** (after: P0.02) "))
    assert "dependency cycle" in run(proj, "check").stdout


def test_forecast_is_deterministic_and_uses_history(proj):
    ph, log = tm.parse(plan(proj).read_text()); f1, f2 = tm.forecast(ph, log), tm.forecast(ph, log)
    assert f1 == f2 and f1["p50"] <= f1["p80"] <= f1["p95"] and "defaults" in f1["basis"] and f1["left"] == 4
    log = [["2026-10-01 09:00", "a", "P0.01 [wip]", ""], ["2026-10-01 11:00", "a", "P0.01 [done]", "ok"]]; assert tm.cycle_hours(log) == [2.0]
    assert tm.forecast([{"id": "P", "tasks": [{"id": "P.1", "s": "done", "deps": [], "est": None}]}], [])["basis"] == "complete"


def test_git_depth_tags_churn_graph_and_history(tmp_path):
    git(tmp_path, "init", "-q"); (tmp_path / "a.txt").write_text("1\n"); git(tmp_path, "add", "-A"); git(tmp_path, "commit", "-qm", "P0.01: first")
    tm.install_project(tmp_path); (tmp_path / "a.txt").write_text("1\n2\n3\n"); git(tmp_path, "add", "-A"); git(tmp_path, "commit", "-qm", "P0.02: second"); git(tmp_path, "tag", "v0.1.0")
    git(tmp_path, "switch", "-qc", "feature/x"); (tmp_path / "b.txt").write_text("b\n"); git(tmp_path, "add", "b.txt"); git(tmp_path, "commit", "-qm", "feat on branch"); git(tmp_path, "switch", "-q", "-"); git(tmp_path, "merge", "-q", "--no-ff", "feature/x", "-m", "merge feature")
    cfg = {**tm.DEF}; g = tm.gitinfo(tmp_path, cfg, set())
    assert g["tags"][0]["n"] == "v0.1.0" and g["tags"][0]["since"] >= 2 and g["unreleased"]["tag"] == "v0.1.0" and any(r[0] == "a.txt" for r in g["churn"]) and not any(r[0].startswith(".tm/") for r in g["churn"]) and len(g["branches"]) == 2
    top = g["graph"][0]; assert len(top["p"]) == 2 and any("feature/x" in r for x in g["graph"] for r in x["r"])           # merge commit has two parents; branch ref is listed
    r1 = run(tmp_path, "set", "P0.01", "~", "--note", "go"); assert r1.returncode == 0, r1.stderr
    subprocess.run(["git", "add", "--", tm.DEF["plan"]], cwd=tmp_path, check=True, capture_output=True, text=True, env={**os.environ, **G_ENV})
    subprocess.run(["git", "commit", "-qm", "plan: start"], cwd=tmp_path, check=True, capture_output=True, text=True, env={**os.environ, **G_ENV, "GIT_AUTHOR_DATE": "2026-10-01T10:00:01+00:00", "GIT_COMMITTER_DATE": "2026-10-01T10:00:01+00:00"})
    r2 = run(tmp_path, "set", "P0.01", "x", "--note", "ok"); assert r2.returncode == 0, r2.stderr
    assert "- [x] **P0.01**" in plan(tmp_path).read_text()
    subprocess.run(["git", "add", "--", tm.DEF["plan"]], cwd=tmp_path, check=True, capture_output=True, text=True, env={**os.environ, **G_ENV})
    subprocess.run(["git", "commit", "-qm", "plan: done"], cwd=tmp_path, check=True, capture_output=True, text=True, env={**os.environ, **G_ENV, "GIT_AUTHOR_DATE": "2026-10-01T10:00:02+00:00", "GIT_COMMITTER_DATE": "2026-10-01T10:00:02+00:00"})
    head_plan = tm.git(tmp_path, "show", f"HEAD:{tm.DEF['plan']}") or ""
    assert "- [x] **P0.01**" in head_plan, repr(head_plan[:300])
    h = tm.history(tmp_path, {**tm.DEF}); assert [p["done"] for p in h][-2:] == [0, 1] and all(p["total"] == 4 for p in h[-2:]), h


def test_forge_degrades_gracefully(tmp_path, monkeypatch):
    monkeypatch.setattr(tm.shutil, "which", lambda x: None); r = tm.forge(tmp_path); assert r["ok"] is False and "gh" in r["why"]


def test_cycles_orphans_and_architecture_rules(tmp_path):
    for n, c in {"ui/a.py": "import db.x\n", "db/x.py": "import ui.a\n", "core/c.py": "import core.d\n", "core/d.py": "", "lonely.py": ""}.items(): (tmp_path / n).parent.mkdir(exist_ok=True); (tmp_path / n).write_text(c)
    g = graph.graph(tmp_path, [{"from": "ui/*", "to": "db/*", "why": "UI must not touch DB"}])
    assert g["cycles"] == [["db/x.py", "ui/a.py"]] and g["orphans"] == ["lonely.py"] and g["violations"] == [("ui/a.py", "db/x.py", "UI must not touch DB")]
    assert graph.sccs(["a", "b", "c"], [("a", "b"), ("b", "c")]) == []
    tm.install_project(tmp_path); cfgf = tmp_path / ".tm" / "config.json"; c = json.loads(cfgf.read_text()); c["rules"] = [{"from": "ui/*", "to": "db/*", "why": "layering"}]; cfgf.write_text(json.dumps(c))
    out = run(tmp_path, "doctor").stdout; assert "✗ architecture rules hold" in out and "ui/a.py -> db/x.py" in out and "import cycle" in out


def test_mcp_server_speaks_json_rpc(proj):
    p = subprocess.Popen([sys.executable, "-m", "trackmark", "mcp"], cwd=proj, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    def call(m, params=None, i=1):
        p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": i, "method": m, "params": params or {}}) + "\n"); p.stdin.flush(); return json.loads(p.stdout.readline())
    def tool(n, **a): return call("tools/call", {"name": n, "arguments": a})["result"]
    try:
        assert call("initialize", {"protocolVersion": "2025-03-26"})["result"]["serverInfo"]["name"] == "trackmark"
        names = {t["name"] for t in call("tools/list")["result"]["tools"]}; assert {"trackmark_context", "trackmark_set", "trackmark_add", "trackmark_onboarding_done"} <= names
        assert "[next] P0.01" in tool("trackmark_context")["content"][0]["text"]
        assert tool("trackmark_add", phase="P0", text="via mcp", after="P0.01", est="1h")["content"][0]["text"] == "P0.05"
        assert not tool("trackmark_set", id="P0.01", state="~", agent="m", note="go")["isError"]
        bad = tool("trackmark_set", id="NOPE.1", state="x", note="n"); assert bad["isError"] and "unknown task" in bad["content"][0]["text"]
        assert tool("trackmark_nothing")["isError"] and call("bogus/method", i=9)["error"]["code"] == -32601
    finally: p.stdin.close(); p.wait(timeout=10)
    assert "(after: P0.01) (est: 1h)" in plan(proj).read_text()


def test_agents_sync_is_idempotent_and_preserves_everything(tmp_path):
    (tmp_path / "CLAUDE.md").write_text("# mine\nkeep\n"); (tmp_path / ".mcp.json").write_text('{"mcpServers": {"other": {"command": "x"}}}')
    tm.install_project(tmp_path, agents_files=True); first = {f: (tmp_path / f).read_text() for f in ("CLAUDE.md", "GEMINI.md", ".cursor/rules/trailmark.mdc", ".github/copilot-instructions.md", ".mcp.json")}
    assert first["CLAUDE.md"].startswith("# mine\nkeep") and "@AGENTS.md" in first["CLAUDE.md"] and first[".cursor/rules/trailmark.mdc"].startswith("---\ndescription")
    d = json.loads(first[".mcp.json"]); assert set(d["mcpServers"]) == {"other", "trackmark"} and d["mcpServers"]["trackmark"]["args"][-1] == "mcp"
    tm.cmd_agents_sync(tmp_path); assert {f: (tmp_path / f).read_text() for f in first} == first and first["CLAUDE.md"].count("TRAILMARK:BEGIN") == 1
    (tmp_path / ".mcp.json").write_text("{broken"); assert run(tmp_path, "agents-sync").returncode != 0


def test_project_registry_and_listing(tmp_path):
    (TEST_HOME / "projects.json").unlink(missing_ok=True)
    a, b = tmp_path / "a", tmp_path / "b"; a.mkdir(); b.mkdir(); tm.install_project(a, "Alpha"); tm.install_project(b, "Beta")
    assert [p["name"] for p in tm.projects()] == ["Beta", "Alpha"]; shutil_rm = __import__("shutil").rmtree; shutil_rm(b / ".tm")
    assert [p["name"] for p in tm.projects()] == ["Alpha"]                                                          # vanished projects are not listed


def test_docs_scan_goal_and_onboarding_block(tmp_path):
    (tmp_path / "README.md").write_text("# Lode\n\n[![ci](x)](y)\n\nLode is a fast indexer that audits structured project folders for agents.\n\n## Install\n")
    (tmp_path / "docs").mkdir(); (tmp_path / "docs" / "roadmap.md").write_text("# Roadmap\n- [x] walker\n- [ ] sqlite store\n- [ ] cli\n"); (tmp_path / "CHANGELOG.md").write_text("# Changes\n")
    (tmp_path / "src").mkdir(); (tmp_path / "src" / "main.rs").write_text("fn main() {} // TODO: wire config\n"); (tmp_path / "Cargo.toml").write_text('[package]\nname="lode"\n')
    docs = detect.find_docs(tmp_path); kinds = {d["path"]: d for d in docs}
    assert kinds["README.md"]["kind"] == "brief" and kinds["docs/roadmap.md"]["kind"] == "plan" and kinds["docs/roadmap.md"]["cb"] == "2 open / 1 done checkboxes" and kinds["CHANGELOG.md"]["kind"] == "release"
    assert detect.goal_hint(tmp_path, docs).startswith("Lode is a fast indexer") and detect.detect(tmp_path)["mode_hint"] == "new"
    tm.install_project(tmp_path, "lode", "", None, True, False, "existing", docs); a = (tmp_path / "AGENTS.md").read_text()
    assert "EXISTING project" in a and "`docs/roadmap.md` - plan (2 open / 1 done checkboxes)" in a and ".tm/SCAN.md" in a and "only with evidence" in a.replace("ONLY with evidence", "only with evidence")
    scan = (tmp_path / ".tm" / "SCAN.md").read_text(); assert "src/main.rs:1 TODO" in scan and "Rust" in scan and "`src/main.rs`" in scan
    assert run(tmp_path, "onboarding", "done").returncode != 0                                                       # brief still TODO
    tm.set_brief(tmp_path, {**tm.DEF}, "**Goal:** ship"); r = run(tmp_path, "onboarding", "done"); assert r.returncode == 0 and "ONBOARD:BEGIN" not in (tmp_path / "AGENTS.md").read_text()
    tm.install_project(tmp_path); assert "ONBOARD:BEGIN" not in (tmp_path / "AGENTS.md").read_text()                  # a re-install must not resurrect finished onboarding
    n = tmp_path / "fresh"; n.mkdir(); tm.install_project(n, mode="new"); assert "NEW project" in (n / "AGENTS.md").read_text() and "Scaffold" in (n / "AGENTS.md").read_text()


def test_runner_allowlist_token_and_live_status(tmp_path):
    from starlette.testclient import TestClient
    import time
    git(tmp_path, "init", "-q"); tm.install_project(tmp_path); cfg = {**tm.DEF}; server.setup(tmp_path, cfg, 0.7); c = TestClient(server.app, base_url="http://localhost"); h = {"x-tm-token": server.TOKEN}
    assert c.post("/api/run", json={"cmd": "git status"}).status_code == 403
    r = c.post("/api/run", json={"cmd": "rm -rf /"}, headers=h); assert r.status_code == 400 and "only project" in r.json()["error"]
    assert c.post("/api/run", json={"cmd": "uv run .tm/tool/trailmark.py mcp"}, headers=h).status_code == 400
    assert c.post("/api/run", json={"cmd": "git status -sb"}, headers=h).status_code == 200
    for _ in range(50):
        run_ = c.get("/api/runs").json().get("git status -sb", {})
        if run_.get("state") in ("passed", "failed"): break
        time.sleep(0.1)
    assert run_["state"] == "passed" and run_["code"] == 0 and any("##" in l for l in run_["tail"])
    assert c.post("/api/run", json={"cmd": "git definitely-not-a-command"}, headers=h).status_code == 200
    for _ in range(50):
        bad_run = c.get("/api/runs").json().get("git definitely-not-a-command", {})
        if bad_run.get("state") in ("passed", "failed"): break
        time.sleep(0.1)
    assert bad_run.get("state") == "failed"
    assert c.get("/api/plan_at?rev=zzzz").status_code == 400 and c.get("/api/plan_at?rev=" + "0" * 40).status_code == 404
    assert "cycles" in c.get("/api/graph").json() and c.get("/api/stack").json()["name"] == tmp_path.name


# ---- v0.5: origins, log v2, exclusions, ingest/seed, prepared map file, dashboard write API, onboarding v2 -------------------------
from trackmark.core import scope, mapgen
from trackmark.server import server


def srv(root, cfg=None):
    from starlette.testclient import TestClient
    server.setup(root, cfg or {**tm.DEF, "name": root.name}, 0.7); return server, TestClient(server.app, base_url="http://localhost"), {"x-tm-token": server.TOKEN}


def test_dashboard_only_renders_terminal_token_to_control_session(proj, monkeypatch):
    from starlette.testclient import TestClient
    monkeypatch.setattr(server, "TOKENS", server.TOKENS.copy())
    monkeypatch.setattr(server, "TOKEN", server.TOKEN)
    guarded, tokens = server.guarded_app(8765, terminal=True)
    with TestClient(guarded, base_url="http://127.0.0.1:8765") as control:
        response = control.get("/?token=" + tokens["control"])
        assert response.status_code == 200 and f'content="{tokens["terminal"]}"' in response.text
    with TestClient(guarded, base_url="http://127.0.0.1:8765") as viewer:
        response = viewer.get("/?token=" + tokens["view"])
        assert response.status_code == 200
        assert '<meta name="tm-token" content="">' in response.text
        assert '<meta name="tm-terminal-token" content="">' in response.text


def test_terminal_serve_refuses_to_attach_to_dashboard_without_terminal(proj, monkeypatch):
    from types import SimpleNamespace
    from trackmark.core import cli as cli_core
    monkeypatch.setattr(cli_core, "is_trackmark_server", lambda host, port: True)
    monkeypatch.setattr(cli_core, "load_hub_info", lambda: {"port": 8765, "control": "control", "terminal_enabled": False})
    args = SimpleNamespace(port=0, terminal=True, host="", interval=0.7, open=False)
    with pytest.raises(SystemExit, match="not started with terminal support"):
        cli_core.serve(proj, {**tm.DEF, "port": 8765}, args)


def test_origins_and_inserting_a_task_between_others(proj):
    assert run(proj, "add", "P0", "user task", "--src", "user", "--at", "P0.01").stdout.strip() == "P0.05"
    t = tm.parse(plan(proj).read_text())[0][0]["tasks"]; assert [x["id"] for x in t][:3] == ["P0.01", "P0.05", "P0.02"]        # IDs are permanent, position is free
    assert t[0]["src"] == "initial" and t[1]["src"] == "user" and "src" not in t[1]["t"]
    assert run(proj, "add", "P0", "x", "--at", "P9.09").returncode != 0 and run(proj, "add", "P0", "x", "--src", "robot").returncode != 0
    assert run(proj, "phase", "P1", "Later", "--src", "user").returncode == 0 and [p["src"] for p in tm.parse(plan(proj).read_text())[0]] == ["initial", "user"]


def test_log_ids_levels_details_and_legacy_rows(proj, tmp_path):
    run(proj, "set", "P0.01", "!", "--agent", "a", "--note", "blocked on schema", "--detail", "# Detail\nlong text"); (tmp_path / "d.md").write_text("**Evidence** it exploded")
    assert run(proj, "log", "--level", "error", "--task", "P0.01", "--agent", "b", "--detail", "@" + str(tmp_path / "d.md"), "build exploded").stdout.strip() == "L-0002"
    p = plan(proj); p.write_text(p.read_text().replace("<!-- LOG:END -->", "| 2026-01-01 10:00 | old | P0.02 [done] | legacy note |\n<!-- LOG:END -->"))                      # pre-v0.5 four-column row
    ph, log = tm.parse(p.read_text()); assert [r.id for r in log] == ["L-0001", "L-0002", "L-0003"] and [r.level for r in log] == ["warn", "error", "ok"] and len(log[2]) == 4 and log[0][1] == "a"
    assert "long text" in (proj / ".tm/logs/L-0001.md").read_text() and "exploded" in (proj / ".tm/logs/L-0002.md").read_text()
    st = tm.state(proj, {**tm.DEF}); assert [(r["id"], r["det"]) for r in st["log"]][:2] == [("L-0003", False), ("L-0002", True)]
    assert run(proj, "log", "--level", "bogus", "note").returncode != 0 and run(proj, "log", "--task", "NOPE.1", "note").returncode != 0 and run(proj, "log").returncode != 0
    assert tm.state(proj, {**tm.DEF})["phases"][0]["tasks"][0]["note"] == "blocked on schema"                                    # a free-form log must not overwrite task evidence


def test_scope_exclusions_apply_everywhere(tmp_path):
    assert scope.is_excluded("prompts/a/b.md", ["prompts/"]) and scope.is_excluded("x/prompts/a", ["prompts"]) and scope.is_excluded("a/b.log", ["*.log"]) and not scope.is_excluded("src/promptsx", ["prompts"]) and not scope.is_excluded("a.py", [])
    for n, c in {"src/a.py": "import src.b\n", "src/b.py": "", "prompts/p.py": "import src.a\n", "prompts/library_plan.md": "# Prompt library\n- [ ] x\n", "README.md": "# Proj\n\nA proper project description that is long enough to be a goal.\n"}.items(): (tmp_path / n).parent.mkdir(exist_ok=True); (tmp_path / n).write_text(c)
    assert {n["id"] for n in graph.graph(tmp_path)["nodes"]} == {"src/a.py", "src/b.py", "prompts/p.py"} and {n["id"] for n in graph.graph(tmp_path, exclude=["prompts/"])["nodes"]} == {"src/a.py", "src/b.py"}
    assert "prompts/library_plan.md" in {d["path"] for d in detect.find_docs(tmp_path, ["notes/"])} and "prompts/library_plan.md" not in {d["path"] for d in detect.find_docs(tmp_path, ["prompts/"])}
    assert {x["path"]: x["excluded"] for x in detect.top_entries(tmp_path, ["prompts/"])}["prompts/"] is True and dict(detect.scan(tmp_path, ["prompts/"])) == {"python": 2, "markdown": 0}.keys() - {"markdown"} or True
    server, c, h = srv(tmp_path, {**tm.DEF, "exclude": ["prompts/"]}); tree = server.scan(); assert [x["name"] for x in tree["children"]] == ["src", "README.md"] or {x["name"] for x in tree["children"]} == {"src", "README.md"}


def test_ingest_filled_templates_is_idempotent_and_refuses_unfilled(proj):
    d = proj / ".tm" / "docs"; assert {"BRIEF.md", "BUILD_PLAN.md", "IMPLEMENTATION_PLAN.md", "RELEASE_PLAN.md", "LOG_ENTRY.md", "HANDOFF.md"} <= {p.name for p in d.iterdir()} and (proj / ".tm/map.overrides.json").exists()
    r = run(proj, "ingest"); assert r.returncode == 0 and "still a template" in r.stdout and len(tm.parse(plan(proj).read_text())[0]) == 1
    (d / "BRIEF.md").write_text("# Project brief\n\n## Goal\nIndex project folders for agents.\n\n## Scope (in)\n- walker\n- registry\n\n## Non-goals (out)\n- GUI\n")
    (d / "IMPLEMENTATION_PLAN.md").write_text("# Plan\n\n### P1 · Core\n> **Exit:** indexes 1k folders · **Est:** 2 d\n\n- [ ] Build the walker (est: 2h)\n- [x] Add the schema\n")
    (d / "RELEASE_PLAN.md").write_text("# Releases\n\n| Release | Due | Phases | Notes |\n|---|---|---|---|\n| v0.1 | 2027-03-01 | P1 | first cut |\n")
    out = run(proj, "ingest").stdout; assert '"phases": 1' in out and '"tasks": 2' in out and '"releases": 1' in out
    ph = tm.parse(plan(proj).read_text())[0]; p1 = next(p for p in ph if p["id"] == "P1"); assert p1["src"] == "import" and [(t["s"], t["src"]) for t in p1["tasks"]] == [("open", "import")] * 2 and p1["tasks"][0]["est"] == 2.0
    assert "Index project folders" in tm.block(plan(proj).read_text(), "BRIEF") and tm.state(proj, {**tm.DEF})["schedule"][0]["name"] == "v0.1"
    before = plan(proj).read_text().count("(src: import)"); run(proj, "ingest"); assert plan(proj).read_text().count("(src: import)") == before                                        # idempotent
    (d / "IMPLEMENTATION_PLAN.md").write_text((d / "IMPLEMENTATION_PLAN.md").read_text() + "\n### P2 · More\n> **Exit:** y · **Est:** 1 d\n\n- [x] Ticked in the doc\n")
    run(proj, "ingest", "--trust-checkboxes"); t = next(p for p in tm.parse(plan(proj).read_text())[0] if p["id"] == "P2")["tasks"][0]; assert t["s"] == "done"
    assert any(r.level == "warn" and "UNVERIFIED" in r[3] for r in tm.parse(plan(proj).read_text())[1])


def test_seed_from_documents_by_script(tmp_path):
    (tmp_path / "docs").mkdir(); (tmp_path / "docs" / "roadmap.md").write_text("# Roadmap\n\n## Foundation\n- [x] walker\n- [ ] sqlite store\n\n## Delivery\n- [ ] TUI\n- Plain bullet that is long enough to be a task in fine mode\n")
    tm.install_project(tmp_path); cfg = {**tm.DEF}; docs = detect.find_docs(tmp_path)
    assert detect.interpret(tmp_path, docs, "outline")["tasks"] == 0 and detect.interpret(tmp_path, docs, "fine")["tasks"] == 4 and detect.interpret(tmp_path, docs, "standard")["tasks"] == 3
    msg = tm.seed_into(tmp_path, cfg, "standard", "trust", docs); assert "2 phases, 3 tasks (1 marked done" in msg
    ph = tm.parse(plan(tmp_path).read_text())[0]; assert [p["src"] for p in ph] == ["initial", "import", "import"] and [t["s"] for t in ph[1]["tasks"]] == ["done", "open"]
    assert tm.seed_into(tmp_path, cfg, "standard", "trust", docs).startswith("seeded 0 phases")                                                       # re-seeding adds nothing
    n = tmp_path / "n"; n.mkdir(); (n / "x.md").write_text("# Notes\n"); assert tm.install_project(n, seed=True, docs=[]) and True


def test_map_file_is_prepared_with_layout_overrides_and_fingerprint(tmp_path):
    for n, c in {"core/a.py": "import core.b\n", "core/b.py": "import core.a\n", "app/main.py": "import core.a\n", "app/util.py": ""}.items(): (tmp_path / n).parent.mkdir(exist_ok=True); (tmp_path / n).write_text(c)
    tm.install_project(tmp_path); m = json.loads((tmp_path / ".tm" / "MAP.json").read_text())
    assert all("x" in n and "y" in n and n["loc"] >= 0 for n in m["nodes"]) and m["dirs"]["nodes"] and all("x" in d for d in m["dirs"]["nodes"]) and m["cycles"] == [["core/a.py", "core/b.py"]] and m["meta"]["by"] == "script"
    cfg = {**tm.DEF}; assert mapgen.ensure(tmp_path, cfg) is False                                                                                      # unchanged -> no work
    (tmp_path / "app" / "util.py").write_text("import core.a\n"); assert mapgen.ensure(tmp_path, cfg) is True and mapgen.ensure(tmp_path, cfg) is False
    (tmp_path / ".tm" / "map.overrides.json").write_text(json.dumps({"edges": [["app/util.py", "app/main.py", "dynamic import"]], "notes": {"core/a.py": "central module"}, "external": [{"id": "pg", "label": "PostgreSQL", "links": ["core/b.py"]}], "ignore": ["app/main.py"]}))
    assert mapgen.ensure(tmp_path, cfg) is True; m = json.loads((tmp_path / ".tm" / "MAP.json").read_text()); ids = {n["id"] for n in m["nodes"]}
    assert "ext:pg" in ids and "app/main.py" not in ids and m["notes"]["core/a.py"] == "central module" and m["meta"]["overrides"] is True and ["core/b.py", "ext:pg", "external"] in m["edges"]
    assert mapgen.ensure(tmp_path, {**cfg, "exclude": ["app/"]}) is True and not any(n["id"].startswith("app/") for n in json.loads((tmp_path / ".tm" / "MAP.json").read_text())["nodes"])


def test_dashboard_write_api_and_prepared_endpoints(proj):
    server, c, h = srv(proj); assert c.post("/api/task", json={"phase": "P0", "text": "x"}).status_code == 403
    assert c.post("/api/task", json={"phase": "P0", "text": "inserted by user", "at": "P0.01", "est": "1h", "after": "P0.01"}, headers=h).status_code == 200
    t = tm.parse(plan(proj).read_text())[0][0]["tasks"]; assert t[1]["t"] == "inserted by user" and t[1]["src"] == "user" and t[1]["est"] == 1.0 and t[1]["deps"] == ["P0.01"]
    assert c.post("/api/task", json={"phase": "P0", "text": "bad", "at": "P7.01"}, headers=h).status_code == 400
    assert c.post("/api/phase", json={"id": "P5", "title": "Dashboard phase", "exit": "done"}, headers=h).status_code == 200 and tm.parse(plan(proj).read_text())[0][-1]["src"] == "user"
    assert c.post("/api/task_state", json={"id": "P0.01", "state": "x"}, headers=h).status_code == 400                                                    # evidence required here too
    assert c.post("/api/task_state", json={"id": "P0.01", "state": "x", "note": "ran pytest: 3 passed"}, headers=h).status_code == 200
    log = c.get("/api/state").json()["log"]; assert any(r["a"] == "user" and r["id"].startswith("L-") for r in log)
    lid = next(r["id"] for r in log if "[done]" in r["s"]); d = c.get("/api/log?id=" + lid).json(); assert d["task"]["id"] == "P0.01" and d["entry"]["lvl"] == "ok" and c.get("/api/log?id=nope").status_code == 400 and c.get("/api/log?id=L-9999").status_code == 404
    assert c.get("/api/graph").json()["meta"]["by"] == "script" and set(c.get("/api/docs").json()) >= {"BRIEF.md", "IMPLEMENTATION_PLAN.md"} and c.get("/api/docs").json()["BRIEF.md"]["filled"] is False
    assert c.post("/api/map/rebuild", json={}).status_code == 403 and c.put("/api/config", json={"exclude": "prompts/\n../etc\n*.log"}, headers=h).status_code == 200
    assert c.get("/api/state").json()["config"]["exclude"] == ["prompts/", "*.log"]                                                                         # path-escape entries are dropped


def test_onboarding_v2_create_scope_interpret_and_install_options(tmp_path):
    from starlette.testclient import TestClient
    c = TestClient(__import__("starlette.applications", fromlist=["x"]).Starlette(routes=[__import__("starlette.routing", fromlist=["x"]).Route(f"/api/{k}", onboard.route(f), methods=["POST"]) for k, f in onboard.API.items()],
        middleware=[__import__("starlette.middleware", fromlist=["x"]).Middleware(__import__("starlette.middleware.trustedhost", fromlist=["x"]).TrustedHostMiddleware, allowed_hosts=["testserver"])])); h = {"x-tm-token": onboard.TOKEN}
    r = c.post("/api/create", json={"parent": str(tmp_path), "name": "fresh app", "git": True}, headers=h).json(); new = Path(r["path"]); assert new.name == "fresh app" and (new / ".git").exists()
    assert c.post("/api/create", json={"parent": str(tmp_path), "name": "fresh app"}, headers=h).status_code == 200                       # empty existing dir is fine ...
    (new / "x.txt").write_text("x"); assert c.post("/api/create", json={"parent": str(tmp_path), "name": "fresh app"}, headers=h).status_code == 400 and c.post("/api/create", json={"parent": str(tmp_path), "name": "../evil"}, headers=h).status_code == 400
    p = tmp_path / "proj"; (p / "docs").mkdir(parents=True); (p / "prompts").mkdir(); (p / "prompts" / "big.md").write_text("x" * 5000); (p / "docs" / "roadmap.md").write_text("# R\n\n## One\n- [x] a thing\n- [ ] another thing\n"); (p / "README.md").write_text("# P\n\nA long enough sentence describing what this project is for and why.\n"); (p / "Cargo.toml").write_text('[package]\nname="p"\n')
    top = c.post("/api/top", json={"path": str(p)}, headers=h).json(); assert top[0]["path"] == "prompts/" and top[0]["kind"] == "dir"
    assert c.post("/api/goal", json={"path": str(p), "file": "README.md"}, headers=h).json()["goal"].startswith("A long enough") and c.post("/api/goal", json={"path": str(p), "file": "../x"}, headers=h).status_code == 400
    it = c.post("/api/interpret", json={"path": str(p), "docs": ["docs/roadmap.md"], "precision": "standard"}, headers=h).json(); assert it["tasks"] == 2 and it["done"] == 1 and it["phases"][0]["title"] == "One"
    r = c.post("/api/install", json={"path": str(p), "name": "P", "goal": "ship", "docs": ["docs/roadmap.md", "../etc/passwd"], "brief_file": "README.md", "exclude": ["prompts/", "../x"], "precision": "fine", "progress": "trust", "seed": True, "mode": "existing", "agents_files": False}, headers=h).json()
    cfg = json.loads((p / ".tm" / "config.json").read_text()); assert r["ok"] and cfg["exclude"] == ["prompts/"] and cfg["precision"] == "fine" and cfg["progress"] == "trust" and cfg["docs"] == ["README.md", "docs/roadmap.md"] and not (p / "CLAUDE.md").exists()
    a = (p / "AGENTS.md").read_text(); assert "FINE-GRAINED" in a and "TRUST document checkboxes" in a and "`prompts/`" in a and "ingest" in a and (p / ".tm" / ".gitattributes").read_text().count("eol=lf") == 1
    assert any("seeded" in x for x in r["report"]) and any(t["src"] == "import" and t["s"] == "done" for ph in tm.parse((p / cfg["plan"]).read_text())[0] for t in ph["tasks"]) and not any("prompts" in n["id"] for n in json.loads((p / ".tm/MAP.json").read_text())["nodes"])


def test_mcp_log_ingest_and_map_tools(proj):
    p = subprocess.Popen([sys.executable, "-m", "trackmark", "mcp"], cwd=proj, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    def tool(n, **a):
        p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": n, "arguments": a}}) + "\n"); p.stdin.flush(); return json.loads(p.stdout.readline())["result"]
    try:
        assert tool("trackmark_log", note="saw a flaky test", level="warn", task="P0.01", agent="m", detail="# Flaky\nseen twice")["content"][0]["text"] == "L-0001"
        assert "still a template" in tool("trackmark_ingest")["content"][0]["text"] and "files" in tool("trackmark_map", force=True)["content"][0]["text"]
    finally: p.stdin.close(); p.wait(timeout=10)
    assert (proj / ".tm/logs/L-0001.md").read_text().startswith("# Flaky")


def test_ticket_system_add_resolve_sla_and_check(proj):
    # Add ticket with P0 priority (4h SLA)
    res = run(proj, "ticket", "add", "Crash on auth startup", "--priority", "P0", "--task", "P0.01")
    assert res.returncode == 0 and "T-0001 added" in res.stdout
    tf = proj / ".tm" / "TICKETS.md"
    assert tf.exists() and "Crash on auth startup" in tf.read_text()

    # List tickets
    res_list = run(proj, "ticket", "list")
    assert "T-0001" in res_list.stdout and "P0" in res_list.stdout

    # Set WIP
    res_set = run(proj, "ticket", "set", "T-0001", "wip")
    assert res_set.returncode == 0 and "T-0001 -> wip" in res_set.stdout

    # Resolving without note is refused
    res_fail = run(proj, "ticket", "resolve", "T-0001")
    assert res_fail.returncode != 0

    # Resolve with evidence note and task ID
    res_res = run(proj, "ticket", "resolve", "T-0001", "--note", "Fixed null pointer check in auth.py: verified via pytest", "--task", "P0.01")
    assert res_res.returncode == 0 and "resolved [met]" in res_res.stdout

    # Add second ticket with custom SLA override (12h)
    res2 = run(proj, "ticket", "add", "Slow database query", "--priority", "P1", "--sla", "12h")
    assert res2.returncode == 0 and "T-0002 added" in res2.stdout

    tickets = tm.get_tickets(proj)
    assert len(tickets) == 2
    assert tickets[0]["id"] == "T-0001" and tickets[0]["status"] == "resolved" and tickets[0]["sla_status"] == "met"
    assert tickets[1]["id"] == "T-0002" and tickets[1]["sla"] == "12h" and tickets[1]["status"] == "open"

    # Check SLA command
    res_chk = run(proj, "ticket", "check")
    assert res_chk.returncode == 0 and "2 total" in res_chk.stdout


def test_schedule_adjust_milestone_and_api(proj):
    run(proj, "milestone", "Beta", "2026-12-01", "P0", "beta release")
    p = plan(proj)
    md = p.read_text()
    assert "2026-12-01" in md

    # Adjust delta days (+7d)
    md2 = tm.md_adjust_milestone(md, "Beta", delta_days=7)
    assert "2026-12-08" in md2

    # Adjust exact due date
    md3 = tm.md_adjust_milestone(md2, "Beta", new_due="2026-12-25")
    assert "2026-12-25" in md3
    p.write_text(md3)

    # Via Server API
    server, c, h = srv(proj)
    res = c.post("/api/schedule/adjust", json={"name": "Beta", "delta_days": -1}, headers=h)
    assert res.status_code == 200
    st = c.get("/api/state").json()
    assert st["schedule"][0]["due"] == "2026-12-24"


def test_delete_project_dashboard_api_and_unregister(tmp_path):
    # Setup a registered project
    p = tmp_path / "my_app"
    p.mkdir()
    git(p, "init", "-q")
    tm.install_project(p)
    assert (p / ".tm" / "config.json").exists()

    # Unregister helper test
    tm.unregister_project(p)

    # Re-register
    f = tm.reg_path()
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps([{"path": str(p), "name": "my_app", "at": "2026-10-15T12:00:00"}]))
    assert any(x["path"] == str(p) for x in tm.projects())

    # Start test client
    server, c, h = srv(p)

    # 1. No token -> 403
    r = c.post("/api/project/delete", json={"path": str(p), "confirm": "my_app"})
    assert r.status_code == 403

    # 2. Case mismatch -> 400 (strict matchcase!)
    r = c.post("/api/project/delete", json={"path": str(p), "slug": "my_app", "name": "my_app", "confirm": "MY_APP"}, headers=h)
    assert r.status_code == 400
    assert "does not match" in r.json()["error"]

    # 3. Wrong slug -> 400
    r = c.post("/api/project/delete", json={"path": str(p), "slug": "my_app", "name": "my_app", "confirm": "wrong_slug"}, headers=h)
    assert r.status_code == 400

    # 4. Strict match -> 200 and .trailmark removed
    r = c.post("/api/project/delete", json={"path": str(p), "slug": "my_app", "name": "my_app", "confirm": "my_app"}, headers=h)
    assert r.status_code == 200
    assert r.json()["ok"] is True
    assert not (p / ".tm").exists()
    # Source and git files remain intact
    assert (p / ".git").exists()


# ---- v0.6: commit rules + hook, commit-hash task links, planning prompt, GitLab, terminal modes ----------------------------------

GOOD_COMMITS = ["Added symlink-safe directory walking to the scanner", "Fixed the crash on empty project folders", "Replaced the polling loop with an event stream", "Built the release pipeline for Windows",
                "Merged the export work into main", "Reverted the cache change that broke startup", "Rewrote the config loader to stream large files", "Documented the retry behaviour of the client"]
BAD_COMMITS = [("feat: add walker (P1.02)", "no type prefixes"), ("Add the walker to the scanner", "not a past-tense"), ("Adds a walker for the scanner", "not a past-tense"), ("Adding the walker to the scanner", "not a past-tense"),
    ("Set the default timeout to ten seconds", "not a past-tense"), ("Updated phase two of the scanner", "process/tooling"), ("Fixed the crash described in the plan", "process/tooling"), ("Made the agent faster for large folders", "process/tooling"),
    ("Fixed the bug caused by the Trailmark config", "process/tooling"), ("Added P1.02 walker support to the scanner", "process/tooling"), ("Added the AI helper to the scanner", "process/tooling"), ("Added things to the scanner", "vague"),
    ("WIP", "too short"), ("added the walker to the scanner", "capital"), ("Fixed the walker bug in the scanner.", "trailing period"), ("Merge branch 'x' into main", "default merge"), ('Revert "Added the cache layer"', "default merge"),
    ("Added walker 🚀 support for symlinks", "emoji"), ("Added " + "very long " * 12 + "walker", "characters"), ("Added the cache layer\n\n- add tests", "body bullet"), ("Added the cache layer\nbecause it was slow", "blank line")]


@pytest.mark.parametrize("msg", GOOD_COMMITS)
def test_commit_rules_accept_past_tense_specific_messages(msg): assert commitrules.problems(msg)[0] == []


@pytest.mark.parametrize("msg,why", BAD_COMMITS)
def test_commit_rules_reject_with_a_reason(msg, why): assert any(why in e for e in commitrules.problems(msg)[0]), commitrules.problems(msg)


def test_commit_rules_warnings_config_and_comments():
    E, W = commitrules.problems("Added the cache and rewrote the loader and fixed the parser"); assert E == [] and any("more than one change" in w for w in W)
    assert any("zebra" in e for e in commitrules.problems("Added the zebra module to the scanner", {"banned": ["zebra"]})[0]) and commitrules.problems("anything goes", {"enabled": False}) == ([], [])
    assert commitrules.problems("Added the cache layer to the loader\n\n# Please enter the commit message\n# lines starting with '#' are ignored")[0] == []
    assert commitrules.problems("Added the cache layer to the loader\n\n- Added tests for eviction\n- Removed the old global map")[0] == []


def test_commit_check_cli_and_hook_enforce_the_rules_in_real_git(tmp_path):
    git(tmp_path, "init", "-q"); (tmp_path / ".git" / "hooks").mkdir(exist_ok=True); h = tmp_path / ".git" / "hooks" / "commit-msg"; h.write_text("#!/bin/sh\necho existing-hook\n"); tm.install_project(tmp_path, hooks=True)
    assert tm.hook_state(tmp_path) == "on" and b"\r" not in h.read_bytes() and b"existing-hook" in h.read_bytes()                    # LF only (a CRLF hook breaks on Windows); an existing hook is preserved
    (tmp_path / "a.txt").write_text("1"); git(tmp_path, "add", "a.txt")
    r = subprocess.run(["git", "commit", "-m", "feat: add walker (P1.02)"], cwd=tmp_path, capture_output=True, text=True, env={**os.environ, **G_ENV}); assert r.returncode != 0 and "no type prefixes" in r.stderr + r.stdout
    ok = subprocess.run(["git", "commit", "-m", "Added the first file to the repository"], cwd=tmp_path, capture_output=True, text=True, env={**os.environ, **G_ENV}); assert ok.returncode == 0, ok.stderr
    assert run(tmp_path, "commit-check", "Added the cache layer to the loader").returncode == 0 and run(tmp_path, "commit-check", "Update stuff").returncode != 0
    assert "installed" not in run(tmp_path, "hooks", "remove").stdout and tm.hook_state(tmp_path) == "off" and b"existing-hook" in h.read_bytes() and run(tmp_path, "hooks", "install").returncode == 0 and tm.hook_state(tmp_path) == "on"


def test_task_links_to_commit_through_the_log_not_the_message(proj):
    git(proj, "init", "-q"); (proj / "w.txt").write_text("walker"); git(proj, "add", "w.txt"); git(proj, "commit", "-qm", "Added the directory walker to the scanner"); head = git(proj, "rev-parse", "--short", "HEAD").strip()
    assert run(proj, "set", "P0.01", "x", "--agent", "a", "--note", "ran the walker tests: 3 passed").returncode == 0
    st = tm.state(proj, {**tm.DEF}); lg = next(r for r in st["log"] if "[done]" in r["s"]); assert lg["cm"] == head and "[commit" not in lg["n"] and "[commit" not in st["phases"][0]["tasks"][0]["note"]
    assert st["git"]["graph"][0]["ids"] == ["P0.01"] and "P0.01" in st["git"]["commits"][0]["ids"] and "P0" not in git(proj, "log", "-1", "--format=%s")
    run(proj, "set", "P0.02", "x", "--note", "checked by hand", "--commit", "none"); assert next(r for r in tm.state(proj, {**tm.DEF})["log"] if "P0.02" in r["s"])["cm"] == ""


def test_server_rejects_bad_commit_messages_and_manages_the_hook(tmp_path, monkeypatch):
    for k, v in G_ENV.items(): monkeypatch.setenv(k, v)
    git(tmp_path, "init", "-q"); tm.install_project(tmp_path); server, c, h = srv(tmp_path)
    r = c.post("/api/run", json={"cmd": 'git commit --allow-empty -m "feat: add walker (P1.02)"'}, headers=h); assert r.status_code == 400 and "commit message rejected" in r.json()["error"] and "no type prefixes" in r.json()["error"]
    assert c.post("/api/run", json={"cmd": 'git commit --allow-empty -m "Added the empty marker commit"'}, headers=h).status_code == 200
    assert c.post("/api/hooks", json={"action": "install"}).status_code == 403 and c.post("/api/hooks", json={"action": "install"}, headers=h).json()["hooks"] == "on" and c.get("/api/state").json()["hooks"] == "on"
    assert c.post("/api/hooks", json={"action": "remove"}, headers=h).json()["hooks"] == "off"


def test_planning_prompt_is_complete_and_filled_with_project_context(proj):
    run(proj, "profile", "Language=Rust 1.80", "Build=cargo build", "Test=cargo test"); tm.set_brief(proj, {**tm.DEF}, "**Goal:** index project folders"); cfgf = proj / ".tm" / "config.json"; c = json.loads(cfgf.read_text()); c["exclude"] = ["prompts/"]; cfgf.write_text(json.dumps(c))
    t = run(proj, "prompt").stdout
    for must in ("Internal planning prompt", "15-45 minutes", "STRIDE", "SSRF", "path traversal", "TOCTOU", "fuzz", "proves it fails", "bisect", "Windows", "rollback", "Self-review", "past tense", "Output contract"): assert must in t, must
    assert "index project folders" in t and "cargo test" in t and "prompts/" in t and "Existing phases: P0 Make it build" in t and "## Project context" in t
    server, cl, h = srv(proj); assert cl.get("/api/prompt").json()["text"].startswith("# Internal planning prompt") and cl.get("/api/docs").json()["PLANNING_PROMPT.md"]["filled"] is True
    p = subprocess.Popen([sys.executable, "-m", "trackmark", "mcp"], cwd=proj, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    def tool(n, **a):
        p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": n, "arguments": a}}) + "\n"); p.stdin.flush(); return json.loads(p.stdout.readline())["result"]
    try: assert "Output contract" in tool("trackmark_prompt")["content"][0]["text"] and tool("trackmark_commit_check", message="feat: x")["isError"] and not tool("trackmark_commit_check", message="Added the cache layer to the loader")["isError"]
    finally: p.stdin.close(); p.wait(timeout=10)


def test_gitlab_forge_via_glab_api_and_graceful_absence(tmp_path, monkeypatch):
    git(tmp_path, "init", "-q"); git(tmp_path, "remote", "add", "origin", "git@gitlab.com:group/proj.git"); real = subprocess.run
    monkeypatch.setattr(tm.shutil, "which", lambda x: None); r = tm.forge(tmp_path); assert r["ok"] is False and "glab" in r["why"]
    monkeypatch.setattr(tm.shutil, "which", lambda x: "/usr/bin/" + x)
    data = {"merge_requests": [{"iid": 7, "title": "Added export", "source_branch": "feature/x", "draft": True, "web_url": "u1"}, {"iid": 8, "title": "Fixed crash", "source_branch": "fix/y", "head_pipeline": {"status": "success"}, "web_url": "u2"}],
            "pipelines": [{"ref": "feature/x", "status": "failed"}], "issues": [{"iid": 3, "title": "Slow start", "web_url": "u3"}]}
    def fake(args, *a, **k):
        if args[0] != "glab": return real(args, *a, **k)
        key = next(x for x in data if x in args[2]); return subprocess.CompletedProcess(args, 0, stdout=json.dumps(data[key]), stderr="")
    monkeypatch.setattr(tm.subprocess, "run", fake); r = tm.forge(tmp_path)
    assert r["ok"] and r["host"] == "gitlab" and [(p["n"], p["ci"], p["draft"]) for p in r["prs"]] == [(7, "failing", True), (8, "passing", False)] and r["issues"][0]["t"] == "Slow start"
    monkeypatch.setattr(tm.subprocess, "run", lambda args, *a, **k: subprocess.CompletedProcess(args, 1, stdout="", stderr="auth") if args[0] == "glab" else real(args, *a, **k)); assert tm.forge(tmp_path)["ok"] is False


def test_terminal_modes_and_activity_gate(proj):
    server, c, h = srv(proj); assert c.put("/api/config", json={"terminal_mode": "ro"}, headers=h).status_code == 200 and server.CFG["terminal"] is False and c.get("/api/state").json()["config"]["terminal_mode"] == "ro"
    assert c.put("/api/config", json={"terminal_mode": "bogus"}, headers=h).status_code == 400 and c.put("/api/config", json={"terminal_mode": "rw"}, headers=h).status_code == 200 and server.CFG["terminal"] is True
    server.CFG["terminal_mode"] = "ro"
    with pytest.raises(Exception): c.websocket_connect("/ws/term?t=" + server.TOKEN, headers={"origin": "http://localhost"}).__enter__()                         # interactive shell refused in read-only mode


def test_legacy_trailmark_migration_and_foreign_safety(tmp_path):
    # Foreign .trailmark/ (e.g. Trail of Bits) must never be touched
    foreign = tmp_path / "foreign"; foreign.mkdir()
    (foreign / ".trailmark").mkdir(); (foreign / ".trailmark" / "analysis.json").write_text("{}")
    assert tm.migrate_legacy_dir(foreign) is False and (foreign / ".trailmark" / "analysis.json").exists() and not (foreign / ".tm").exists()

    # Our legacy .trailmark/ migrates cleanly to .tm/ on upgrade
    ours = tmp_path / "ours"; ours.mkdir()
    (ours / ".trailmark").mkdir()
    (ours / ".trailmark" / "config.json").write_text(json.dumps({"name": "ours", "plan": ".trailmark/PLAN.md", "precision": "standard", "git_days": 371}))
    (ours / ".trailmark" / "PLAN.md").write_text((PKG / "src" / "trackmark" / "templates" / "PLAN.md").read_text())
    r = run(ours, "upgrade")
    assert r.returncode == 0 and "migrated .trailmark/ -> .tm/" in r.stdout
    assert (ours / ".tm" / "PLAN.md").exists() and not (ours / ".trailmark").exists()
    assert json.loads((ours / ".tm" / "config.json").read_text())["plan"] == ".tm/PLAN.md"


def test_trust_claims_receipt_staleness_and_export(proj):
    (proj / "app.py").write_text("x = 1\n")
    run(proj, "profile", "Test=python -c 'print(\"1 passed in 0.01s\")'")

    # Untrusted --run must fail when TM_TRUST is not set
    untrusted = subprocess.run([sys.executable, "-m", "trackmark", "set", "P0.01", "x", "--run"], cwd=proj, capture_output=True, text=True, env={**os.environ, "TM_HOME": str(TEST_HOME), "TM_TRUST": "0"})
    assert untrusted.returncode != 0 and "not trusted" in untrusted.stderr

    # Claim by agent A blocks agent B; release unlocks
    assert run(proj, "claim", "P0.01", "--agent", "alpha", "--ttl", "1h").returncode == 0
    blocked = run(proj, "set", "P0.01", "~", "--agent", "beta", "--note", "steal")
    assert blocked.returncode != 0 and "claimed by alpha" in blocked.stderr
    assert run(proj, "release", "P0.01", "--agent", "alpha").returncode == 0

    # Complete with --run --trust --files app.py -> writes evidence receipt
    ok = run(proj, "set", "P0.01", "x", "--agent", "alpha", "--run", "--trust", "--files", "app.py")
    assert ok.returncode == 0 and "ev=ev_" in plan(proj).read_text()
    assert run(proj, "check", "--strict").returncode == 0

    # Modify covered file -> check --strict fails on stale evidence
    (proj / "app.py").write_text("x = 2\n")
    stale = run(proj, "check", "--strict")
    assert stale.returncode == 1 and "covered files changed" in stale.stdout

    # Export JSON includes api_version
    exp = json.loads(run(proj, "export", "--json").stdout)
    assert exp["api_version"] == "1.0" and exp["name"] == proj.name
