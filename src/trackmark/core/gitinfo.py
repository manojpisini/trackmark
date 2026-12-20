"""Git facts for the dashboard: commits, graph, tags/releases, hotspots, plan history, GitHub/GitLab review state, and the commit-msg hook."""
from trackmark.core.plan import *  # noqa: F401,F403
from trackmark.core import ciinfo


_TC = {}


def tags_info(root, n=12):
    """Releases: tag, date, tagged commit, and how many commits went into each release."""
    refs = git(root, "for-each-ref", "refs/tags", "--format=%(refname)%(objectname)") or ""
    if (k := (str(root), refs)) in _TC: return _TC[k]
    rows = [x.split("|", 3) for x in (git(root, "tag", "--sort=-version:refname", "--sort=-creatordate", "--format=%(refname:short)|%(creatordate:short)|%(objectname:short)|%(subject)") or "").splitlines()[:n] if x.count("|") >= 3]; res = []
    for i, (t, d, h, sub) in enumerate(rows):
        c = git(root, "rev-list", "--count", f"{rows[i + 1][0]}..{t}" if i + 1 < len(rows) else t) or "0"; res.append({"n": t, "d": d, "h": h, "s": sub, "since": int(c.strip() or 0)})
    _TC.clear(); _TC[k] = res; return res


def unreleased(root):
    t = (git(root, "describe", "--tags", "--abbrev=0") or "").strip()
    return {"tag": t, "n": int((git(root, "rev-list", "--count", f"{t}..HEAD") or "0").strip() or 0)} if t else None


def churn(root, days, exclude=()):
    """Most-changed files in the window (lines added/removed, commit count) - the usual bug and risk hotspots."""
    c = {}
    for l in (git(root, "log", f"--since={days}.days", "--numstat", "--pretty=format:") or "").splitlines():
        p = l.split("\t")
        if len(p) == 3 and p[0].isdigit() and not p[2].startswith(".tm/") and not scope.is_excluded(p[2], exclude): v = c.setdefault(p[2], [0, 0, 0]); v[0] += int(p[0]); v[1] += int(p[1]); v[2] += 1
    return sorted(([f, *v] for f, v in c.items()), key=lambda x: -(x[1] + x[2]))[:15]


def gitgraph(root, n=120, ids=(), links=None):
    """Commits with parents + refs (all branches) for the dashboard's lane graph."""
    rows = []
    for l in (git(root, "log", "--exclude=refs/stash", "--all", "--date-order", f"-n{n}", "--pretty=format:%h\x1f%p\x1f%an\x1f%aI\x1f%s\x1f%D") or "").splitlines():
        p = l.split("\x1f")
        if len(p) == 6: rows.append({"h": p[0], "p": p[1].split(), "a": p[2], "d": p[3][:16].replace("T", " "), "s": p[4], "ids": [w for w in re.findall(r"[A-Za-z][\w-]*\.\d+", p[4]) if w in ids] + (links or {}).get(p[0][:7], []), "r": [x.strip() for x in p[5].split(",") if x.strip()]})
    return rows


_HC = {}


def history(root, cfg, limit=80):
    """Progress over time, rebuilt from the plan file's own git history (no extra storage)."""
    out = git(root, "log", "--topo-order", f"-n{limit}", "--format=%H|%aI|%an|%s", "--", cfg["plan"]) or ""; pts = []
    for l in reversed(out.splitlines()):
        h, d, a, sub = l.split("|", 3); k = (str(root), h)
        if k not in _HC:
            txt = git(root, "show", f"{h}:{cfg['plan']}")
            if txt is None: continue
            c = cnt([t for p in parse(txt)[0] for t in p["tasks"]]); _HC[k] = {"done": c["done"], "wip": c["wip"], "blocked": c["blocked"], "total": sum(c.values())}
        pts.append({"h": h[:10], "d": d, "a": a, "s": sub, **_HC[k]})
    return pts


def forge_gitlab(root):
    """Merge requests + pipeline state/history via the GitLab CLI (glab) when installed and logged in (read-only)."""
    if not shutil.which("glab"): return {"ok": False, "why": "GitLab CLI (glab) is not installed", "ci": ciinfo.ci_report(root)}
    def j(path):
        try: r = subprocess.run(["glab", "api", path], cwd=root, capture_output=True, text=True, timeout=25); return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else None
        except Exception: return None
    mrs = j("projects/:id/merge_requests?state=opened&per_page=15")
    if mrs is None: return {"ok": False, "why": "glab could not read this repo (no GitLab remote, or run: glab auth login)", "ci": ciinfo.ci_report(root)}
    pipelines = j("projects/:id/pipelines?per_page=30") or []
    cimap = {"success": "passing", "failed": "failing", "canceled": "failing", "running": "pending", "pending": "pending", "created": "pending", "manual": "pending"}; byref = {}
    for p in pipelines: byref.setdefault(p.get("ref"), p.get("status"))
    prs = [{"n": m["iid"], "t": m["title"], "b": m["source_branch"], "draft": bool(m.get("draft") or m.get("work_in_progress")), "url": m.get("web_url", ""),
            "ci": cimap.get(byref.get(m["source_branch"]) or (m.get("head_pipeline") or {}).get("status") or "", "none")} for m in mrs]
    checks = [{"pr": p["n"], "title": p["t"], "check": "pipeline", "conclusion": "failure", "url": p["url"]} for p in prs if p["ci"] == "failing"]
    return {"ok": True, "host": "gitlab", "prs": prs,
            "issues": [{"n": i["iid"], "t": i["title"], "url": i.get("web_url", "")} for i in (j("projects/:id/issues?state=opened&per_page=15") or [])],
            "ci": ciinfo.ci_report(root, runs=pipelines, checks=checks)}


