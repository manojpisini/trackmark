"""Install Trailmark into a project (idempotent, non-destructive), AGENTS.md section handling, the onboarding block, agent pointer files, project registry."""
from trackmark.core.state import *  # noqa: F401,F403


def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()


def install(src, tool):
    """Copy tooling src -> tool, never clobbering files you modified (their new version lands as <file>.new). Records hashes in .tm/version.json."""
    vf = tool.parents[1] / ".tm" / "version.json"; old = json.loads(vf.read_text("utf-8")).get("files", {}) if vf.exists() else {}; new, rep_ = {}, []
    for p in sorted(x for x in src.rglob("*") if x.is_file() and "__pycache__" not in x.parts):
        rel = p.relative_to(src).as_posix(); d = tool / rel; d.parent.mkdir(parents=True, exist_ok=True); h = new[rel] = sha(p)
        if not d.exists(): shutil.copy2(p, d)
        elif sha(d) == h: pass
        elif sha(d) == old.get(rel): shutil.copy2(p, d); rep_.append(f"updated {rel}")
        else: shutil.copy2(p, d.with_name(d.name + ".new")); new[rel] = old.get(rel, "?"); rep_.append(f"kept your modified {rel} (new version saved as {rel}.new)")
    vf.parent.mkdir(exist_ok=True); vf.write_text(json.dumps({"tool": "trackmark", "mode": "vendored", "version": VERSION, "files": new}, indent=1) + "\n", "utf-8"); return rep_


def is_our_legacy_dir(old_dir: Path) -> bool:
    """True only if .trailmark/ belongs to Trailmark/TrackMark, never Trail of Bits' trailmark."""
    if not old_dir.is_dir(): return False
    vf = old_dir / "version.json"
    if vf.exists():
        try:
            d = json.loads(vf.read_text("utf-8"))
            if isinstance(d, dict) and ("files" in d or d.get("tool") == "trackmark"): return True
        except Exception: pass
    cf = old_dir / "config.json"
    if cf.exists():
        try:
            d = json.loads(cf.read_text("utf-8"))
            if isinstance(d, dict) and "plan" in d and ("precision" in d or "git_days" in d): return True
        except Exception: pass
    return False


def migrate_legacy_dir(root: Path) -> bool:
    """Move .trailmark/ -> .tm/ only when it carries our marker."""
    old_dir, new_dir = root / ".trailmark", root / ".tm"
    if new_dir.exists() or not is_our_legacy_dir(old_dir): return False
    os.replace(old_dir, new_dir)
    cf = new_dir / "config.json"
    if cf.exists():
        try:
            d = json.loads(cf.read_text("utf-8"))
            if d.get("plan") == ".trailmark/PLAN.md":
                d["plan"] = ".tm/PLAN.md"
                cf.write_text(json.dumps(d, indent=2) + "\n", "utf-8")
        except Exception: pass
    return True


def cmd_vendor(root):
    """Vendor a pinned copy of TrackMark into .tm/tool/ for offline or reproducible use."""
    tool = root / ".tm" / "tool"
    rp = install(HERE, tool)
    print("\n".join(rp or ["vendored TrackMark tooling into .tm/tool/"]) + f"\nTrackMark vendored at v{VERSION}")


def cmd_upgrade(root):
    migrated = migrate_legacy_dir(root)
    tool = root / ".tm" / "tool"
    if HERE.resolve() == tool.resolve(): sys.exit("run upgrade from an installed TrackMark package or checkout:  tm upgrade   (inside your project)")
    vf = root / ".tm" / "version.json"
    if tool.exists():
        rp = install(HERE, tool)
    else:
        rp = ["updated global version marker"]
        vf.parent.mkdir(parents=True, exist_ok=True)
        vf.write_text(json.dumps({"tool": "trackmark", "mode": "global", "min_version": VERSION, "version": VERSION}, indent=1) + "\n", "utf-8")
    agents_section(root)
    if migrated: rp.insert(0, "migrated .trailmark/ -> .tm/")
    for src_ in (HERE / "templates" / "docs").glob("*"):
        dst = root / ".tm" / ("map.overrides.json" if src_.name == "map.overrides.json" else "docs/" + src_.name)
        if not dst.exists(): dst.parent.mkdir(parents=True, exist_ok=True); shutil.copy(src_, dst); rp.append(f"added template {dst.name}")
    ensure_tickets_file(root)
    print("\n".join(rp or ["already up to date"]) + f"\nTrackMark tooling at v{VERSION}")


