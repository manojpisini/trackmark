"""TrackMark onboarding: a standalone app (run from your TrackMark checkout) that installs TrackMark into any project folder - or creates a new one.
Independent of the dashboard. Every write needs the per-run token."""
import asyncio, os, re, secrets, socket, string, subprocess, sys
from pathlib import Path
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import HTMLResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles
from trackmark.core import detect
from trackmark import cli as tm
from trackmark.server.common import CachedStaticFiles, healthz, render_html_shell
from trackmark.server.guard import LocalGuard, new_tokens

HERE = Path(__file__).resolve().parent.parent / "web"
TOKENS = new_tokens(terminal=False)
TOKEN = TOKENS["control"]
MARK = ("go.mod", "Cargo.toml", "pyproject.toml", "package.json", "pom.xml", "mix.exs", "Package.swift", "build.zig", "CMakeLists.txt", "Makefile", ".git")
PICK = "import tkinter as tk\nfrom tkinter import filedialog\nr=tk.Tk();r.withdraw();r.attributes('-topmost',True)\nprint(filedialog.askdirectory(title='Select folder') or '')"


def chk(p):
    d = Path(str(p)).expanduser().resolve()
    if not d.is_dir(): raise ValueError(f"not a folder: {p}")
    return d


def browse(b):
    if not b.get("path"):
        roots = [f"{c}:\\" for c in string.ascii_uppercase if os.path.exists(f"{c}:\\")] if os.name == "nt" else [str(Path.home()), "/"]
        return {"path": "", "parent": "", "dirs": [{"n": r, "p": r, "hit": False} for r in roots], "markers": []}
    d = chk(b["path"])
    try: kids = sorted((x for x in d.iterdir() if x.is_dir() and not x.name.startswith(".")), key=lambda x: x.name.lower())
    except OSError as e: raise ValueError(str(e))
    return {"path": str(d), "parent": str(d.parent) if d.parent != d else "", "markers": [m for m in MARK if (d / m).exists()],
            "dirs": [{"n": k.name, "p": str(k), "hit": any((k / m).exists() for m in MARK[:6])} for k in kids[:600]]}


def pick(_):  # native folder dialog in a child process (Tk must own its main thread; works on Windows/macOS/Linux desktops)
    try: r = subprocess.run([sys.executable, "-c", PICK], capture_output=True, text=True, timeout=300); return {"path": r.stdout.strip()}
    except Exception as e: raise ValueError(f"no native dialog available ({e}); use the folder browser instead")


def do_create(b):
    parent = chk(b["parent"]); name = str(b.get("name", "")).strip()
    if not re.fullmatch(r"[\w][\w. -]{0,60}", name): raise ValueError("project name: letters, digits, space, . _ - (max 60 characters)")
    d = parent / name
    if d.exists() and any(x.name != ".git" for x in d.iterdir()): raise ValueError(f"{d} already exists and is not empty - choose 'existing folder' instead")
    d.mkdir(parents=True, exist_ok=True)
    if b.get("git", True):
        try: subprocess.run(["git", "init", "-q"], cwd=d, capture_output=True, timeout=20)
        except Exception: pass
    return {"path": str(d)}


def do_detect(b): return detect.detect(chk(b["path"]), b.get("exclude", []))
def do_top(b): return detect.top_entries(chk(b["path"]), b.get("exclude", []))


def do_goal(b):
    d = chk(b["path"]); f = str(b.get("file", ""))
    if not (d / f).is_file() or ".." in Path(f).parts: raise ValueError("file not found in the project")
    return {"goal": detect.goal_hint(d, [{"path": f, "kind": "brief"}])}


def do_interpret(b):
    d = chk(b["path"]); found = {x["path"]: x for x in detect.find_docs(d, b.get("exclude", []))}; docs = [found[p] for p in b.get("docs", []) if p in found]
    sc = b.get("scopes") if isinstance(b.get("scopes"), list) else []
    it = detect.interpret(d, docs, b.get("precision", "standard"), scopes=sc); it["phases"] = [{**p, "tasks": p["tasks"][:6], "more": max(0, len(p["tasks"]) - 6)} for p in it["phases"][:12]]; return it


def do_options(b):
    from trackmark.core import commitrules
    return {"scopes": detect.scope_catalog(), "rule_modules": commitrules.RULE_MODULES}


