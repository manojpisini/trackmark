"""CI/CD configuration discovery, run history normalization and failure analysis.

Pure/offline code: reads local workflow files and analyzes run metadata supplied by
gitinfo.forge (GitHub CLI / GitLab CLI) or by callers/tests.
"""
import re
from pathlib import Path

FAIL_CONCLUSIONS = {"failure", "timed_out", "startup_failure", "action_required", "cancelled"}
PASS_CONCLUSIONS = {"success", "neutral", "skipped"}
PENDING_CONCLUSIONS = {"pending", "in_progress", "queued", "requested", "waiting", "running", "created", "manual", ""}
CONFIG_FILES = (
    (".github/workflows", "*.yml"), (".github/workflows", "*.yaml"),
    (".", ".gitlab-ci.yml"), (".", ".circleci/config.yml"), (".", "azure-pipelines.yml"),
    (".", "Jenkinsfile"), (".", "bitbucket-pipelines.yml"), (".", ".travis.yml"),
)


def _unquote(s):
    s = s.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'": return s[1:-1]
    return s


def _gh_workflow(p):
    text = p.read_text("utf-8", errors="replace")
    lines = text.splitlines()
    name = p.stem
    triggers, jobs, commands, actions = [], [], [], []
    in_on, in_jobs, job_indent = False, False, None
    on_indent = None
    current_job = None
    for raw in lines:
        line = raw.split(" #", 1)[0].rstrip()
        if not line.strip() or line.lstrip().startswith("#"): continue
        ind = len(line) - len(line.lstrip())
        s = line.strip()
        if ind == 0:
            in_on = s.startswith("on:")
            in_jobs = s == "jobs:"
            job_indent = None; current_job = None; on_indent = None
            if s.startswith("name:"): name = _unquote(s.split(":", 1)[1])
            elif s.startswith("on:"):
                rest = _unquote(s.split(":", 1)[1]).strip()
                if rest:
                    if rest.startswith("[") and rest.endswith("]"):
                        triggers.extend(_unquote(x) for x in rest[1:-1].split(",") if x.strip())
                    else: triggers.append(rest)
            continue
        if in_on:
            if on_indent is None and not s.startswith("- "): on_indent = ind
            if ind == (on_indent or 2) and (":" in s or s.startswith("- ")):
                key = s[1:].strip() if s.startswith("- ") else s.split(":", 1)[0].strip()
                if key and key not in triggers: triggers.append(_unquote(key))
            continue
        if in_jobs:
            if ind == 2 and s.endswith(":") and not s.startswith("- "):
                current_job = _unquote(s[:-1].strip()); jobs.append(current_job); job_indent = ind; continue
            if ind > 2:
                if s.startswith("- uses:") or s.startswith("uses:"):
                    v = _unquote(s.split(":", 1)[1]); v and actions.append(v)
                elif s.startswith("- run:") or s.startswith("run:"):
                    v = _unquote(s.split(":", 1)[1].strip()); v and commands.append(v)
                elif s.startswith("- name:") or s.startswith("name:") or s.startswith("runs-on:") or s.startswith("if:"):
                    pass
    return {"file": p.as_posix(), "name": name or p.stem, "format": "github",
            "triggers": list(dict.fromkeys(triggers)), "jobs": jobs[:20],
            "commands": list(dict.fromkeys(commands))[:12], "actions": list(dict.fromkeys(actions))[:12]}


def _gitlab_workflow(p):
    text = p.read_text("utf-8", errors="replace")
    skip = {"stages", "variables", "default", "image", "services", "cache", "before_script", "after_script",
            "include", "workflow", "spec", "types", "pages"}
    jobs, commands, triggers = [], [], []
    for raw in text.splitlines():
        line = raw.rstrip()
        if not line.strip() or line.lstrip().startswith("#"): continue
        ind = len(line) - len(line.lstrip())
        s = line.strip()
        if ind == 0 and s.startswith(".") : continue
        if ind == 0 and s.endswith(":") and s[:-1].strip() not in skip:
            jobs.append(s[:-1].strip())
        if s.startswith("- "):
            val = _unquote(s[2:])
            if re.match(r"(pytest|python|npm|bun|go |cargo|mvn|gradle|dotnet|make|ruff|eslint|flake8|uv |pip )", val):
                commands.append(val)
        if re.match(r"(only|rules|when):", s):
            if s.startswith("when:"): triggers.append(_unquote(s.split(":", 1)[1]))
    return {"file": p.as_posix(), "name": p.parent.name if p.name == ".gitlab-ci.yml" and p.parent.name not in (".", "") else p.stem,
            "format": "gitlab", "triggers": list(dict.fromkeys(triggers or ["push", "merge_request"])),
            "jobs": jobs[:20], "commands": list(dict.fromkeys(commands))[:12], "actions": []}