def forge(root):
    if "gitlab" in (git(root, "remote", "get-url", "origin") or "").lower(): return forge_gitlab(root)
    """Open PRs, CI history and failure analysis via the GitHub CLI (read-only); local workflows always work offline."""
    if not shutil.which("gh"): return {"ok": False, "why": "GitHub CLI (gh) is not installed", "ci": ciinfo.ci_report(root)}
    def j(*a):
        try: r = subprocess.run(["gh", *a], cwd=root, capture_output=True, text=True, timeout=25); return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else None
        except Exception: return None
    prs = j("pr", "list", "--limit", "15", "--json", "number,title,headRefName,isDraft,statusCheckRollup,url")
    if prs is None: return {"ok": False, "why": "gh could not read this repo (no GitHub remote, or run: gh auth login)", "ci": ciinfo.ci_report(root)}
    runs = j("run", "list", "--limit", "30", "--json", "databaseId,name,displayTitle,workflowName,headBranch,event,status,conclusion,createdAt,updatedAt,url,headSha") or []
    def ci(p):
        cs = p.get("statusCheckRollup") or []
        return "failing" if any(str(c.get("conclusion") or c.get("state") or "").upper() in ("FAILURE", "TIMED_OUT", "CANCELLED", "ERROR", "ACTION_REQUIRED") for c in cs) else "pending" if any(c.get("status") not in ("COMPLETED", None) for c in cs) else "passing" if cs else "none"
    checks = []
    for p in prs:
        for c in p.get("statusCheckRollup") or []:
            concl = str(c.get("conclusion") or c.get("state") or "").lower()
            if concl in ("failure", "timed_out", "cancelled", "error", "action_required"):
                checks.append({"pr": p["number"], "title": p["title"], "check": c.get("name") or c.get("context") or "check",
                               "conclusion": concl, "url": c.get("detailsUrl") or c.get("targetUrl") or p.get("url", "")})
    return {"ok": True, "host": "github", "prs": [{"n": p["number"], "t": p["title"], "b": p["headRefName"], "draft": p["isDraft"], "ci": ci(p), "url": p["url"]} for p in prs],
            "issues": [{"n": i["number"], "t": i["title"], "url": i["url"]} for i in (j("issue", "list", "--limit", "15", "--json", "number,title,url") or [])],
            "ci": ciinfo.ci_report(root, runs=runs, checks=checks)}


def gitinfo(root, cfg, ids, links=None):
    if git(root, "rev-parse", "--git-dir") is None: return {"ok": False}
    out = git(root, "log", f"--since={cfg['git_days']}.days", "-n", "6000", "--pretty=format:%h\x1f%aI\x1f%an\x1f%s") or ""
    cm = []
    for l in out.splitlines():
        h, d, a, s = l.split("\x1f", 3)
        cm.append({"h": h, "d": d[:10], "a": a, "s": s, "ids": [w for w in re.findall(r"[A-Za-z][\w-]*\.\d+", s) if w in ids] + (links or {}).get(h[:7], [])})
    return {"ok": True, "branch": (git(root, "rev-parse", "--abbrev-ref", "HEAD") or "").strip(),
            "dirty": len((git(root, "status", "--porcelain") or "").splitlines()), "commits": cm, "churn": churn(root, cfg["git_days"], cfg.get("exclude", [])), "graph": gitgraph(root, 120, ids, links), "unreleased": unreleased(root),
            "tags": tags_info(root), "branches": (git(root, "branch", "--format=%(refname:short)") or "").split()[:30]}


def hook_install(root, remove=False):
    """Install/remove the commit-msg and pre-push hooks (marked blocks, preserving existing hooks). LF endings only."""
    from trackmark.core import commitrules as cr
    g = root / ".git"
    if not g.is_dir(): return False
    for name, body in (("commit-msg", cr.HOOK), ("pre-push", cr.PRE_PUSH_HOOK)):
        hk = g / "hooks" / name; cur = hk.read_text("utf-8") if hk.exists() else ""
        cur = re.sub(re.escape(cr.HOOK_BEGIN) + r".*?" + re.escape(cr.HOOK_END) + r"\n?", "", cur, flags=re.S).rstrip("\n")
        if remove and cur.strip() in ("", "#!/bin/sh"):
            hk.unlink(missing_ok=True)
            continue
        txt = ((cur if cur.strip() else "#!/bin/sh") + "\n\n" + body) if not remove else cur + "\n"
        hk.parent.mkdir(parents=True, exist_ok=True); wr(hk, txt)
        with contextlib.suppress(OSError): hk.chmod(hk.stat().st_mode | 0o111)
    return True


def hook_state(root):
    from trackmark.core import commitrules as cr
    if not (root / ".git").is_dir(): return "nogit"
    p = root / ".git" / "hooks" / "commit-msg"; return "on" if p.exists() and cr.HOOK_BEGIN in p.read_text("utf-8", "ignore") else "off"