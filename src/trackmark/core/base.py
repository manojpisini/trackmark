"""Shared constants, the plan-line grammar, config discovery, the cross-process lock and atomic writes."""
import argparse, contextlib, datetime as dt, difflib, hashlib, json, os, re, io, math, random, shlex, shutil, socket, subprocess, sys, threading, time
from pathlib import Path
from trackmark.core import scope


HERE = Path(__file__).resolve().parent.parent   # the tool directory (trackmark, templates/, vendor/, ...)
ENTRY = HERE / "cli.py"


ST = {" ": "open", "x": "done", "~": "wip", "!": "blocked"}


TASK = re.compile(r"^\s*- \[([ x~!])\] \*\*([A-Za-z][\w-]*\.\d+)\*\* (.+)$")


AFTER = re.compile(r"\s*\(after:\s*([\w.,\s-]+)\)")


EST = re.compile(r"\s*\(est:\s*([\d.]+)\s*([mhd])\)")


SRC = re.compile(r"\s*\(src:\s*(\w+)\)")


LV = {"done": "ok", "wip": "info", "blocked": "warn", "open": "info", "note": "info"}


class Row(list):
    """One log row [time, agent, subject, note] (a plain list, so old unpacking works) plus its stable ID and level."""
    id = ""; level = ""; commit = ""


PHASE = re.compile(r"^### (\S+) [·—–-] (.+)$")


EXIT = re.compile(r"^> \*\*Exit:\*\* (.*?)(?: · \*\*Est:\*\* (.*))?$")


from trackmark._version import __version__ as VERSION


DEF = {"commit_rules": {}, "scopes": [], "agent_catalog": {}, "agent_voice": {"tone": "direct", "voice": "concise", "personality": "pragmatic"}, "terminal_mode": "off", "exclude": [], "precision": "standard", "progress": "evidence", "docs": [], "mode": "existing", "onboarding": False, "rules": [], "work_hours": 6, "terminal": False, "term_idle_min": 30, "term_max": 6, "name": "project", "plan": ".tm/PLAN.md", "host": "127.0.0.1", "port": 8765, "git_days": 371}


def tm_home():
    if os.environ.get("TM_HOME"): return Path(os.environ["TM_HOME"])
    if os.environ.get("TRACKMARK_HOME"): return Path(os.environ["TRACKMARK_HOME"])
    return Path.home() / ".tm"


def root_cfg():
    p = Path.cwd().resolve()
    for d in [p, *p.parents]:
        f = d / ".tm" / "config.json"
        if f.exists():
            return d, {**DEF, **json.loads(f.read_text("utf-8"))}
        old_f = d / ".trailmark" / "config.json"
        if old_f.exists():
            try:
                old_d = json.loads(old_f.read_text("utf-8"))
                if "plan" in old_d and ("precision" in old_d or "git_days" in old_d or (d / ".trailmark" / "version.json").exists()):
                    return d, {**DEF, **old_d}
            except Exception: pass
    sys.exit("no .tm/config.json here or above - run: tm init")


def git(root, *a):
    try:
        r = subprocess.run(["git", *a], cwd=root, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=10)
        return r.stdout if r.returncode == 0 else None
    except Exception:
        return None


PKEYS = ["Name", "Language", "Build", "Test", "Lint", "Run", "Rules", "Vocabulary", "Caveats"]


@contextlib.contextmanager
def lock(root, timeout=None):
    """Cross-process plan lock (O_EXCL lockfile). A holder that crashed >30 s ago is treated as stale. Not reentrant: lock once, at the top."""
    f = root / ".tm" / "lock"; f.parent.mkdir(exist_ok=True); t0 = time.time(); timeout = timeout or float(os.environ.get("TM_LOCK_TIMEOUT") or os.environ.get("TRACKMARK_LOCK_TIMEOUT") or 10)
    while True:
        try: fd = os.open(f, os.O_CREAT | os.O_EXCL | os.O_WRONLY); os.write(fd, str(os.getpid()).encode()); os.close(fd); break
        except (FileExistsError, PermissionError):
            try:
                if time.time() - f.stat().st_mtime > 30: f.unlink(); continue
            except (FileNotFoundError, PermissionError): continue
            if time.time() - t0 > timeout: sys.exit("plan is locked by another writer (.tm/lock) - retry in a moment")
            time.sleep(0.05)
    try: yield
    finally:
        with contextlib.suppress(FileNotFoundError, PermissionError): f.unlink()


def wr(path, text):  # atomic: a crash or concurrent reader never sees a half-written plan
    tmp = path.with_name(path.name + ".tmp"); tmp.write_bytes(text.encode("utf-8")); os.replace(tmp, path)


SLA_DEFAULTS = {"P0": "4h", "P1": "24h", "P2": "72h", "P3": "7d"}


def _rel(path, start):
    try: return os.path.relpath(path, start).replace("\\", "/")
    except ValueError: return str(Path(path).resolve()).replace("\\", "/")


def is_port_in_use(host, port):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind((host, int(port)))
        s.close()
        return False
    except OSError:
        return True


def find_available_port(host, start_port, max_tries=100):
    for p in range(int(start_port), int(start_port) + max_tries):
        if not is_port_in_use(host, p):
            return p
    return int(start_port)


def _restrict_owner_only(path: Path):
    try:
        if os.name == "nt":
            user = os.environ.get("USERNAME")
            if user:
                subprocess.run(["icacls", str(path), "/inheritance:r", "/grant:r", f"{user}:(R,W)"], capture_output=True, timeout=5)
        else:
            os.chmod(path, 0o600)
    except Exception:
        pass


def save_hub_info(port: int, tokens: dict):
    """Persist session metadata and view/control tokens, never the terminal token."""
    f = tm_home() / "hub.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    data = {"port": int(port), "pid": os.getpid(), "view": tokens.get("view", ""), "control": tokens.get("control", ""), "terminal_enabled": bool(tokens.get("terminal"))}
    wr(f, json.dumps(data, indent=2) + "\n")
    _restrict_owner_only(f)


def load_hub_info() -> dict:
    f = tm_home() / "hub.json"
    try:
        return json.loads(f.read_text("utf-8")) if f.exists() else {}
    except Exception:
        return {}


def is_trailmark_server(host, port):
    try:
        import urllib.request
        req = urllib.request.Request(f"http://{host}:{port}/healthz", headers={"User-Agent": "trackmark-cli"})
        with urllib.request.urlopen(req, timeout=0.8) as resp:
            return resp.status == 200
    except Exception:
        pass
    return False


is_trackmark_server = is_trailmark_server


def notify_server_register(host, port, root, name, token=None):
    try:
        import urllib.request
        tok = token or load_hub_info().get("control", "")
        payload = json.dumps({"path": str(root.resolve()), "name": name}).encode("utf-8")
        hdrs = {"Content-Type": "application/json", "User-Agent": "trackmark-cli"}
        if tok: hdrs["X-TM-Token"] = tok
        req = urllib.request.Request(f"http://{host}:{port}/api/register", data=payload, headers=hdrs, method="POST")
        with urllib.request.urlopen(req, timeout=1.2) as resp:
            return resp.status == 200
    except Exception:
        return False


def is_temp_path(p):
    if os.environ.get("TM_HOME") or os.environ.get("TRACKMARK_HOME"): return False
    p_str = str(p).lower().replace("\\", "/")
    return any(x in p_str for x in ("/temp/", "/tmp/", "appdata/local/temp", "/var/folders/"))