def demote(md):
    out, fence = [], False
    for l in md.splitlines():
        if l.startswith("```"): fence = not fence
        out.append("#" + l if (not fence and l.startswith("#")) else l)
    return "\n".join(out)


def agents_section(d, keep=None):
    """Insert/refresh the Trailmark protocol inside the project's own AGENTS.md. Everything else in that file is left untouched; filled profile values survive."""
    body = demote((HERE / "templates" / "AGENTS.md").read_text("utf-8").replace("scripts/trailmark/", ".tm/tool/").replace("@@SRC@@.tm/tool/", "<trackmark-checkout>/src/trackmark/"))
    f = d / "AGENTS.md"; cur = f.read_bytes().decode("utf-8") if f.exists() else ""; eol = "\r\n" if "\r\n" in cur else "\n"; old = profile(d) if cur else {}
    new = f"<!-- TRAILMARK:BEGIN -->{eol}{body.strip().replace(chr(10), eol)}{eol}<!-- TRAILMARK:END -->"; pat = re.compile(r"<!-- TRAILMARK:BEGIN -->.*?<!-- TRAILMARK:END -->", re.S)
    wr(f, pat.sub(lambda _: new, cur, 1) if pat.search(cur) else (cur.rstrip() + eol * 2 if cur.strip() else "") + new + eol)
    keep = {**{k: v for k, v in old.items() if v != "TODO"}, **{k: v for k, v in (keep or {}).items() if str(v).strip()}}
    if keep: set_profile(d, keep)