def do_install(b):
    d = chk(b["path"]); found = {x["path"]: x for x in detect.find_docs(d, b.get("exclude", []))}; docs = [found[p] for p in b.get("docs", []) if p in found]
    bf = b.get("brief_file", "")
    if bf in found: docs = [found[bf]] + [x for x in docs if x["path"] != bf]
    prof = {k: str(b.get("profile", {}).get(k, "")) for k in tm.PKEYS}; prof["Name"] = b.get("name") or d.name
    ex = [str(x).strip().replace("\\", "/") for x in b.get("exclude", []) if str(x).strip() and ".." not in str(x).split("/")][:200]
    sc = b.get("scopes") if isinstance(b.get("scopes"), list) else None
    cr = b.get("commit_rules") if isinstance(b.get("commit_rules"), dict) else None
    rep = tm.install_project(d, b.get("name") or None, b.get("goal", ""), prof, bool(b.get("gitignore", True)), bool(b.get("agents_files", True)), "new" if b.get("mode") == "new" else "existing", docs,
                             ex, b.get("precision", "standard") if b.get("precision") in ("outline", "standard", "fine") else "standard", b.get("progress", "evidence") if b.get("progress") in ("evidence", "trust", "none") else "evidence", bool(b.get("seed", False)), bf, hooks=bool(b.get("hooks", True)), target_date=str(b.get("target_date", "") or "").strip(),
                             scopes=sc, commit_rules=cr)
    return {"ok": True, "path": str(d), "report": rep, "cmd": "uv run .tm/tool/trailmark.py serve --open"}


def do_launch(b):
    d = chk(b["path"]); tool = d / ".tm" / "tool" / "cli.py"
    kw = {"creationflags": 0x208} if os.name == "nt" else {"start_new_session": True}
    slug = d.name.replace(" ", "-")
    hub = tm.load_hub_info()
    ctrl = hub.get("control", "")
    q = f"?token={ctrl}" if ctrl else ""
    if tm.is_trackmark_server("127.0.0.1", 8765):
        tm.register(d, d.name, port=8765)
        tm.notify_server_register("127.0.0.1", 8765, d, d.name, token=ctrl)
        url = f"http://127.0.0.1:8765/{slug}{q}"
        import webbrowser; webbrowser.open(url)
        return {"url": url}
    cmd = [sys.executable, str(tool), "serve", "--open"] if tool.exists() else [sys.executable, "-m", "trackmark", "serve", "--open"]
    subprocess.Popen(cmd, cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **kw)
    return {"url": f"http://127.0.0.1:8765/{slug}"}


def route(fn):
    async def h(r):
        if r.headers.get("x-tm-token") != TOKEN: return JSONResponse({"error": "forbidden"}, 403)
        try: return JSONResponse(await asyncio.to_thread(fn, await r.json()))
        except (ValueError, OSError, KeyError) as e: return JSONResponse({"error": str(e)}, 400)
        except SystemExit as e: return JSONResponse({"error": str(e)}, 400)
    return h


INIT_PATH = ""


async def index(r):
    import html as _html
    init_p = str(r.query_params.get("path") or INIT_PATH or "")
    page = render_html_shell(
        HERE, "onboard.html", TOKEN, ("/assets/onboard.js", "/assets/onboard.css"),
        extra={"__INIT_PATH__": _html.escape(init_p, quote=True)},
    )
    return HTMLResponse(page, headers={"Cache-Control": "no-store"})
API = {"browse": browse, "pick": pick, "create": do_create, "detect": do_detect, "top": do_top, "goal": do_goal, "options": do_options, "interpret": do_interpret, "install": do_install, "launch": do_launch, "projects": lambda b: tm.projects()}


def serve(port, open_=True, initial_path=""):
    import uvicorn
    global INIT_PATH, TOKENS, TOKEN
    INIT_PATH = str(Path(initial_path).resolve()) if initial_path else ""
    orig_port = int(port)
    port = tm.find_available_port("127.0.0.1", orig_port)
    if port != orig_port:
        print(f"Notice: port {orig_port} is busy; serving on port {port}", flush=True)
    TOKENS = new_tokens(terminal=False)
    TOKEN = TOKENS["control"]
    app = Starlette(
        routes=[Route("/healthz", healthz), Route("/", index), Mount("/assets", CachedStaticFiles(directory=HERE / "assets", cache_control="no-cache"), name="assets")]
        + [Route(f"/api/{k}", route(f), methods=["POST"]) for k, f in API.items()],
        middleware=[Middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "[::1]"])],
    )
    guarded = LocalGuard(app, port=port, tokens=TOKENS)
    url = f"http://127.0.0.1:{port}/?token={TOKEN}"; print(f"TrackMark onboarding: {url}   (Ctrl+C to stop)", flush=True)
    if open_: import threading, webbrowser; threading.Timer(1.0, webbrowser.open, [url]).start()
    uvicorn.run(guarded, host="127.0.0.1", port=port, proxy_headers=False, log_level="warning")