def _generic_workflow(p, fmt):
    text = p.read_text("utf-8", errors="replace")
    commands = [m.group(1).strip() for m in re.finditer(r"(?:run:|script:|command:|-)\s*(.+)", text, re.I)]
    commands = [c for c in (_unquote(x) for x in commands) if c and not c.startswith("#")][:12]
    return {"file": p.as_posix(), "name": p.stem if p.stem not in ("config", "Jenkinsfile") else p.name,
            "format": fmt, "triggers": [], "jobs": [], "commands": list(dict.fromkeys(commands)), "actions": []}


def detect_workflows(root):
    """Find CI/CD configuration files under root and summarize what they run."""
    root = Path(root); out = []
    for folder, pat in CONFIG_FILES:
        base = root / folder
        if not base.is_dir(): continue
        for p in sorted(base.glob(pat)):
            if not p.is_file(): continue
            try:
                if p.name.endswith((".yml", ".yaml")) and ".github" in p.parts: w = _gh_workflow(p)
                elif p.name == ".gitlab-ci.yml": w = _gitlab_workflow(p)
                elif p.name.endswith((".yml", ".yaml")): w = _generic_workflow(p, "yaml")
                else: w = _generic_workflow(p, "other")
            except OSError:
                continue
            w["file"] = p.relative_to(root).as_posix()
            out.append(w)
    seen, uniq = set(), []
    for w in out:
        k = (w["file"], w["name"])
        if k not in seen: seen.add(k); uniq.append(w)
    return uniq


def _norm_conclusion(value, status=""):
    v = str(value or "").strip().lower()
    if v in ("success", "succeeded", "passed"): return "success"
    if v in ("failure", "failed", "timed_out", "startup_failure", "action_required"): return "failure"
    if v in ("cancelled", "canceled"): return "cancelled"
    if v in ("skipped",): return "skipped"
    if v in ("neutral",): return "neutral"
    if v in PENDING_CONCLUSIONS or not v:
        st = str(status or "").strip().lower()
        if st in ("in_progress", "queued", "waiting", "pending", "running", "requested", "created"): return "pending"
        return "pending" if not v else v
    return v


def normalize_run(raw):
    """Normalize a GitHub CLI run or GitLab pipeline dict to one shape."""
    if not isinstance(raw, dict): return None
    wf = raw.get("workflowName") or raw.get("name") or raw.get("workflow") or raw.get("pipeline_name") or "(unnamed workflow)"
    b = raw.get("headBranch") if raw.get("headBranch") is not None else (raw.get("branch") or raw.get("ref") or "")
    ev = raw.get("event") or raw.get("source") or ""
    status = raw.get("status") or ""
    raw_concl = raw.get("conclusion")
    if raw_concl is None and "status" in raw and raw.get("status") in ("success", "failed", "canceled", "cancelled", "running", "pending", "created", "manual"):
        raw_concl = raw.get("status"); status = "completed" if raw_concl in ("success", "failed", "canceled", "cancelled") else "in_progress"
    concl = _norm_conclusion(raw_concl, status)
    started = raw.get("createdAt") or raw.get("startedAt") or raw.get("created_at") or raw.get("started") or ""
    updated = raw.get("updatedAt") or raw.get("finishedAt") or raw.get("updated_at") or ""
    rid = raw.get("databaseId") or raw.get("id") or raw.get("iid") or ""
    return {"id": str(rid), "workflow": str(wf), "title": str(raw.get("displayTitle") or raw.get("title") or raw.get("message") or "")[:160],
            "branch": str(b or ""), "event": str(ev or ""), "status": str(status).lower(),
            "conclusion": concl, "started": str(started or ""), "updated": str(updated or ""),
            "url": str(raw.get("url") or raw.get("web_url") or ""), "sha": str(raw.get("headSha") or raw.get("sha") or "")[:12]}


def _duration_s(run):
    from datetime import datetime
    def parse(x):
        try: return datetime.fromisoformat(str(x).replace("Z", "+00:00"))
        except Exception: return None
    a, b = parse(run.get("started")), parse(run.get("updated"))
    if not a or not b: return None
    d = (b - a).total_seconds()
    return round(d, 1) if 0 <= d < 86400 * 7 else None


def _bucket(c):
    if c in ("success", "neutral", "skipped"): return "passed"
    if c in ("failure", "timed_out", "startup_failure", "action_required", "cancelled"): return "failed"
    return "pending"