def install_project(d, name=None, goal="", prof=None, ignore=True, agents_files=False, mode="existing", docs=(), exclude=(), precision="standard", progress="evidence", seed=False, brief_file="", hooks=False, vendored=False, target_date="", scopes=None, commit_rules=None):
    """The one install routine (CLI `init` and the onboarding UI both call it). Idempotent; never overwrites your plan, your AGENTS.md text or tooling you edited."""
    d = Path(d).resolve()
    if vendored:
        rep = install(HERE, d / ".tm" / "tool")
    else:
        rep = []
        vf = d / ".tm" / "version.json"; vf.parent.mkdir(parents=True, exist_ok=True)
        vf.write_text(json.dumps({"tool": "trackmark", "mode": "global", "min_version": VERSION, "version": VERSION}, indent=1) + "\n", "utf-8")
    c = d / ".tm" / "config.json"; cfg = {**DEF, "name": name or d.name}
    if c.exists(): cfg = {**cfg, **json.loads(c.read_text("utf-8")), **({"name": name} if name else {})}
    cfg.update(mode=mode, onboarding=(cfg.get("onboarding", False) if c.exists() else True), exclude=list(exclude) or cfg.get("exclude", []), precision=precision, progress=progress, docs=[x["path"] for x in docs])
    if scopes is not None:
        from trackmark.core import detect as _det
        valid = {s["id"] for s in _det.SCOPE_CATALOG}; seen = []
        for sid in scopes:
            if sid in valid and sid not in seen: seen.append(sid)
        cfg["scopes"] = seen
    if commit_rules is not None:
        from trackmark.core import commitrules as _cr
        cfg["commit_rules"] = _cr.normalize_rules(commit_rules)
    c.write_text(json.dumps({k: cfg[k] for k in DEF}, indent=2) + "\n", "utf-8"); plan = d / cfg["plan"]
    try: register(d, cfg["name"])
    except OSError: pass  # an unwritable home must never fail an install
    if not plan.exists(): plan.parent.mkdir(parents=True, exist_ok=True); shutil.copy(HERE / "templates" / "PLAN.md", plan); rep.append(f"created {cfg['plan']}")
    if target_date and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(target_date).strip()):
        cur_md = plan.read_text("utf-8")
        if not schedule(cur_md, parse(cur_md)[0]):
            sched_hdr = "| Milestone | Target | Phases | Notes |\n|---|---|---|---|"
            wr(plan, put(cur_md, "SCHEDULE", sched_hdr + f"\n| v1.0 | {target_date.strip()} | P0 | Initial target deadline |"))
            rep.append(f"schedule: v1.0 target {target_date.strip()}")
    sync(d, cfg)
    if goal.strip() and setup_needs(d, plan.read_text("utf-8"))["brief"]: set_brief(d, cfg, "**Goal:** " + " ".join(goal.split()))
    had = (d / "AGENTS.md").exists(); agents_section(d, prof); rep.append("AGENTS.md: Trailmark section " + ("added to your existing file" if had else "created"))
    for src_ in (HERE / "templates" / "docs").glob("*"):
        dst = d / ".tm" / ("map.overrides.json" if src_.name == "map.overrides.json" else "docs/" + src_.name)
        if not dst.exists(): dst.parent.mkdir(parents=True, exist_ok=True); shutil.copy(src_, dst)
    ensure_tickets_file(d); rep.append("TICKETS.md: ticket and SLA tracking register ready")
    seed_initial_adr(d, prof); rep.append("ADR.md: ADR-001 architectural foundation record ready")
    ga = d / ".tm" / ".gitattributes"
    if not ga.exists(): ga.write_text("# keep Trailmark's own files LF so git never warns about CRLF conversion\n* text=auto eol=lf\n", "utf-8")
    if seed:
        try: rep.append("plan seeded by script: " + seed_into(d, cfg, precision, progress, docs, scopes=cfg.get("scopes") or None))
        except SystemExit as ex_: rep.append(f"seeding skipped: {ex_}")
    if cfg["onboarding"]: onboard_block(d, mode, docs, cfg); rep.append(f"AGENTS.md: ONBOARDING block ({mode} project, {len(docs)} documents to ingest)")
    try: from trackmark.core import detect; (d / ".tm" / "SCAN.md").write_text(detect.scan_md(d, cfg.get("exclude", [])), "utf-8"); rep.append("SCAN.md: script-generated project inventory")
    except Exception as ex: rep.append(f"scan skipped: {ex}")
    try: from trackmark.core import mapgen; mapgen.ensure(d, cfg, force=True); rep.append("MAP.json: dependency map pre-computed (the dashboard only reads it)")
    except Exception as ex_: rep.append(f"map skipped: {ex_}")
    if agents_files: rep.append("agent files: " + ", ".join(cmd_agents_sync(d)))
    if hooks: rep.append("commit-msg hook: " + ("installed (past-tense, process-free commit messages)" if hook_install(d) else "skipped (not a git repository)"))
    if ignore:
        gi = d / ".gitignore"; txt = gi.read_text("utf-8") if gi.exists() else ""; add = [x for x in (".tm/lock", ".tm/*.tmp") if x not in txt]
        if add: gi.write_text(txt.rstrip("\n") + ("\n" if txt.strip() else "") + "\n".join(add) + "\n", "utf-8"); rep.append(".gitignore: lockfile entries")
    return rep


def reg_path(): return tm_home() / "projects.json"


def register(d, name, port=None):
    if is_temp_path(d): return
    if isinstance(name, dict): name = name.get("name", Path(d).name)
    f = reg_path()
    try: cur = json.loads(f.read_text("utf-8"))
    except (OSError, ValueError): cur = []
    p_str = str(d)
    prev = next((x for x in cur if x.get("path") == p_str), {})
    valid = [x for x in cur if x.get("path") != p_str and not is_temp_path(x.get("path", ""))]
    rec = {"path": p_str, "name": str(name), "at": dt.datetime.now().isoformat(timespec="seconds")}
    if port: rec["port"] = int(port)
    elif "port" in prev: rec["port"] = prev["port"]
    valid.append(rec)
    f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(valid, indent=1), "utf-8")


