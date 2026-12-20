"""Argument parsing, command dispatch and the dashboard server launcher."""
from trackmark.core.mcp import *  # noqa: F401,F403


def cmd_init(a):
    d = Path(a.dir).resolve(); d.mkdir(parents=True, exist_ok=True)
    raw_scopes = getattr(a, "scopes", "") or ""
    scopes = [x.strip() for x in raw_scopes.split(",") if x.strip()] if raw_scopes.strip() else None
    cm = getattr(a, "commit_modules", "") or ""; no_cr = getattr(a, "no_commit_rules", False)
    cr = None
    if cm.strip() or no_cr:
        cr = {"enabled": not no_cr, **({"modules": [x.strip() for x in cm.split(",") if x.strip()]} if cm.strip() else {})}
    print("\n".join("  " + x for x in install_project(d, vendored=getattr(a, "vendor", False), scopes=scopes, commit_rules=cr)) + f"\nTrackMark ready in {d}\n  next: tm serve --open")


def serve(root, cfg, a, hub_view=False):
    try: import uvicorn
    except ImportError: sys.exit("serve needs the server extra:  pip install 'trackmark[server]'")
    sys.path.insert(0, str(HERE)); from trackmark.server import server

    host = getattr(a, "host", "") or cfg.get("host", "127.0.0.1")
    if host not in ("127.0.0.1", "localhost", "::1"):
        print(f"WARNING: binding to non-loopback host {host!r} exposes TrackMark on the network!", file=sys.stderr, flush=True)
    orig_port = cfg.get("port", 8765)
    target_port = a.port or orig_port
    has_plan = (root / cfg["plan"]).exists()
    proj_name = cfg.get("name", root.name)
    slug = root.name.replace(" ", "-")
    # The dashboard owns terminal activation. Mint the per-run terminal capability
    # up front; each project's persisted terminal_mode still defaults to off.
    term_on = True

    if not a.port and is_trackmark_server(host, target_port):
        hub = load_hub_info()
        if getattr(a, "terminal", False) and not hub.get("terminal_enabled", True):
            sys.exit("active TrackMark dashboard was not started with terminal support")
        ctrl = hub.get("control", "")
        if has_plan:
            try: register(root, proj_name, port=target_port)
            except OSError: pass
            notify_server_register(host, target_port, root, proj_name, token=ctrl)
        q = f"?token={ctrl}" if ctrl else ""
        url = f"http://{host}:{target_port}/{q}" if (hub_view or not has_plan) else f"http://{host}:{target_port}/{slug}{q}"
        print(f"Connected to active TrackMark dashboard on http://{host}:{target_port}/", flush=True)
        print(f"URL: {url}", flush=True)
        if a.open:
            import webbrowser
            threading.Timer(0.2, webbrowser.open, [url]).start()
        if not has_plan:
            return
        print("Connected to hub. Watching for plan updates... (Ctrl+C to disconnect)", flush=True)
        try:
            plan_file = root / cfg["plan"]
            last_mt = plan_file.stat().st_mtime_ns if plan_file.exists() else 0
            while True:
                time.sleep(1.0)
                cur_mt = plan_file.stat().st_mtime_ns if plan_file.exists() else 0
                if cur_mt != last_mt:
                    last_mt = cur_mt
                    print(f"[{dt.datetime.now().strftime('%H:%M:%S')}] Plan modified -> synced with dashboard", flush=True)
        except KeyboardInterrupt:
            print("\nDisconnected from TrackMark dashboard.", flush=True)
        return

    cfg = {**cfg, "terminal": cfg.get("terminal_mode", "off") == "rw"}
    server.setup(root, cfg, a.interval)
    port = find_available_port(host, target_port)
    if port != target_port:
        print(f"Notice: port {target_port} is busy; serving on port {port}", flush=True)
    try: register(root, proj_name, port=port)
    except OSError: pass
    guarded, tokens = server.guarded_app(port, terminal=term_on)
    try: save_hub_info(port, tokens)
    except OSError: pass
    url = f"http://{host}:{port}/?token={tokens['control']}"
    print(f"TrackMark dashboard: {url}  (plan: {root / cfg['plan']})", flush=True)
    if term_on:
        print(f"Interactive terminal enabled (CLI-only token, never persisted): {tokens['terminal']}", flush=True)
    if a.open: import webbrowser; threading.Timer(1.0, webbrowser.open, [url]).start()
    if a.dev:
        os.environ.update({"TM_DEV": "1", "TM_EVERY": str(a.interval)}); print("dev mode: server code hot-reloads", flush=True)
        return uvicorn.run("trackmark.server.server:app", host=host, port=port, reload=True, reload_dirs=[str(HERE)], log_level="warning")
    uvicorn.run(guarded, host=host, port=port, proxy_headers=False, log_level="warning")


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        try:
            if hasattr(stream, "reconfigure"):
                stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    COMMANDS = ["init", "open", "sync", "check", "status", "next", "set", "serve", "add", "phase", "milestone", "profile", "doctor", "context", "upgrade", "vendor", "onboard", "o", "mcp", "agents-sync", "projects", "scan", "onboarding", "log", "ingest", "seed", "map", "commit-check", "hooks", "prompt", "handoff", "ticket", "claim", "release", "export", "merge-driver", "archive", "log-rotate"]
    raw_argv = list(sys.argv[1:] if argv is None else argv)
    pos = [x for x in raw_argv if not x.startswith("-")]
    if any(x in ("-o", "--onboard") for x in raw_argv) and (not pos or pos[0] not in COMMANDS):
        raw_argv = ["onboard" if x in ("-o", "--onboard") else x for x in raw_argv]
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", nargs="?", default=None, choices=COMMANDS)
    ap.add_argument("arg", nargs="*"); ap.add_argument("-o", "--onboard", action="store_true", help="open the onboarding wizard"); ap.add_argument("--agent", default="agent"); ap.add_argument("--note", default="")
    ap.add_argument("--file", default=""); ap.add_argument("--commit", default="auto"); ap.add_argument("--src", default="agent"); ap.add_argument("--at", default=""); ap.add_argument("--detail", default=""); ap.add_argument("--level", default=""); ap.add_argument("--task", default=""); ap.add_argument("--priority", default=""); ap.add_argument("--category", default="bug"); ap.add_argument("--sla", default=""); ap.add_argument("--from", dest="from_agent", default=""); ap.add_argument("--to", dest="to_agent", default=""); ap.add_argument("--precision", default="standard"); ap.add_argument("--scopes", default="", help="init: comma-separated work scopes to generate starter phases for"); ap.add_argument("--commit-modules", default="", help="init: comma-separated commit rule modules to enforce"); ap.add_argument("--no-commit-rules", action="store_true", help="init: disable commit message rule checks"); ap.add_argument("--trust-checkboxes", action="store_true"); ap.add_argument("--ui", action="store_true", help="init: open the onboarding UI pre-filled with the project folder"); ap.add_argument("--headless", action="store_true", help="init: scaffold .tm/ without opening the onboarding UI"); ap.add_argument("--vendor", action="store_true", help="init: vendor a pinned copy of TrackMark into .tm/tool/"); ap.add_argument("--force", action="store_true"); ap.add_argument("--after", default=""); ap.add_argument("--dev", action="store_true", help="serve: hot-reload the Python server when its code changes"); ap.add_argument("--run", action="store_true"); ap.add_argument("--trust", action="store_true", help="set --run: trust and record the configured Test command"); ap.add_argument("--files", default="", help="set --run: comma-separated scope files for evidence receipt"); ap.add_argument("--ttl", default="2h", help="claim: lease duration (e.g. 30m, 2h)"); ap.add_argument("--since-handoff", action="store_true", help="context: only log entries since the last handoff"); ap.add_argument("--budget", action="store_true", help="context: print character and estimated token counts"); ap.add_argument("--keep", type=int, default=200, help="log-rotate: number of recent rows to keep"); ap.add_argument("--phase", default="", help="archive: phase ID to archive"); ap.add_argument("--mode", default="plan", choices=["plan", "tickets"], help="merge-driver: file type"); ap.add_argument("--schema", default="", choices=["", "state", "mcp"], help="export: print JSON Schema"); ap.add_argument("--strict", "--ci", dest="strict", action="store_true", help="check: fail on stale evidence or lint warnings"); ap.add_argument("--json", dest="as_json", action="store_true", help="export: emit JSON state"); ap.add_argument("--terminal", action="store_true", help="serve: enable the interactive web terminal for this session"); ap.add_argument("--host", default="", help="serve: bind host (default 127.0.0.1)"); ap.add_argument("--version", action="version", version=f"trackmark {VERSION}"); ap.add_argument("--exit", dest="exit_", default=""); ap.add_argument("--est", default=""); ap.add_argument("--port", type=int, default=0); ap.add_argument("--interval", type=float, default=0.7); ap.add_argument("--open", action="store_true")
    ap.add_argument("--description", default=None); ap.add_argument("--rationale", default=None); ap.add_argument("--reporter", default=None); ap.add_argument("--repro", default=None); ap.add_argument("--scope", default=None); ap.add_argument("--field", action="append", default=None); ap.add_argument("--root-cause", dest="root_cause", default=None); ap.add_argument("--verification", default=None); ap.add_argument("--risk", default=None); ap.add_argument("--report", default=None); ap.add_argument("--fix", default=None); ap.add_argument("--environment", default=None); ap.add_argument("--app-version", dest="version", default=None); ap.add_argument("--impact", default=None); ap.add_argument("--observed-at", dest="observed_at", default=None); ap.add_argument("--title", default=None)
    a = ap.parse_intermixed_args(raw_argv)  # positional text may follow options: log --level warn "note"
    if a.cmd == "open":
        a.cmd = "serve"
        a.open = True
    if Path(sys.argv[0]).stem.lower() == "trailmark":
        print("warning: `trailmark` is deprecated, use `trackmark` or `tm`", file=sys.stderr)
    if a.cmd == "merge-driver":
        if len(a.arg) < 3: sys.exit("usage: tm merge-driver <base> <ours> <theirs> [--mode plan|tickets]")
        from trackmark.core.mergedriver import run_merge_driver
        sys.exit(run_merge_driver(Path(a.arg[0]), Path(a.arg[1]), Path(a.arg[2]), mode=getattr(a, "mode", "plan")))
    if a.cmd == "projects": return print("\n".join(f"{x['name']}  {x['path']}" for x in projects()) or "no projects registered yet")
    if a.cmd == "init":
        if a.arg and a.arg[0] == "o":
            target = a.arg[1] if len(a.arg) > 1 else "."
            force_ui = True
        else:
            target = a.arg[0] if a.arg else "."
            force_ui = a.onboard or getattr(a, "ui", False)
        if not getattr(a, "headless", False) and (force_ui or (os.environ.get("TM_HEADLESS") != "1" and sys.stdin.isatty())):
            from trackmark.server import onboard; return onboard.serve(a.port or 8760, True, initial_path=target)
        a.dir = target; return cmd_init(a)
    if a.onboard or a.cmd in ("onboard", "o"):
        init_p = a.arg[0] if a.arg else ""
        from trackmark.server import onboard; return onboard.serve(a.port or 8760, True, initial_path=init_p)
    if a.cmd is None:
        a.open = True
        has_local = any((d / ".tm" / "config.json").exists() for d in [Path.cwd().resolve(), *Path.cwd().resolve().parents])
        if has_local:
            root, cfg = root_cfg()
        else:
            plist = projects()
            if plist:
                root = Path(plist[0]["path"])
                cfg = {**DEF, **json.loads((root / ".tm" / "config.json").read_text("utf-8"))}
            else:
                root, cfg = Path.cwd().resolve(), {**DEF, "name": "TrackMark Hub"}
        return serve(root, cfg, a, hub_view=True)
    if a.cmd == "serve" and not any((d / ".tm" / "config.json").exists() for d in [Path.cwd().resolve(), *Path.cwd().resolve().parents]):
        a.dir = "."; cmd_init(a); print("(first run: scaffolded TrackMark here - finish setup in the browser)")
    root, cfg = root_cfg()
    with (lock(root) if a.cmd in ("set", "add", "phase", "milestone", "profile", "sync", "onboarding", "log", "ingest", "seed") else contextlib.nullcontext()): return run(a, root, cfg)


