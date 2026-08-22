"""Minimal MCP stdio server: typed tools that make malformed plan writes impossible."""
from trackmark.core.commands import *  # noqa: F401,F403


_S = {"type": "string"}


MCP_TOOLS = [  # name, description, properties, required, argv builder
    ("trackmark_context", "Token-lean session primer: brief, profile, current phase, in-progress/ready tasks, last log row, forecast, warnings. Call first.", {}, [], lambda a: ["context"]),
    ("trackmark_next", "List in-progress and ready (dependencies met) tasks.", {"n": {"type": "integer"}}, [], lambda a: ["next", str(a.get("n", 5))]),
    ("trackmark_set", "Change a task state: '~' start, '!' block, 'o' reset, 'x' done. For x pass run=true to run the project's Test command as evidence (refused if it fails) or give a note.",
     {"id": _S, "state": {"type": "string", "enum": ["x", "~", "!", "o"]}, "agent": _S, "note": _S, "run": {"type": "boolean"}}, ["id", "state"],
     lambda a: ["set", a["id"], a["state"], "--agent", a.get("agent", "agent"), "--note", a.get("note", "")] + (["--run"] if a.get("run") else [])),
    ("trackmark_add", "Add a task to a phase (ID allocated automatically). Optional dependencies and estimate.", {"phase": _S, "text": _S, "after": _S, "est": _S}, ["phase", "text"],
     lambda a: ["add", a["phase"], a["text"]] + (["--after", a["after"]] if a.get("after") else []) + (["--est", a["est"]] if a.get("est") else [])),
    ("trackmark_phase", "Create a phase with measurable exit criteria.", {"id": _S, "title": _S, "exit": _S, "est": _S}, ["id", "title"], lambda a: ["phase", a["id"], a["title"], "--exit", a.get("exit", ""), "--est", a.get("est", "")]),
    ("trackmark_milestone", "Add a release milestone (YYYY-MM-DD) covering phases like P0,P1.", {"name": _S, "due": _S, "phases": _S, "note": _S}, ["name", "due", "phases"], lambda a: ["milestone", a["name"], a["due"], a["phases"]] + ([a["note"]] if a.get("note") else [])),
    ("trackmark_doctor", "Verify the whole setup; every failure includes its fix.", {}, [], lambda a: ["doctor"]),
    ("trackmark_profile", "Set project profile keys (Language, Build, Test, Lint, Run, Rules, Vocabulary, Caveats).", {k: _S for k in PKEYS}, [], lambda a: ["profile"] + [f"{k}={v}" for k, v in a.items()]),
    ("trackmark_onboarding_done", "Finish the one-time onboarding (requires the BRIEF to be written).", {}, [], lambda a: ["onboarding", "done"]),
    ("trackmark_log", "Write a log entry with a level (info/ok/warn/error) and optional long detail (shown expandable on the dashboard).", {"note": _S, "task": _S, "level": {"type": "string", "enum": ["info", "ok", "warn", "error"]}, "agent": _S, "detail": _S}, ["note"],
     lambda a: ["log", "--agent", a.get("agent", "agent"), "--level", a.get("level", ""), "--task", a.get("task", ""), "--detail", a.get("detail", ""), a["note"]]),
    ("trackmark_ingest", "Turn the filled .tm/docs templates (brief, implementation plan, release plan) into dashboard data. Idempotent.", {"trust_checkboxes": {"type": "boolean"}}, [], lambda a: ["ingest"] + (["--trust-checkboxes"] if a.get("trust_checkboxes") else [])),
    ("trackmark_map", "Rebuild the dependency map file (.tm/MAP.json) after structural changes or edits to map.overrides.json.", {"force": {"type": "boolean"}}, [], lambda a: ["map"] + (["--force"] if a.get("force") else [])),
    ("trackmark_commit_check", "Check a commit message against the project's rules (past tense, specific, no process/tooling vocabulary) BEFORE committing. Returns the exact problems.", {"message": _S}, ["message"], lambda a: ["commit-check", a["message"]]),
    ("trackmark_prompt", "Return the internal planning prompt with this project's context filled in.", {}, [], lambda a: ["prompt"])]


def mcp_call(name, args):
    spec = next((t for t in MCP_TOOLS if t[0] == name), None)
    if not spec: return {"content": [{"type": "text", "text": f"unknown tool {name}"}], "isError": True}
    out, err, code = io.StringIO(), io.StringIO(), 0
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err): __import__("trackmark.core.cli", fromlist=["main"]).main(spec[4](args))
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
        if isinstance(e.code, str): err.write(e.code)
    except Exception as e: code = 1; err.write(f"{type(e).__name__}: {e}")
    return {"content": [{"type": "text", "text": (out.getvalue() + err.getvalue()).strip() or "ok"}], "isError": bool(code)}


def mcp_serve(root):
    """Minimal MCP server over stdio (newline-delimited JSON-RPC): typed tools make malformed plan writes impossible."""
    os.chdir(root)
    for line in sys.stdin:
        try: req = json.loads(line)
        except ValueError: continue
        rid, m, pr = req.get("id"), req.get("method", ""), req.get("params") or {}
        if m == "initialize": res = {"protocolVersion": pr.get("protocolVersion", "2024-11-05"), "capabilities": {"tools": {}}, "serverInfo": {"name": "trackmark", "version": VERSION}}
        elif m == "tools/list": res = {"tools": [{"name": n, "description": d, "inputSchema": {"type": "object", "properties": p, "required": rq}} for n, d, p, rq, _ in MCP_TOOLS]}
        elif m == "tools/call": res = mcp_call(pr.get("name", ""), pr.get("arguments") or {})
        elif m == "ping": res = {}
        elif rid is None: continue
        else: sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": f"method not found: {m}"}}) + "\n"); sys.stdout.flush(); continue
        if rid is not None: sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": rid, "result": res}) + "\n"); sys.stdout.flush()