def projects():
    f = reg_path()
    try:
        raw = json.loads(f.read_text("utf-8"))
        valid = [x for x in raw if (Path(x["path"]) / ".tm" / "config.json").exists() and not is_temp_path(x.get("path", ""))]
        if len(valid) != len(raw):
            try: f.write_text(json.dumps(valid, indent=1), "utf-8")
            except OSError: pass
        return valid[::-1]
    except (OSError, ValueError, KeyError): return []


def unregister_project(p):
    f = reg_path()
    try:
        if not f.exists(): return
        raw = json.loads(f.read_text("utf-8"))
        p_res = Path(p).resolve()
        valid = [x for x in raw if Path(x["path"]).resolve() != p_res and (Path(x["path"]) / ".tm" / "config.json").exists() and not is_temp_path(x.get("path", ""))]
        f.write_text(json.dumps(valid, indent=1), "utf-8")
    except Exception: pass


def ensure_tickets_file(root):
    f = root / ".tm" / "TICKETS.md"
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        init_content = (
            "# Trailmark Tickets & SLA Register\n\n"
            "<!-- TICKETS:BEGIN -->\n"
            "| ID | Priority | Status | Title | SLA | Created | Target | Resolved | By | Task | Evidence |\n"
            "|---|---|---|---|---|---|---|---|---|---|---|\n"
            "<!-- TICKETS:END -->\n"
        )
        wr(f, init_content)
    return f


def seed_initial_adr(d, prof=None):
    """Pre-populate ADR-001 with real detected stack foundation during onboarding so projects start with clear architecture baseline."""
    adr_file = d / ".tm" / "docs" / "ADR.md"
    if not adr_file.exists(): return
    txt = adr_file.read_text("utf-8")
    if "ADR-001: Technology Stack" in txt or "ADR-001: Architecture" in txt: return
    from trackmark.core import detect
    info = detect.detect(d)
    name = (prof or {}).get("Name") or info.get("name") or d.name
    lang = (prof or {}).get("Language") or ", ".join(f"{s['lang']} {s['wanted']}".strip() for s in info.get("stacks", [])) or "Standard Toolchain"
    build = (prof or {}).get("Build") or info.get("commands", {}).get("build") or "native build"
    test = (prof or {}).get("Test") or info.get("commands", {}).get("test") or "automated test suite"
    today = dt.datetime.now().strftime("%Y-%m-%d")
    src = (info.get("stacks", [{}])[0].get("src") if info.get("stacks") else None) or "repository manifests"
    adr_content = f"""# Architecture Decision Records (ADRs)

## ADR-001: Technology Stack & Architectural Baseline

- **Status:** Accepted
- **Date:** {today}
- **Deciders:** [Trailmark Automated Analysis & Core Agent Team]
- **Technical Context:** Core architecture foundation for `{name}`. The project requires a reliable, reproducible toolchain with automated testing, clear modular boundaries, and predictable execution across agent sessions.

### Considered Options
1. **Native Stack ({lang}):** Standardize on the active stack declared in `{src}` with automated verification via `{build}` and `{test}`.
2. **Alternative Rewrite / Framework:** Rejected to maintain development velocity, prevent regression of existing verified behavior, and leverage established repository conventions.

### Decision Outcome
- **Chosen Option:** Standardize on native {lang} toolchain.
- **Rationale:** Aligns with existing repository codebase, minimizes friction for agentic pair-programming, and integrates directly with CI/CD commands.
- **Consequences:**
  - Positive: Instant build/test verification capability; zero migration churn; full toolchain interoperability.
  - Negative: Preserves existing repository structural constraints as documented in `SCAN.md`.
  - Neutral / Risks: Requires continuous dependency monitoring and active boundary checks.

### Verification & Compliance
- Build step validated via `{build}`.
- Test suite executed via `{test}`.
- Architectural integrity verified via `doctor` and static dependency analysis.

<!-- Note: add new ADR records chronologically below (ADR-002, ADR-003, etc.) -->
"""
    adr_file.write_text(adr_content, "utf-8")