def analyze_runs(runs, workflows=None, checks=None):
    """Summarize run history and point at failing, flaky, repeated and blocking problems."""
    norm = sorted([r for r in (normalize_run(x) for x in (runs or [])) if r], key=lambda r: r.get("started") or "", reverse=True)
    checks = [c for c in (checks or []) if isinstance(c, dict)]
    workflows = workflows if workflows is not None else []
    per = {}
    for r in norm:
        w = per.setdefault(r["workflow"], {"runs": [], "passed": 0, "failed": 0, "pending": 0})
        w["runs"].append(r)
        w[_bucket(r["conclusion"])] += 1
    wfs = []
    for name, w in per.items():
        rs = w["runs"]; conclusive = w["passed"] + w["failed"]
        durations = [d for d in (_duration_s(r) for r in rs) if d is not None]
        streak, seen_pass = 0, False
        # recency streak: count leading failures, stopping once a passing run is seen
        for r in rs:
            if _bucket(r["conclusion"]) == "passed": seen_pass = True; break
            if _bucket(r["conclusion"]) == "failed": streak += 1
        wfs.append({
            "name": name, "total": len(rs), "passed": w["passed"], "failed": w["failed"], "pending": w["pending"],
            "failure_rate": round(w["failed"] / conclusive * 100) if conclusive else 0,
            "avg_duration_s": round(sum(durations) / len(durations)) if durations else None,
            "last_conclusion": rs[0]["conclusion"], "last_started": rs[0]["started"], "last_branch": rs[0]["branch"],
            "last_url": rs[0]["url"], "failure_streak": streak,
            "flaky": w["passed"] > 0 and w["failed"] > 0,
            "recent_failures": [rr for rr in rs if _bucket(rr["conclusion"]) == "failed"][:5],
        })
    wfs.sort(key=lambda x: (-x["failed"], -x["total"], x["name"]))
    total = len(norm); passed = sum(x["passed"] for x in wfs); failed = sum(x["failed"] for x in wfs); pending = sum(x["pending"] for x in wfs)
    conclusive = passed + failed
    failing = [x for x in wfs if x["failed"] > 0]
    by_branch, by_event = {}, {}
    for r in norm:
        if r["branch"]:
            b = by_branch.setdefault(r["branch"], {"total": 0, "failed": 0}); b["total"] += 1; b["failed"] += 1 if _bucket(r["conclusion"]) == "failed" else 0
        if r["event"]:
            e = by_event.setdefault(r["event"], {"total": 0, "failed": 0}); e["total"] += 1; e["failed"] += 1 if _bucket(r["conclusion"]) == "failed" else 0
    latest_failure = next((r for r in norm if _bucket(r["conclusion"]) == "failed"), None)
    hints = []
    for w in failing[:4]:
        hints.append(f"{w['name']} failed {w['failed']}/{w['passed'] + w['failed']} runs ({w['failure_rate']}%)")
    for w in wfs:
        if w["flaky"]: hints.append(f"Flaky workflow {w['name']}: {w['passed']} passed and {w['failed']} failed in this window")
        if w["failure_streak"] >= 2: hints.append(f"{w['name']} is on a {w['failure_streak']}-run failure streak")
    for c in checks[:5]:
        name = c.get("check") or c.get("name") or "check"
        pr = c.get("pr") or c.get("n") or ""
        hints.append(f"Check {name} failing on PR #{pr}" if pr else f"Check {name} failing")
    configured = {w.get("name") for w in workflows if w.get("name")}
    seen_wf = set(per)
    unrun = sorted(w for w in configured if w and w not in seen_wf)
    return {
        "summary": {"total": total, "passed": passed, "failed": failed, "pending": pending,
                    "success_rate": round(passed / conclusive * 100) if conclusive else None,
                    "failing_workflows": len(failing), "flaky_workflows": sum(1 for x in wfs if x["flaky"]),
                    "latest_failure": latest_failure},
        "workflows": wfs,
        "analysis": {
            "hints": hints, "top_failing": [x for x in failing[:5]],
            "flaky": [{"name": x["name"], "passed": x["passed"], "failed": x["failed"]} for x in wfs if x["flaky"]],
            "repeated_failures": [{"name": x["name"], "streak": x["failure_streak"]} for x in wfs if x["failure_streak"] >= 2],
            "failing_checks": checks,
            "by_branch": sorted([{"branch": k, **v} for k, v in by_branch.items()], key=lambda x: (-x["failed"], -x["total"]))[:8],
            "by_event": sorted([{"event": k, **v} for k, v in by_event.items()], key=lambda x: (-x["failed"], -x["total"]))[:8],
            "unrun_workflows": unrun,
        },
        "runs": norm[:40],
    }


def ci_report(root, runs=None, checks=None):
    """Combined local workflow discovery + run history analysis for the dashboard."""
    wfs = detect_workflows(root)
    report = analyze_runs(runs or [], workflows=wfs, checks=checks or [])
    report["configured"] = wfs
    report["ok"] = True
    return report