def run(a, root, cfg):
    if a.cmd == "mcp": return mcp_serve(root)
    if a.cmd == "agents-sync": return print("\n".join(cmd_agents_sync(root)))
    if a.cmd == "commit-check": return cmd_commit_check(root, cfg, a)
    if a.cmd == "hooks": return cmd_hooks(root, cfg, a)
    if a.cmd == "prompt": return cmd_prompt(root, cfg, a)
    if a.cmd == "log": return cmd_log(root, cfg, a)
    if a.cmd == "ingest": return cmd_ingest(root, cfg, a)
    if a.cmd == "seed": return print(seed_into(root, cfg, a.precision, "trust" if a.trust_checkboxes else cfg.get("progress", "evidence"), scopes=cfg.get("scopes") or None))
    if a.cmd == "map": return cmd_map(root, cfg, a)
    if a.cmd == "scan": return cmd_scan(root)
    if a.cmd == "handoff": return cmd_handoff(root, cfg, a)
    if a.cmd == "ticket": return cmd_ticket(root, cfg, a)
    if a.cmd == "claim": return cmd_claim(root, cfg, a)
    if a.cmd == "release": return cmd_release(root, cfg, a)
    if a.cmd == "archive": return cmd_archive(root, cfg, a)
    if a.cmd == "log-rotate": return cmd_log_rotate(root, cfg, a)
    if a.cmd == "export":
        if getattr(a, "schema", ""):
            sf = HERE / "schemas" / f"{a.schema}.schema.json"
            return print(sf.read_text("utf-8"))
        st = state(root, cfg); st["api_version"] = "1.0"
        return print(json.dumps(st, indent=2, ensure_ascii=False))
    if a.cmd == "onboarding": return cmd_onboarding(root, cfg, a)
    if a.cmd == "context": return cmd_context(root, cfg, since_handoff=getattr(a, "since_handoff", False), budget=getattr(a, "budget", False))
    if a.cmd == "upgrade": return cmd_upgrade(root)
    if a.cmd == "vendor": return cmd_vendor(root)
    if a.cmd == "doctor": sys.exit(0 if cmd_doctor(root, cfg) else 1)
    if a.cmd == "add": return cmd_add(root, cfg, a)
    if a.cmd == "phase": return cmd_phase(root, cfg, a)
    if a.cmd == "milestone": return cmd_milestone(root, cfg, a)
    if a.cmd == "profile":
        kv = dict(x.split("=", 1) for x in a.arg if "=" in x); bad = [k for k in kv if k not in PKEYS]
        if not kv or bad: sys.exit(f"usage: profile Key=value ...   keys: {PKEYS}" + (f"   unknown: {bad}" if bad else ""))
        return set_profile(root, kv)
    if a.cmd == "set":
        if len(a.arg) != 2: sys.exit("usage: set ID x|~|!|o --agent A --note TEXT")
        a.set = a.arg; return cmd_set(root, cfg, a)
    if a.cmd == "serve": return serve(root, cfg, a)
    md, md2 = sync(root, cfg, write=a.cmd == "sync"); ph, log = parse(md2)
    if a.cmd == "check":
        w = lint(ph, log); [print("warn:", x) for x in w]
        stale_err = []
        ev_root = root / ".tm" / "evidence"
        if ev_root.is_dir():
            from trackmark.core import receipt
            for t in [x for p in ph for x in p["tasks"] if x["s"] == "done"]:
                td = ev_root / t["id"]
                if td.is_dir():
                    recs = sorted(td.glob("ev_*.json"), key=lambda p_: p_.stat().st_mtime)
                    if recs:
                        rec = json.loads(recs[-1].read_text("utf-8"))
                        ok_r, why_r = receipt.may_complete(rec, root)
                        if not ok_r: stale_err.append(f"{t['id']}: {why_r}")
        for se in stale_err: print("evidence:", se)
        print("in sync" if md == md2 else "OUT OF SYNC - run: tm sync")
        if stale_err and getattr(a, "strict", False): sys.exit(1)
        sys.exit(1 if md != md2 else 5 if (w or stale_err) else 0)
    if a.cmd == "status": print(table(ph, "\n"))
    elif a.cmd == "next":
        al = [t for p in ph for t in p["tasks"]]; n = int(a.arg[0]) if a.arg else 5
        for t in ([x for x in al if x["s"] == "wip"] + ready(al))[:n]: print(f"{t['id']}  [{t['s']}]  {t['t']}")
    else: print(table(ph, "\n").splitlines()[-1])