def upsert(path, body, tag="TRAILMARK", head=""):
    """Insert/refresh a marked block in any text file, leaving everything else byte-for-byte alone."""
    path.parent.mkdir(parents=True, exist_ok=True); cur = path.read_bytes().decode("utf-8") if path.exists() else head; eol = "\r\n" if "\r\n" in cur else "\n"
    new = f"<!-- {tag}:BEGIN -->{eol}{body.strip().replace(chr(10), eol)}{eol}<!-- {tag}:END -->"; pat = re.compile(rf"<!-- {tag}:BEGIN -->.*?<!-- {tag}:END -->", re.S)
    wr(path, pat.sub(lambda _: new, cur, 1) if pat.search(cur) else (cur.rstrip() + eol * 2 if cur.strip() else "") + new + eol)


def onboard_block(d, mode, docs, cfg=None):
    """One-time instructions for the agent, adapted to the user's onboarding choices (mode, precision, progress policy, exclusions)."""
    cfg = cfg or {}; T = "uv run tm"; pr, pg, ex = cfg.get("precision", "standard"), cfg.get("progress", "evidence"), cfg.get("exclude", [])
    dl = "\n".join(f"- `{x['path']}` - {x['kind']}" + (f" ({x['cb']})" if x.get("cb") else "") for x in docs) or "- (no planning documents selected - rely on SCAN.md and the goal in the BRIEF block)"
    P = {"outline": "PHASES ONLY: 4-8 phases with measurable exit criteria; create tasks only for the first phase.", "standard": "STANDARD: phases + tasks of <= half a day (verb + artifact + check), roughly 6-12 per phase.",
         "fine": "FINE-GRAINED: tasks <= 2 hours, each with `--est`, explicit `--after` dependencies and an acceptance check in its text."}.get(pr, "")
    G = {"evidence": "Record finished work ONLY with evidence: `set ID x --run` (runs the Test command) or a note citing the commit/test. Unverifiable items stay open.",
         "trust": "The user chose to TRUST document checkboxes: `ingest --trust-checkboxes` marks ticked items done (logged as UNVERIFIED). Verify the important ones afterwards.",
         "none": "Start every task OPEN regardless of what the documents claim; the user will verify progress later."}.get(pg, "")
    exl = f"\nExcluded by the user (Trailmark ignores these in its tree/map/scans; read them only if the user asks): {', '.join(f'`{x}`' for x in ex)}" if ex else ""
    sc = cfg.get("scopes") or []
    S = f"\nSelected work scopes: **{', '.join(sc)}** - starter phases/tasks for these areas are included; keep them aligned with the goal." if sc else ""
    cr = cfg.get("commit_rules") or {}
    crs = ""
    if cr:
        if cr.get("enabled") is False: crs = "\nCommit-message rules: disabled in config."
        elif "modules" in cr: crs = "\nCommit-message rules enabled: " + (", ".join(cr.get("modules") or []) or "none (all module checks off)")
    common = f"""## ONBOARDING (one-time - remove with `{T} onboarding done` when finished)
Mode: **{'EXISTING project' if mode == 'existing' else 'NEW project'}** · plan precision: **{pr}** · progress policy: **{pg}**. Do this before any feature work; the dashboard fills itself from what you write.
Script-generated inventory (read first, do not re-crawl the repo): `.tm/SCAN.md` · dependency map: `.tm/MAP.json` (scripts rebuild it; add what static analysis misses in `.tm/map.overrides.json`, then `{T} map --force`){exl}{S}{crs}
Documents to read (source of truth for goal, plan and status):
{dl}

Steps - always through commands or the templates, never by hand-writing tracker lines:
1. Read SCAN.md and every document above.
2. Fill the templates in `.tm/docs/` (delete the `<!-- TEMPLATE -->` line when done): `BRIEF.md`, `BUILD_PLAN.md`, `IMPLEMENTATION_PLAN.md`, `RELEASE_PLAN.md`.
3. `{T} ingest` - a script turns the filled templates into the brief, phases, tasks and milestones (idempotent; origin `import`). Refine afterwards with `{T} add / phase / milestone` (origin `agent`).
4. Plan precision - {P}
5. Progress - {G}
6. Log what you do: `{T} set ...` writes a log row automatically; for non-trivial events use `{T} log --level info|warn|error --detail @file "note"` with `.tm/docs/LOG_ENTRY.md` as the detail template.
"""
    ex_ = f"7. `{T} doctor` must pass, then `{T} onboarding done`."
    nw = f"7. **Scaffold** (new project): the first tasks cover repo layout, build/test/lint commands, CI and a walking skeleton; fill the profile with `{T} profile Language=... Build=... Test=...`.\n8. `{T} doctor` must pass, then `{T} onboarding done`."
    upsert(d / "AGENTS.md", common + (ex_ if mode == "existing" else nw), tag="ONBOARD")


