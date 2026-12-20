"""TrackMark ASGI app (Starlette, run by uvicorn).
Design rule: the browser only READS prepared data. Heavy work (dependency parsing, layout, scans) happens in scripts and background threads;
the dashboard fetches small files (/api/state, MAP.json) and renders them."""
import asyncio, codecs, contextlib, datetime as dt, io, json, os, re, secrets, shlex, shutil, struct, subprocess, threading, time, types, urllib.parse
from pathlib import Path
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import HTMLResponse, JSONResponse, Response, StreamingResponse
from starlette.routing import Mount, Route, WebSocketRoute
from starlette.staticfiles import StaticFiles
from trackmark.core import detect
from trackmark.core import graph as G
from trackmark.core import mapgen
from trackmark.core import scope
from trackmark.core import commitrules
from trackmark import cli as tm
from trackmark.server.common import CachedStaticFiles, bounded_enqueue, healthz, render_html_shell
from trackmark.server import resources
from trackmark.server.guard import LocalGuard, new_tokens

HERE = Path(__file__).resolve().parent.parent / "web"
TOKENS = new_tokens(terminal=False)
TOKEN = TOKENS["control"]          # per-run secret: guards every write and the terminal
ROOT = CFG = None; EVERY = 0.7; SUBS = {}; TERMS = set(); RUNS = {}; SKIP = G.SKIP; _stack = {"t": 0, "v": None}; _dev = {"t": 0, "v": None}; MAPBUSY = [False]


def setup(root, cfg, every):
    global ROOT, CFG, EVERY; ROOT, CFG, EVERY = root, cfg, every


if os.environ.get("TM_DEV") or os.environ.get("TRACKMARK_DEV"): setup(*tm.root_cfg(), float(os.environ.get("TM_EVERY", 0.7)))


def page(control_token="", terminal_token=""):
    return render_html_shell(HERE, "dashboard.html", control_token, ("/assets/dashboard.js", "/assets/dashboard.css"),
                             extra={"__TERMINAL_TOKEN__": terminal_token})
def gsig(root=None):
    p_root = root or ROOT
    if not p_root: return ("", "", "")
    return (tm.git(p_root, "rev-parse", "HEAD"), tm.git(p_root, "status", "--porcelain"), tm.git(p_root, "for-each-ref", "--format=%(refname)%(objectname)"))
def save_cfg(root=None, cfg=None):
    p_root = root or ROOT
    c_cfg = cfg or CFG
    if p_root and c_cfg:
        (p_root / ".tm" / "config.json").write_text(json.dumps({k: c_cfg[k] for k in tm.DEF if k in c_cfg}, indent=2) + "\n", "utf-8")
def quiet(fn, *a):
    out = io.StringIO()
    with contextlib.redirect_stdout(out): fn(*a)
    return out.getvalue().strip()


async def push(kind, obj, project_root=None):
    m = f"event: {kind}\ndata: {json.dumps(obj, ensure_ascii=False)}\n\n"
    target_str = str(Path(project_root).resolve()).replace("\\", "/") if project_root else None
    for q, sub_path in list(SUBS.items()):
        if kind in ("html", "projects"):
            bounded_enqueue(q, m)
        elif target_str and sub_path and sub_path == target_str:
            bounded_enqueue(q, m)


def locked_sync(root=None, cfg=None):
    p_root = root or ROOT
    c_cfg = cfg or CFG
    if not p_root or not c_cfg: return
    try:
        with tm.lock(p_root): tm.sync(p_root, c_cfg)
    except SystemExit: pass  # lock busy or plan mid-edit: retry on the next tick


async def bg_map(force=False, root=None, cfg=None):
    """Background map build: scripts parse the codebase and write MAP.json; the browser never does."""
    p_root = root or ROOT
    c_cfg = cfg or CFG
    if not p_root or not c_cfg or MAPBUSY[0]: return
    MAPBUSY[0] = True
    try:
        if await asyncio.to_thread(mapgen.ensure, p_root, c_cfg, force): await push("map", tm.map_meta(p_root), project_root=p_root)
    except Exception as ex: print("[map] skipped:", ex, flush=True)
    finally: MAPBUSY[0] = False


async def watch():
    mt = lambda p: p.stat().st_mtime_ns if p.exists() else 0
    pg = HERE / "dashboard.html"; hm = mt(pg)
    gs = await asyncio.to_thread(gsig) if ROOT else None
    i = 0
    plan_mtimes = {}
    asyncio.create_task(bg_map())
    while True:
        await asyncio.sleep(EVERY); i += 1; gch = False
        tracked = {}
        if ROOT and CFG:
            tracked[str(ROOT.resolve()).replace("\\", "/")] = (ROOT, CFG)
        for sub_p in list(SUBS.values()):
            if sub_p and sub_p not in tracked:
                try:
                    p_dir = Path(sub_p)
                    c_file = p_dir / ".tm" / "config.json"
                    if c_file.exists():
                        tracked[sub_p] = (p_dir, {**tm.DEF, **json.loads(c_file.read_text("utf-8"))})
                except Exception: pass
        for p_key, (p_root, p_cfg) in tracked.items():
            plan_file = p_root / p_cfg["plan"]
            cur_mt = mt(plan_file)
            prev_mt = plan_mtimes.get(p_key)
            if prev_mt is not None and cur_mt != prev_mt:
                await asyncio.sleep(.05)
                try:
                    with tm.lock(p_root): tm.sync(p_root, p_cfg)
                    await push("state", await asyncio.to_thread(tm.state, p_root, p_cfg), project_root=p_root)
                    print(f"[watch] plan -> state patch for {p_root.name}", flush=True)
                except Exception: pass
            plan_mtimes[p_key] = cur_mt

        if mt(pg) != hm: hm = mt(pg); await push("html", page()); print("[watch] dashboard.html -> DOM patch", flush=True)
        if ROOT and CFG and i % 3 == 0:
            if (g := await asyncio.to_thread(gsig)) != gs:
                gs = g; gch = True; print("[watch] git -> state patch", flush=True)
                await push("state", await asyncio.to_thread(tm.state, ROOT, CFG), project_root=ROOT)
        if gch or i % max(1, int(60 / EVERY)) == 0: asyncio.create_task(bg_map())