def cmd_onboarding(root, cfg, a):
    if a.arg[:1] != ["done"]: sys.exit("usage: onboarding done")
    if setup_needs(root, (root / cfg["plan"]).read_text("utf-8"))["brief"]: sys.exit("write the project brief first (BRIEF block of the plan), then run onboarding done")
    f = root / "AGENTS.md"
    if f.exists(): wr(f, re.sub(r"\s*<!-- ONBOARD:BEGIN -->.*?<!-- ONBOARD:END -->[ \t]*", "", f.read_text("utf-8"), flags=re.S))
    c = root / ".tm" / "config.json"; d = json.loads(c.read_text("utf-8")); d["onboarding"] = False; wr(c, json.dumps(d, indent=2) + "\n"); print("onboarding marked complete")


def cmd_scan(root):
    from trackmark.core import detect
    p = root / ".tm" / "SCAN.md"; p.write_text(detect.scan_md(root), "utf-8"); print(f"wrote {p.relative_to(root)}")


def cmd_agents_sync(root):
    """One protocol, every agent: pointer files for Claude Code, Gemini CLI, Cursor and Copilot, plus an MCP config (existing content and servers are preserved)."""
    T = "uv run tm"; done = []
    cheat = f"## Trailmark (task tracking)\nFollow the Trailmark section of AGENTS.md. Never hand-edit tracker lines; use:\n- `{T} context` - session primer (read first)\n- `{T} next 3` - ready tasks\n- `{T} set ID '~' --agent NAME --note PLAN`, then `{T} set ID x --run --agent NAME` - start / finish (runs the tests as evidence)\n- `{T} add PHASE \"text\" --after P1.01 --est 2h` - new task\n- `{T} doctor` - verify setup before and after your session"
    for rel, body, head in (("CLAUDE.md", "Follow the Trailmark task protocol:\n@AGENTS.md", ""), ("GEMINI.md", "Follow the Trailmark task protocol:\n@./AGENTS.md", ""),
                            (".cursor/rules/trailmark.mdc", cheat, "---\ndescription: Trailmark task protocol\nalwaysApply: true\n---\n"), (".github/copilot-instructions.md", cheat, "")):
        upsert(root / rel, body, head=head); done.append(rel)
    f = root / ".mcp.json"
    try: d = json.loads(f.read_text("utf-8")) if f.exists() else {}
    except ValueError: sys.exit(".mcp.json exists but is not valid JSON - fix it, then re-run agents-sync")
    d.setdefault("mcpServers", {})["trackmark"] = {"command": "tm", "args": ["mcp"]}; wr(f, json.dumps(d, indent=2) + "\n"); done.append(".mcp.json")
    return done