def scan(root=None, cfg=None):
    """File tree for the Files tab. Honours user exclusions; long tails of tiny files collapse into one honest-area node."""
    p_root = root or ROOT
    c_cfg = cfg or CFG or {}
    ex = c_cfg.get("exclude", []); n = [0]
    def walk(p, rel):
        node = {"name": p.name or str(p), "children": []}
        try: es = sorted(os.scandir(p), key=lambda e: e.name.lower())
        except OSError: return node
        files = []
        for e in es:
            r = (rel + "/" + e.name).lstrip("/")
            if e.name in SKIP or scope.is_excluded(r, ex) or e.name.startswith(".env") or e.name.endswith((".pem", ".key", ".pfx", ".p12")) or e.name in ("id_rsa", "id_ed25519", "id_ecdsa"): continue
            if e.is_dir(follow_symlinks=False):
                c = walk(Path(e.path), r)
                if c["size"]: node["children"].append(c)
            elif e.is_file(follow_symlinks=False) and n[0] < 60000:
                n[0] += 1
                try: files.append({"name": e.name, "size": e.stat().st_size})
                except OSError: pass
        if len(files) > 160:
            files.sort(key=lambda f: -f["size"]); tail = files[150:]; files = files[:150] + [{"name": f"… {len(tail)} smaller files", "size": sum(f["size"] for f in tail), "agg": True}]
        node["children"] += files; node["size"] = sum(c["size"] for c in node["children"]); return node
    return walk(p_root, "")


# ---------------------------------------------------------------- read endpoints
def get_projects_summary():
    plist = tm.projects()
    out = []
    seen = set()
    for p in plist:
        d = Path(p["path"])
        if tm.is_temp_path(d): continue
        seen.add(str(d.resolve()))
        cfg_file = d / ".tm" / "config.json"
        if not cfg_file.exists(): continue
        p_port = p.get("port")
        has_dedicated_port = tm.is_port_in_use("127.0.0.1", p_port) if p_port else False
        slug = d.name.replace(" ", "-")
        try:
            c = {**tm.DEF, **json.loads(cfg_file.read_text("utf-8"))}
            plan_file = d / c["plan"]
            ph, _ = tm.parse(plan_file.read_text("utf-8")) if plan_file.exists() else ([], [])
            all_tasks = [t for phase in ph for t in phase["tasks"]]
            done_cnt = sum(1 for t in all_tasks if t["s"] == "done")
            wip_cnt = sum(1 for t in all_tasks if t["s"] == "wip")
            blocked_cnt = sum(1 for t in all_tasks if t["s"] == "blocked")
            tot = len(all_tasks)
            prof = tm.profile(d) if hasattr(tm, "profile") else {}
            git_b = tm.git(d, "rev-parse", "--abbrev-ref", "HEAD") if (d / ".git").exists() else ""
            tks = tm.get_tickets(d) if hasattr(tm, "get_tickets") else []
            tk_o = sum(1 for t in tks if t.get("status") in ("open", "wip"))
            tk_b = sum(1 for t in tks if t.get("sla_status") == "breached")
            out.append({
                "name": c.get("name", d.name),
                "path": str(d).replace("\\", "/"),
                "tasks": tot, "done": done_cnt, "wip": wip_cnt, "blocked": blocked_cnt,
                "pct": 100 * done_cnt // max(tot, 1), "phases": len(ph), "branch": git_b or "",
                "language": prof.get("Language", "") if prof else "",
                "tickets_open": tk_o, "tickets_breached": tk_b,
                "updated": p.get("at", ""),
                "is_current": (d.resolve() == ROOT.resolve()) if ROOT else False,
                "port": p_port if has_dedicated_port else None,
                "running": True,
                "url": f"http://127.0.0.1:{p_port}/" if (has_dedicated_port and p_port) else f"/{slug}",
                "slug": slug
            })
        except Exception:
            out.append({"name": p.get("name", d.name), "path": str(d).replace("\\", "/"), "tasks": 0, "done": 0, "wip": 0, "blocked": 0, "pct": 0, "phases": 0, "branch": "", "language": "", "tickets_open": 0, "tickets_breached": 0, "updated": p.get("at", ""), "is_current": False, "port": p_port if has_dedicated_port else None, "running": True, "url": f"http://127.0.0.1:{p_port}/" if (has_dedicated_port and p_port) else f"/{slug}", "slug": slug})
    if ROOT and not tm.is_temp_path(ROOT) and str(ROOT.resolve()) not in seen:
        try:
            c = CFG or {**tm.DEF}
            plan_file = ROOT / c["plan"]
            ph, _ = tm.parse(plan_file.read_text("utf-8")) if plan_file.exists() else ([], [])
            all_tasks = [t for phase in ph for t in phase["tasks"]]
            done_cnt = sum(1 for t in all_tasks if t["s"] == "done")
            wip_cnt = sum(1 for t in all_tasks if t["s"] == "wip")
            blocked_cnt = sum(1 for t in all_tasks if t["s"] == "blocked")
            tot = len(all_tasks)
            prof = tm.profile(ROOT) if hasattr(tm, "profile") else {}
            git_b = tm.git(ROOT, "rev-parse", "--abbrev-ref", "HEAD") if (ROOT / ".git").exists() else ""
            tks = tm.get_tickets(ROOT) if hasattr(tm, "get_tickets") else []
            tk_o = sum(1 for t in tks if t.get("status") in ("open", "wip"))
            tk_b = sum(1 for t in tks if t.get("sla_status") == "breached")
            out.insert(0, {
                "name": c.get("name", ROOT.name), "path": str(ROOT).replace("\\", "/"),
                "tasks": tot, "done": done_cnt, "wip": wip_cnt, "blocked": blocked_cnt,
                "pct": 100 * done_cnt // max(tot, 1), "phases": len(ph), "branch": git_b or "",
                "language": prof.get("Language", "") if prof else "",
                "tickets_open": tk_o, "tickets_breached": tk_b,
                "updated": dt.datetime.now().isoformat(timespec="seconds"),
                "is_current": True,
                "port": c.get("port", 8765),
                "running": True,
                "url": f"http://127.0.0.1:{c.get('port', 8765)}/",
                "slug": ROOT.name.replace(" ", "-")
            })
        except Exception: pass
    return out


def find_project_by_slug(slug):
    slug_clean = urllib.parse.unquote(str(slug)).strip().strip("/")
    if not slug_clean or slug_clean.lower() in ("api", "events", "ws", "vendor", "favicon.ico", "robots.txt", "projects"):
        return None
    slug_norm = slug_clean.lower().replace("-", " ").replace("_", " ")
    for p in tm.projects():
        p_path = Path(p["path"])
        if (p_path / ".tm" / "config.json").exists():
            cfg_name = p.get("name", "").lower()
            norm_cfg = cfg_name.replace("-", " ").replace("_", " ")
            if slug_norm == norm_cfg or slug_clean.lower() == p_path.name.lower():
                return p_path
    if ROOT:
        for candidate in [ROOT / slug_clean, ROOT.parent / slug_clean]:
            if (candidate / ".tm" / "config.json").exists():
                return candidate.resolve()
    return None


def resolve_project(r=None, slug_or_path=None):
    """Resolves (root, cfg) for a given request or slug/path, falling back to global (ROOT, CFG)."""
    target = slug_or_path
    if not target and r is not None:
        target = (
            r.query_params.get("p")
            or r.query_params.get("project")
            or r.headers.get("x-tm-project")
            or r.path_params.get("project_name")
        )
        if not target and "referer" in r.headers:
            try:
                p_url = urllib.parse.urlparse(r.headers.get("referer", ""))
                qs = urllib.parse.parse_qs(p_url.query)
                if "p" in qs: target = qs["p"][0]
                elif "project" in qs: target = qs["project"][0]
                else:
                    parts = [x for x in p_url.path.strip("/").split("/") if x and x not in ("p", "api", "events", "ws", "vendor", "projects")]
                    if parts: target = parts[0]
            except Exception: pass
    if target:
        try:
            req_path = None
            if Path(target).is_absolute() and (Path(target) / ".tm" / "config.json").exists():
                req_path = Path(target).resolve()
            else:
                req_path = find_project_by_slug(target)
            if req_path and (req_path / ".tm" / "config.json").exists():
                cfg_f = req_path / ".tm" / "config.json"
                c = {**tm.DEF, **json.loads(cfg_f.read_text("utf-8"))}
                return req_path, c
        except Exception: pass
    return ROOT, CFG


async def index(r):
    slug = r.path_params.get("project_name") or r.query_params.get("p") or r.query_params.get("project")
    if slug:
        if str(slug).lower() in ("favicon.ico", "robots.txt"):
            return Response(status_code=204)
        try:
            req_path, cfg = resolve_project(r, slug)
            if req_path and (req_path / ".tm" / "config.json").exists():
                global ROOT, CFG
                if ROOT is None or ROOT == req_path:
                    ROOT = req_path
                    CFG = cfg
                    _stack.update(t=0, v=None); _dev.update(t=0, v=None)
        except Exception: pass
    control_session = r.cookies.get("tm_control") == TOKEN
    control_token = TOKEN if control_session else ""
    terminal_token = TOKENS.get("terminal", "") if control_session else ""
    return HTMLResponse(page(control_token, terminal_token), headers={"Cache-Control": "no-store"})


async def api_projects(r): return JSONResponse(await asyncio.to_thread(get_projects_summary))


async def api_project_select(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    b = await r.json()
    req_path = Path(b.get("path", "")).resolve()
    cfg_file = req_path / ".tm" / "config.json"
    if not cfg_file.exists(): return JSONResponse({"error": f"not a trailmark project: {req_path}"}, 400)
    c = {**tm.DEF, **json.loads(cfg_file.read_text("utf-8"))}
    asyncio.create_task(bg_map(False, req_path, c))
    await push("state", await asyncio.to_thread(tm.state, req_path, c), project_root=req_path)
    await push("projects", await asyncio.to_thread(get_projects_summary))
    return JSONResponse({"ok": True, "path": str(req_path).replace("\\", "/"), "name": c.get("name", req_path.name)})


async def api_register(r):
    try: b = await r.json()
    except Exception: b = {}
    path_str = b.get("path") or r.query_params.get("path")
    name = b.get("name") or r.query_params.get("name")
    if not path_str: return JSONResponse({"error": "missing path"}, 400)
    p = Path(path_str).resolve()
    cfg_f = p / ".tm" / "config.json"
    if not cfg_f.exists(): return JSONResponse({"error": f"not a trailmark project: {p}"}, 400)
    try:
        tm.register(p, name or p.name)
        await push("projects", await asyncio.to_thread(get_projects_summary))
    except Exception as ex:
        return JSONResponse({"error": str(ex)}, 500)
    return JSONResponse({"ok": True, "slug": p.name.replace(" ", "-"), "path": str(p).replace("\\", "/")})
 
 
async def api_project_delete(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    b = await r.json()
    req_path = Path(b.get("path", "")).resolve()
    confirm = str(b.get("confirm", "")).strip()
    slug = str(b.get("slug", "")).strip()
    name = str(b.get("name", "")).strip()
    folder_slug = req_path.name.replace(" ", "-")
    valid_targets = {x for x in (slug, name, req_path.name, folder_slug) if x}
    if not confirm or confirm not in valid_targets:
        return JSONResponse({"error": "Confirmation input does not match project name slug"}, 400)
    tm_dir = req_path / ".tm"
    if not tm_dir.exists():
        return JSONResponse({"error": f"No .trailmark folder found at {req_path}"}, 400)
    try:
        shutil.rmtree(tm_dir)
    except Exception as ex:
        return JSONResponse({"error": f"Failed to delete .trailmark: {ex}"}, 500)
    await asyncio.to_thread(tm.unregister_project, req_path)
    global ROOT, CFG
    if ROOT and ROOT.resolve() == req_path.resolve():
        remaining = tm.projects()
        if remaining:
            new_root = Path(remaining[0]["path"]).resolve()
            cfg_file = new_root / ".tm" / "config.json"
            if cfg_file.exists():
                ROOT = new_root
                CFG = {**tm.DEF, **json.loads(cfg_file.read_text("utf-8"))}
                _stack.update(t=0, v=None); _dev.update(t=0, v=None)
            else:
                ROOT = None; CFG = None
        else:
            ROOT = None; CFG = None
    await push("projects", await asyncio.to_thread(get_projects_summary))
    return JSONResponse({"ok": True, "deleted": str(req_path)})

async def api_state(r):
    root, cfg = resolve_project(r)
    if not root or not cfg:
        return JSONResponse({"name": "No Project", "plan": "", "phases": [], "log": [], "tickets": [], "agents": [], "doneByDay": {}, "warn": [], "setup": {"brief": False, "stack": False, "first_task": False}, "config": {**tm.DEF, "tm": "trackmark"}})
    return JSONResponse(await asyncio.to_thread(tm.state, root, cfg))
async def api_resources(r):
    root, cfg = resolve_project(r)
    state_bytes = None
    if root and cfg:
        try: state_bytes = len(json.dumps(await asyncio.to_thread(tm.state, root, cfg)).encode("utf-8"))
        except Exception: state_bytes = None
    return JSONResponse(await asyncio.to_thread(resources.resources, root, state_bytes))


async def api_files(r):
    root, cfg = resolve_project(r)
    return JSONResponse(await asyncio.to_thread(scan, root, cfg))
async def api_history(r):
    root, cfg = resolve_project(r)
    if not root or not cfg: return JSONResponse([])
    return JSONResponse(await asyncio.to_thread(tm.history, root, cfg))
async def api_forge(r):
    root, _ = resolve_project(r)
    return JSONResponse(await asyncio.to_thread(tm.forge, root) if root else {})
async def api_runs(r): return JSONResponse({k: summary(x) for k, x in RUNS.items()})


async def api_graph(r):
    root, cfg = resolve_project(r)
    if not root or not cfg: return JSONResponse({"nodes": [], "edges": [], "langs": []})
    f = root / ".tm" / "MAP.json"
    if not f.exists(): await asyncio.to_thread(mapgen.ensure, root, cfg)
    return Response(f.read_bytes(), media_type="application/json")


async def api_stack(r):
    root, cfg = resolve_project(r)
    c = cfg or {**tm.DEF}; p_root = root or Path.cwd()
    if p_root == ROOT and (time.time() - _stack["t"] <= 20 and not r.query_params.get("fresh")):
        return JSONResponse(_stack["v"])
    res = await asyncio.to_thread(detect.detect, p_root, c.get("exclude", []))
    if p_root == ROOT: _stack.update(t=time.time(), v=res)
    return JSONResponse(res)


async def api_dev(r):
    root, cfg = resolve_project(r)
    c = cfg or {**tm.DEF}; p_root = root or Path.cwd()
    if p_root == ROOT and (time.time() - _dev["t"] <= 20 and not r.query_params.get("fresh")):
        return JSONResponse(_dev["v"])
    res = await asyncio.to_thread(detect.detect_dev, p_root, c.get("exclude", []))
    if p_root == ROOT: _dev.update(t=time.time(), v=res)
    return JSONResponse(res)


async def api_plan_at(r):
    root, cfg = resolve_project(r)
    rev = r.query_params.get("rev", "")
    if not re.fullmatch(r"[0-9a-f]{7,40}", rev): return JSONResponse({"error": "bad rev"}, 400)
    txt = await asyncio.to_thread(tm.git, root, "show", f"{rev}:{cfg['plan']}")
    return JSONResponse({"error": "not found"}, 404) if txt is None else JSONResponse({"phases": tm.parse(txt)[0], "rev": rev})


async def api_docs(r):
    root, _ = resolve_project(r)
    if not root: return JSONResponse({})
    d = root / ".tm" / "docs"; out = {}
    if d.exists():
        for p in sorted(d.glob("*.md"))[:25]: t = p.read_text("utf-8", "ignore")[:200_000]; out[p.name] = {"text": t, "filled": "<!-- TEMPLATE" not in t[:600]}
    tk_file = root / ".tm" / "TICKETS.md"
    if tk_file.exists() and "TICKETS.md" not in out:
        t = tk_file.read_text("utf-8", "ignore")[:200_000]
        out["TICKETS.md"] = {"text": t, "filled": "<!-- TEMPLATE" not in t[:600]}
    return JSONResponse(out)


async def api_log(r):
    root, cfg = resolve_project(r)
    lid = r.query_params.get("id", "")
    if not re.fullmatch(r"L-\d{1,8}", lid): return JSONResponse({"error": "bad id"}, 400)
    ph, log = tm.parse((root / cfg["plan"]).read_text("utf-8")); row = next((x for x in log if x.id == lid), None)
    if not row: return JSONResponse({"error": "not found"}, 404)
    dp = root / ".tm" / "logs" / f"{lid}.md"; m = re.match(r"(\S+) \[", row[2]); tid = m[1] if m else ""
    task = next(({"id": t["id"], "t": t["t"], "s": t["s"], "src": t["src"]} for p in ph for t in p["tasks"] if t["id"] == tid), None); commits = []
    if task:
        out = await asyncio.to_thread(tm.git, root, "log", "-n", "8", "--fixed-strings", f"--grep={tid}", "--pretty=format:%h|%ad|%an|%s", "--date=short")
        commits = [dict(zip("hdas", x.split("|", 3))) for x in (out or "").splitlines() if x.count("|") >= 3]
    return JSONResponse({"id": lid, "entry": {"t": row[0], "a": row[1], "s": row[2], "n": row[3], "lvl": row.level}, "detail": dp.read_text("utf-8", "ignore")[:100_000] if dp.exists() else "", "task": task, "commits": commits})


# ---------------------------------------------------------------- write endpoints (token + lock)
async def guarded(r, fn):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    root, cfg = resolve_project(r)
    try:
        with tm.lock(root): await fn(await r.json(), root, cfg)
    except SystemExit as e: return JSONResponse({"error": str(e)}, 400)
    except (ValueError, TypeError, KeyError) as e: return JSONResponse({"error": f"bad input: {e}"}, 400)
    await push("state", await asyncio.to_thread(tm.state, root, cfg), project_root=root); return JSONResponse({"ok": True})


async def api_cfg(r):
    root, cfg = resolve_project(r)
    if r.method == "PUT":
        if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
        b = await r.json()
        try:
            if "name" in b: cfg["name"] = str(b["name"])[:80]
            if "git_days" in b: cfg["git_days"] = max(7, min(3650, int(b["git_days"])))
            if "terminal" in b: cfg["terminal"] = b["terminal"] in (True, "true", "on", 1)
            if "terminal_mode" in b:
                if b["terminal_mode"] not in ("rw", "ro", "off"): raise ValueError("terminal_mode must be rw, ro or off")
                cfg["terminal_mode"] = b["terminal_mode"]; cfg["terminal"] = b["terminal_mode"] == "rw"
            if "term_max" in b: cfg["term_max"] = max(1, min(12, int(b["term_max"])))
            if "term_idle_min" in b: cfg["term_idle_min"] = max(1, min(1440, int(b["term_idle_min"])))
            if "rules" in b:
                rl = json.loads(b["rules"] or "[]") if isinstance(b["rules"], str) else b["rules"]
                if not isinstance(rl, list) or any(not isinstance(x, dict) or "from" not in x or "to" not in x for x in rl): raise ValueError("rules must be a JSON list of {from, to, why}")
                cfg["rules"] = rl
            if "exclude" in b:
                ex = b["exclude"].splitlines() if isinstance(b["exclude"], str) else b["exclude"]
                cfg["exclude"] = [str(x).strip().replace("\\", "/") for x in ex if str(x).strip() and ".." not in str(x).split("/")][:200]; _stack["t"] = 0
            if "agent_catalog" in b:
                cfg["agent_catalog"] = tm.normalize_catalog(b["agent_catalog"])
            if "commit_rules" in b:
                cfg["commit_rules"] = commitrules.normalize_rules(b["commit_rules"])
            if "scopes" in b:
                sc = b["scopes"].split(",") if isinstance(b["scopes"], str) else b["scopes"]
                cfg["scopes"] = [str(x).strip()[:40] for x in sc if str(x).strip()][:30]
            if "precision" in b and b["precision"] in ("concise", "standard", "detailed"):
                cfg["precision"] = b["precision"]
            if "progress" in b and b["progress"] in ("evidence", "strict", "lightweight"):
                cfg["progress"] = b["progress"]
            if "work_hours" in b:
                cfg["work_hours"] = max(1, min(24, int(b["work_hours"])))
            if "agent_voice" in b and isinstance(b["agent_voice"], dict):
                av = b["agent_voice"]
                cfg["agent_voice"] = {
                    "tone": str(av.get("tone", "direct"))[:32],
                    "voice": str(av.get("voice", "concise"))[:32],
                    "personality": str(av.get("personality", "pragmatic"))[:32],
                }
        except (TypeError, ValueError) as e: return JSONResponse({"error": str(e)}, 400)
        with tm.lock(root): save_cfg(root, cfg)
        await push("state", await asyncio.to_thread(tm.state, root, cfg), project_root=root); asyncio.create_task(bg_map(False, root, cfg))
    return JSONResponse({k: cfg[k] for k in ("name", "git_days", "port", "exclude", "terminal_mode", "commit_rules", "scopes", "precision", "progress", "work_hours", "agent_voice") if k in cfg})


async def api_profile(r):
    async def go(b, root, cfg):
        if str(b.get("Name", "")).strip(): cfg["name"] = str(b["Name"])[:80]; save_cfg(root, cfg)
        tm.set_profile(root, b)
        if str(b.get("Goal", "")).strip() and tm.setup_needs(root, (root / cfg["plan"]).read_text("utf-8"))["brief"]: tm.set_brief(root, cfg, "**Goal:** " + " ".join(str(b["Goal"]).split()))
    return await guarded(r, go)


async def api_brief(r):
    async def go(b, root, cfg): tm.set_brief(root, cfg, str(b["text"])[:20000])
    return await guarded(r, go)


async def api_milestone(r):
    async def go(b, root, cfg): tm.cmd_milestone(root, cfg, types.SimpleNamespace(arg=[str(b["name"]), str(b["due"]), str(b["phases"])]))
    return await guarded(r, go)


async def api_schedule_adjust(r):
    async def go(b, root, cfg):
        name = str(b.get("name", "")).strip()
        due = str(b.get("due", "")).strip() or None
        delta_days = int(b.get("delta_days", 0))
        f = root / cfg["plan"]
        md = f.read_bytes().decode("utf-8")
        md2 = tm.md_adjust_milestone(md, name, new_due=due, delta_days=delta_days)
        tm.wr(f, md2)
    return await guarded(r, go)



async def api_task(r):
    """Dashboard 'add task' - optionally inserted after an existing task; replicated into the plan markdown by the same script agents use."""
    async def go(b, root, cfg): quiet(tm.cmd_add, root, cfg, types.SimpleNamespace(cmd="add", arg=[str(b["phase"]), str(b["text"])], after=str(b.get("after", "")), est=str(b.get("est", "")), src="user", at=str(b.get("at", "")), agent="user"))
    return await guarded(r, go)


async def api_phase(r):
    async def go(b, root, cfg): quiet(tm.cmd_phase, root, cfg, types.SimpleNamespace(cmd="phase", arg=[str(b["id"]), str(b["title"])], exit_=str(b.get("exit", "")), est=str(b.get("est", "")), src="user", agent="user"))
    return await guarded(r, go)


async def api_task_state(r):
    async def go(b, root, cfg): quiet(tm.cmd_set, root, cfg, types.SimpleNamespace(set=[str(b["id"]), str(b["state"])], agent="user", note=str(b.get("note", "")), run=False, detail="", level=""))
    return await guarded(r, go)


async def api_prompt(r):
    root, cfg = resolve_project(r)
    return JSONResponse({"text": await asyncio.to_thread(tm.prompt_text, root, cfg)})


async def api_hooks(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    root, cfg = resolve_project(r)
    b = await r.json(); ok = await asyncio.to_thread(tm.hook_install, root, b.get("action") == "remove")
    await push("state", await asyncio.to_thread(tm.state, root, cfg), project_root=root); return JSONResponse({"ok": ok, "hooks": tm.hook_state(root)}, 200 if ok else 400)


async def api_agents(r):
    root, cfg = resolve_project(r)
    if not root: return JSONResponse(tm.default_catalog())
    if r.method == "GET":
        return JSONResponse({**tm.catalog_usage(tm.agent_catalog(cfg), {}), "metadata": tm.catalog_metadata()})
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    b = await r.json()
    data = b.get("catalog") if isinstance(b.get("catalog"), dict) else b
    def save():
        cat = tm.save_catalog(cfg, data)
        save_cfg(root, cfg)
        return cat
    with tm.lock(root): cat = await asyncio.to_thread(save)
    await push("state", await asyncio.to_thread(tm.state, root, cfg), project_root=root)
    return JSONResponse({"ok": True, "catalog": cat, "metadata": tm.catalog_metadata()})


async def api_tickets(r):
    root, _ = resolve_project(r)
    return JSONResponse(await asyncio.to_thread(tm.get_tickets, root) if root else [])


async def api_tickets_triage(r):
    root, _ = resolve_project(r)
    return JSONResponse(await asyncio.to_thread(tm.ticket_alerts, root) if root else tm.ticket_triage([]))


async def api_ticket_add(r):
    async def go(b, root, cfg):
        title = str(b.get("title", "")).strip()
        if not title: raise ValueError("ticket title required")
        known = {"title", "priority", "sla", "agent", "task", "category"}
        ctx = {k: v for k, v in b.items() if k not in known}
        tm.add_ticket(root, title, b.get("priority", "P2"), b.get("sla"), b.get("agent", "user"), b.get("task", ""), b.get("category", "bug"), **ctx)
    return await guarded(r, go)


async def api_ticket_update(r):
    async def go(b, root, cfg):
        tid = str(b.get("id", "")).strip()
        if not tid: raise ValueError("ticket id required")
        data = {k: v for k, v in b.items() if k not in ("id", "agent")}
        tm.update_ticket(root, tid, agent=b.get("agent", "user"), **data)
    return await guarded(r, go)


async def api_ticket_comment(r):
    async def go(b, root, cfg):
        tid = str(b.get("id", "")).strip(); text = str(b.get("text", b.get("note", ""))).strip()
        if not tid or not text: raise ValueError("ticket id and comment text required")
        tm.add_ticket_comment(root, tid, text, b.get("agent", "user"))
    return await guarded(r, go)


async def api_ticket_resolve(r):
    async def go(b, root, cfg):
        tid = str(b.get("id", "")).strip()
        note = str(b.get("note", "")).strip()
        if not note: raise ValueError("resolution evidence note required")
        pass_keys = ("root_cause", "fix", "verification", "risk", "report")
        tm.resolve_ticket(root, tid, note, b.get("task", ""), b.get("agent", "user"), **{k: b.get(k, "") for k in pass_keys})
    return await guarded(r, go)


async def api_ticket_state(r):
    async def go(b, root, cfg):
        tid = str(b.get("id", "")).strip()
        st = str(b.get("status", "")).strip()
        tm.set_ticket_status(root, tid, st, b.get("agent", "user"))
    return await guarded(r, go)


async def api_map_rebuild(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    root, cfg = resolve_project(r)
    asyncio.create_task(bg_map(True, root, cfg)); return JSONResponse({"ok": True})


def tm_cmd(root=None):
    p_root = root or ROOT
    try: return "uv run " + os.path.relpath(Path(tm.__file__).resolve(), p_root).replace("\\", "/")
    except ValueError: return "uv run " + str(Path(tm.__file__).resolve()).replace("\\", "/")


async def allowed(cmd, root=None, cfg=None):
    p_root = root or ROOT
    p_cfg = cfg or CFG or {}
    if cmd.startswith("git "): return True
    if cmd.startswith(tm_cmd(p_root) + " ") and cmd.split()[-1] not in ("mcp", "serve", "onboard"): return True
    ok = {v for k, v in tm.profile(p_root).items() if k in ("Build", "Test", "Lint", "Run") and v and v != "TODO"}
    st = _stack["v"] or await asyncio.to_thread(detect.detect, p_root, p_cfg.get("exclude", [])); return cmd in ok | set(st["commands"].values()) | {x["c"] for x in st["extra"]}


def summary(e): return {"cmd": e["cmd"], "state": e["state"], "code": e["code"], "ms": e["ms"], "tail": e["lines"][-160:], "t": e["t0"]}


def run_thread(cmd, loop, root=None):
    p_root = root or ROOT
    e = RUNS[cmd]; last = [0.0]
    def note(force=False):
        if force or time.time() - last[0] > .2:
            last[0] = time.time()
            if getattr(loop, "is_closed", lambda: False)(): return
            coro = push("run", summary(e), project_root=p_root)
            try: asyncio.run_coroutine_threadsafe(coro, loop)
            except Exception:
                try: coro.close()
                except Exception: pass  # a closed loop must never kill the run: state stays in RUNS and is served by /api/runs
    try:
        argv = shlex.split(cmd); argv[0] = shutil.which(argv[0]) or argv[0]
        p = subprocess.Popen(argv, cwd=p_root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", bufsize=1); e["p"] = p
        timer = threading.Timer(900, p.kill); timer.start()
        for line in p.stdout: e["lines"].append(line.rstrip("\r\n")[:400]); del e["lines"][:-400]; note()
        code = p.wait(); timer.cancel()
    except (OSError, ValueError) as ex: code = 127; e["lines"].append(str(ex))
    e.update(code=code, state="passed" if code == 0 else "failed", ms=int((time.time() - e["t0"]) * 1000)); note(True)


async def api_run(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    root, cfg = resolve_project(r)
    cmd = " ".join(str((await r.json()).get("cmd", "")).split())
    if not cmd or not await allowed(cmd, root, cfg): return JSONResponse({"error": "only project, git and TrackMark commands can run here"}, 400)
    if cmd.startswith("git commit"):
        try: av = shlex.split(cmd)
        except ValueError: av = []
        if "-m" in av and av.index("-m") + 1 < len(av):
            E, _ = commitrules.problems(av[av.index("-m") + 1], cfg.get("commit_rules"))
            if E: return JSONResponse({"error": "commit message rejected: " + " · ".join(E[:3])}, 400)
    if RUNS.get(cmd, {}).get("state") == "running": return JSONResponse({"error": "already running"}, 409)
    RUNS[cmd] = {"cmd": cmd, "state": "running", "code": None, "ms": 0, "lines": [], "t0": time.time()}
    threading.Thread(target=run_thread, args=(cmd, asyncio.get_running_loop(), root), daemon=True).start(); await push("run", summary(RUNS[cmd]), project_root=root); return JSONResponse({"ok": True})


async def api_run_stop(r):
    if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
    p = (RUNS.get(" ".join(str((await r.json()).get("cmd", "")).split())) or {}).get("p")
    if p: p.terminate()
    return JSONResponse({"ok": bool(p)})


async def events(r):
    slug = r.query_params.get("p") or r.query_params.get("project")
    if not slug and "referer" in r.headers:
        try:
            p_url = urllib.parse.urlparse(r.headers.get("referer", ""))
            qs = urllib.parse.parse_qs(p_url.query)
            if "p" in qs: slug = qs["p"][0]
            elif "project" in qs: slug = qs["project"][0]
            else:
                parts = [x for x in p_url.path.strip("/").split("/") if x and x not in ("p", "api", "events", "ws", "vendor", "projects")]
                if parts: slug = parts[0]
        except Exception: pass
    if slug:
        root, _ = resolve_project(r, slug)
    else:
        root = None
    sub_path = str(root.resolve()).replace("\\", "/") if root else None
    q = asyncio.Queue(maxsize=32)
    SUBS[q] = sub_path
    async def gen():
        try:
            yield "retry: 1000\n\n"
            while True:
                try: yield await asyncio.wait_for(q.get(), 15)
                except asyncio.TimeoutError: yield ": ka\n\n"
        finally: SUBS.pop(q, None)
    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-store"})


# ---------------------------------------------------------------- terminal (loopback only, token + same-origin, capped, idle timeout)
async def term_win(ws, root=None, cfg=None):
    try: from winpty import PtyProcess
    except ImportError: await ws.send_text("pywinpty missing - run through: uv run .tm/tool/trailmark.py serve\r\n"); return await ws.close()
    p_root = root or ROOT
    p = PtyProcess.spawn(os.environ.get("COMSPEC", "cmd.exe"), cwd=str(p_root), dimensions=(24, 80))
    async def pump():
        while p.isalive():
            d = await asyncio.to_thread(p.read, 4096)
            if d: await ws.send_text(d)
    t = asyncio.create_task(pump())
    try:
        while True:
            m = await asyncio.wait_for(ws.receive_text(), float((cfg or {}).get("term_idle_min", 30)) * 60)
            if m.startswith("\x01"): c, r_ = json.loads(m[1:]); p.setwinsize(r_, c)
            else: p.write(m)
    except Exception: pass
    finally:
        t.cancel(); TERMS.discard(ws)
        with contextlib.suppress(Exception): p.terminate(force=True)


async def term(ws):
    root, cfg = resolve_project(ws)
    c_cfg = cfg or CFG or {}
    tok_ok = ws.query_params.get("t") in (TOKEN, TOKENS.get("terminal")) or bool(TOKENS.get("terminal") and f"tm_terminal={TOKENS.get('terminal')}" in ws.headers.get("cookie", ""))
    ok = (c_cfg.get("terminal", False) and c_cfg.get("terminal_mode", "off") == "rw" and c_cfg.get("host", "127.0.0.1") in ("127.0.0.1", "localhost", "::1") and os.environ.get("TM_TERMINAL") != "0"
          and tok_ok and ws.headers.get("origin", "").split("//")[-1] == ws.headers.get("host"))
    project_key = str(root.resolve()) if root else ""
    active_for_project = sum(1 for session in TERMS if getattr(session, "tm_project", "") == project_key)
    if not ok or active_for_project >= int(c_cfg.get("term_max", 3)): return await ws.close(1008)
    ws.tm_project = project_key
    await ws.accept(); TERMS.add(ws)
    if os.name == "nt": return await term_win(ws, root, c_cfg)
    import fcntl, pty, signal, termios
    pid, fd = pty.fork()
    if pid == 0:
        os.chdir(root or ROOT); os.environ["TERM"] = "xterm-256color"; sh = os.environ.get("SHELL", "/bin/sh"); os.execvp(sh, [sh])
    loop, q, dec = asyncio.get_running_loop(), asyncio.Queue(), codecs.getincrementaldecoder("utf-8")("replace")
    def rd():
        try: q.put_nowait(os.read(fd, 65536))
        except OSError: q.put_nowait(b"")
    loop.add_reader(fd, rd)
    async def pump():
        while (d := await q.get()): await ws.send_text(dec.decode(d))
        await ws.close()
    t = asyncio.create_task(pump())
    try:
        while True:
            m = await asyncio.wait_for(ws.receive_text(), float(c_cfg.get("term_idle_min", 30)) * 60)  # idle sessions are closed
            if m.startswith("\x01"): c, r_ = json.loads(m[1:]); fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", r_, c, 0, 0))
            else: os.write(fd, m.encode())
    except Exception: pass
    finally:
        t.cancel(); loop.remove_reader(fd); TERMS.discard(ws)
        with contextlib.suppress(Exception): os.kill(pid, signal.SIGHUP); os.close(fd); os.waitpid(pid, 0)


@contextlib.asynccontextmanager
async def life(app):
    t = asyncio.create_task(watch()); yield; t.cancel()


def guarded_app(port: int, *, terminal: bool = True, extra_hosts: frozenset[str] = frozenset()):
    global TOKENS, TOKEN
    TOKENS = new_tokens(terminal=terminal)
    TOKEN = TOKENS["control"]
    return LocalGuard(app, port=port, tokens=TOKENS, terminal_prefix="/ws/term", extra_hosts=extra_hosts), TOKENS


app = Starlette(
    routes=[Route("/healthz", healthz), Route("/", index), Route("/api/projects", api_projects), Route("/api/project/select", api_project_select, methods=["POST"]),
            Route("/api/project/delete", api_project_delete, methods=["POST"]), Route("/api/register", api_register, methods=["POST", "GET"]),
            Route("/api/state", api_state), Route("/api/resources", api_resources), Route("/api/files", api_files), Route("/api/config", api_cfg, methods=["GET", "PUT"]), Route("/api/graph", api_graph), Route("/api/map/rebuild", api_map_rebuild, methods=["POST"]), Route("/api/prompt", api_prompt), Route("/api/hooks", api_hooks, methods=["POST"]),
            Route("/api/stack", api_stack), Route("/api/dev", api_dev), Route("/api/history", api_history), Route("/api/plan_at", api_plan_at), Route("/api/forge", api_forge), Route("/api/docs", api_docs), Route("/api/log", api_log),
            Route("/api/run", api_run, methods=["POST"]), Route("/api/run_stop", api_run_stop, methods=["POST"]), Route("/api/runs", api_runs), Route("/api/agents", api_agents, methods=["GET", "PUT"]),
            Route("/api/profile", api_profile, methods=["PUT"]), Route("/api/brief", api_brief, methods=["PUT"]), Route("/api/milestone", api_milestone, methods=["POST"]), Route("/api/schedule/adjust", api_schedule_adjust, methods=["POST"]),
            Route("/api/task", api_task, methods=["POST"]), Route("/api/phase", api_phase, methods=["POST"]), Route("/api/task_state", api_task_state, methods=["POST"]),
            Route("/api/tickets", api_tickets), Route("/api/tickets/triage", api_tickets_triage), Route("/api/ticket", api_ticket_add, methods=["POST"]), Route("/api/ticket/update", api_ticket_update, methods=["POST"]), Route("/api/ticket/comment", api_ticket_comment, methods=["POST"]), Route("/api/ticket/resolve", api_ticket_resolve, methods=["POST"]), Route("/api/ticket/state", api_ticket_state, methods=["POST"]),
            Route("/events", events), Mount("/assets", CachedStaticFiles(directory=HERE / "assets", cache_control="no-cache"), name="assets"), Mount("/vendor", CachedStaticFiles(directory=HERE / "vendor", cache_control="public, max-age=86400"), name="vendor"), WebSocketRoute("/ws/term", term),
            Route("/p/{project_name:path}", index), Route("/{project_name:path}", index)],
    middleware=[Middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "[::1]"])], lifespan=life)
