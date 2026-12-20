"""Codebase & attack-surface analysis with optional Trail of Bits trailmark enrichment."""
import ast
import hashlib
import json
import os
import re
import shutil
import time
from pathlib import Path

from trackmark.core import graph as G
from trackmark.core import scope

COMPILED_EXTS = {".pyc", ".pyo", ".so", ".pyd", ".dll", ".exe", ".wasm", ".o", ".a", ".class", ".jar"}

_ROUTE_RE = re.compile(
    r"""(?:@(?:app|router|bp)\.(?:get|post|put|delete|patch|route)|(?:WebSocket)?Route\s*\(\s*["']([^"']+)["'])"""
)
_CLI_RE = re.compile(r"""(?:argparse\.ArgumentParser|@click\.command|typer\.Typer|def\s+main\s*\()""")
_SINK_PATTERNS = [
    ("subprocess", re.compile(r"\bsubprocess\.(?:Popen|run|call|check_output|check_call)\b"), "medium"),
    ("shell-exec", re.compile(r"\b(?:os\.system|os\.popen|shell\s*=\s*True)\b"), "high"),
    ("dynamic-eval", re.compile(r"\b(?:eval|exec|pickle\.loads|yaml\.load)\s*\("), "high"),
    ("network-io", re.compile(r"\b(?:urllib\.request\.urlopen|requests\.(?:get|post|put|delete)|httpx\.|WebSocket\s*\(|fetch\s*\()"), "low"),
]
_CONSTRAINT_PATTERNS = [
    ("regex-check", re.compile(r"\bre\.(?:match|fullmatch|search|compile)\s*\(")),
    ("type-guard", re.compile(r"\b(?:isinstance|issubclass)\s*\(")),
    ("path-guard", re.compile(r"\b(?:commonpath|\.resolve\s*\(|is_relative_to|normpath)\b")),
    ("argv-parse", re.compile(r"\bshlex\.split\s*\(")),
]
_EXCEPT_PASS_RE = re.compile(r"^\s*except(?:\s+Exception)?\s*:\s*pass\b")
_BARE_EXCEPT_RE = re.compile(r"^\s*except\s*:\s*(?:#.*)?$")
_RAISE_RE = re.compile(r"^\s*raise\s+([A-Za-z_][A-Za-z0-9_.]*)")


def _trailofbits_source(root: Path):
    """Return (data, rel_path) if a Trail of Bits trailmark export exists."""
    for rel in (".tm/trailofbits.json", ".trailmark/analysis.json", ".trailmark/findings.json"):
        p = root / rel
        if p.is_file():
            try:
                data = json.loads(p.read_text("utf-8"))
                if isinstance(data, dict):
                    return data, rel
            except (OSError, ValueError):
                pass
    return None, None


def _scan_python_ast(text: str, rel: str, entrypoints: list, sinks: list, constraints: list, exceptions: dict):
    try:
        tree = ast.parse(text)
    except SyntaxError:
        return
    for node in ast.walk(tree):
        if isinstance(node, ast.Try):
            exceptions["total"] += 1
            for h in node.handlers:
                is_bare = h.type is None
                is_broad = isinstance(h.type, ast.Name) and h.type.id in ("Exception", "BaseException")
                is_silent = len(h.body) == 1 and isinstance(h.body[0], ast.Pass)
                if is_bare or (is_broad and is_silent):
                    exceptions["broad_or_silent"].append({
                        "file": rel,
                        "line": getattr(h, "lineno", 0),
                        "kind": "bare-except" if is_bare else "silent-exception",
                        "detail": "bare except:" if is_bare else "except Exception: pass",
                    })
        elif isinstance(node, ast.Raise) and node.exc is not None:
            sym = ast.unparse(node.exc.func if isinstance(node.exc, ast.Call) else node.exc)[:60] if hasattr(ast, "unparse") else "Exception"
            exceptions["custom_raises"].append({"file": rel, "line": getattr(node, "lineno", 0), "symbol": sym})


def _scan_compiled(root: Path, exclude=()):
    out = []
    for d, ds, fs in scope.walk(root, exclude, G.SKIP - {"dist", "build"}):
        ds.sort()
        for f in sorted(fs):
            ext = Path(f).suffix.lower()
            if ext not in COMPILED_EXTS:
                continue
            p = Path(d) / f
            try:
                st = p.stat()
                digest = hashlib.sha256(p.read_bytes()[:65536]).hexdigest()[:12] if st.st_size <= 2_000_000 else "large"
                out.append({
                    "path": p.relative_to(root).as_posix(),
                    "ext": ext,
                    "size": st.st_size,
                    "sha256": digest,
                })
            except OSError:
                pass
            if len(out) >= 60:
                return out
    return out


def _snapshots_path(root: Path) -> Path:
    return root / ".tm" / "codebase.snapshots.json"


def load_snapshots(root: Path) -> list:
    p = _snapshots_path(root)
    if not p.is_file():
        return []
    try:
        data = json.loads(p.read_text("utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _record_snapshot(root: Path, report: dict, file_ids: list[str]) -> tuple[list, dict]:
    snaps = load_snapshots(root)
    prev = snaps[-1] if snaps else None
    cur = {
        "at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "files": len(file_ids),
        "edges": report["summary"]["edges"],
        "entrypoints": report["summary"]["entrypoints"],
        "sinks": report["summary"]["sinks"],
        "findings": report["summary"]["findings"],
        "cycles": report["summary"]["cycles"],
        "violations": report["summary"]["violations"],
        "file_list": sorted(file_ids)[:500],
    }
    diff = None
    if prev:
        prev_set = set(prev.get("file_list") or [])
        cur_set = set(cur["file_list"])
        diff = {
            "prev_at": prev.get("at", ""),
            "files_delta": cur["files"] - prev.get("files", 0),
            "edges_delta": cur["edges"] - prev.get("edges", 0),
            "findings_delta": cur["findings"] - prev.get("findings", 0),
            "entrypoints_delta": cur["entrypoints"] - prev.get("entrypoints", 0),
            "sinks_delta": cur["sinks"] - prev.get("sinks", 0),
            "added_files": sorted(cur_set - prev_set)[:25],
            "removed_files": sorted(prev_set - cur_set)[:25],
        }
    changed = (
        not prev
        or prev.get("files") != cur["files"]
        or prev.get("edges") != cur["edges"]
        or prev.get("findings") != cur["findings"]
        or prev.get("entrypoints") != cur["entrypoints"]
        or prev.get("sinks") != cur["sinks"]
    )
    if changed:
        snaps.append(cur)
        snaps = snaps[-12:]
        try:
            sp = _snapshots_path(root)
            sp.parent.mkdir(parents=True, exist_ok=True)
            sp.write_text(json.dumps(snaps, indent=2), "utf-8")
        except OSError:
            pass
    return [{"at": s["at"], "files": s["files"], "edges": s["edges"], "findings": s["findings"], "entrypoints": s["entrypoints"], "sinks": s["sinks"]} for s in reversed(snaps)], diff


def analyze(root, nodes, edges, cycles=(), orphans=(), violations=(), overrides=None, exclude=(), tob=None):
    """Build codebase, attack-surface, input-constraint, exception, finding, evidence and snapshot report."""
    root = Path(root)
    ov = overrides or {}
    tob_data, tob_rel = (tob, ".tm/trailofbits.json") if tob else _trailofbits_source(root)
    cli_available = bool(shutil.which("trailmark"))

    entrypoints = []
    sinks = []
    constraints = []
    exceptions = {"total": 0, "broad_or_silent": [], "custom_raises": []}

    file_ids = [n["id"] for n in nodes if not str(n.get("id", "")).startswith("ext:")]
    for rel in file_ids:
        p = root / rel
        try:
            if not p.is_file() or p.stat().st_size > 512_000:
                continue
            text = p.read_text("utf-8", errors="replace")
        except OSError:
            continue
        if rel.endswith(".py"):
            _scan_python_ast(text, rel, entrypoints, sinks, constraints, exceptions)
        for lineno, line in enumerate(text.splitlines(), 1):
            rm = _ROUTE_RE.search(line)
            if rm:
                entrypoints.append({"file": rel, "line": lineno, "kind": "route", "symbol": rm.group(1) or line.strip()[:80]})
            elif _CLI_RE.search(line):
                entrypoints.append({"file": rel, "line": lineno, "kind": "cli", "symbol": line.strip()[:80]})
            for kind, pat, sev in _SINK_PATTERNS:
                if pat.search(line):
                    sinks.append({"file": rel, "line": lineno, "kind": kind, "pattern": line.strip()[:90], "severity": sev})
            for kind, pat in _CONSTRAINT_PATTERNS:
                if pat.search(line):
                    constraints.append({"file": rel, "line": lineno, "kind": kind, "detail": line.strip()[:90]})
            if not rel.endswith(".py"):
                if _BARE_EXCEPT_RE.match(line) or _EXCEPT_PASS_RE.match(line):
                    exceptions["broad_or_silent"].append({"file": rel, "line": lineno, "kind": "broad-except", "detail": line.strip()[:80]})
                rm2 = _RAISE_RE.match(line)
                if rm2:
                    exceptions["custom_raises"].append({"file": rel, "line": lineno, "symbol": rm2.group(1)})

    findings = []
    fid = 1
    for s in sinks:
        if s["severity"] in ("high", "medium"):
            findings.append({
                "id": f"CB-{fid:03d}",
                "severity": s["severity"],
                "category": s["kind"],
                "file": s["file"],
                "line": s["line"],
                "title": f"{s['kind']} sink in {s['file']}:{s['line']}",
                "detail": s["pattern"],
                "source": "static",
            })
            fid += 1
    for ex in exceptions["broad_or_silent"]:
        findings.append({
            "id": f"CB-{fid:03d}",
            "severity": "medium",
            "category": "exception-handling",
            "file": ex["file"],
            "line": ex["line"],
            "title": f"{ex['kind']} in {ex['file']}:{ex['line']}",
            "detail": ex["detail"],
            "source": "ast",
        })
        fid += 1
    for a, b, why in violations:
        findings.append({
            "id": f"CB-{fid:03d}",
            "severity": "high",
            "category": "architecture-violation",
            "file": a,
            "line": 0,
            "title": f"Architecture rule violation: {a} -> {b}",
            "detail": why or "Disallowed dependency edge",
            "source": "rules",
        })
        fid += 1
    for cy in cycles:
        findings.append({
            "id": f"CB-{fid:03d}",
            "severity": "low",
            "category": "import-cycle",
            "file": cy[0] if cy else "",
            "line": 0,
            "title": f"Import cycle across {len(cy)} files",
            "detail": " -> ".join(cy[:5]) + (" ..." if len(cy) > 5 else ""),
            "source": "graph",
        })
        fid += 1

    if tob_data:
        for item in tob_data.get("findings", []) or []:
            if isinstance(item, dict):
                findings.append({
                    "id": str(item.get("id") or f"TOB-{fid:03d}"),
                    "severity": str(item.get("severity", "medium")).lower(),
                    "category": str(item.get("category", "trailmark")),
                    "file": str(item.get("file", "")),
                    "line": int(item.get("line", 0) or 0),
                    "title": str(item.get("title") or item.get("message") or "Trailmark finding"),
                    "detail": str(item.get("detail") or item.get("description") or ""),
                    "source": "trailmark",
                })
                fid += 1

    external_evidence = []
    for x in ov.get("external", []):
        external_evidence.append({
            "id": str(x.get("id", "")),
            "label": str(x.get("label") or x.get("id") or "external"),
            "kind": "override",
            "links": list(x.get("links", [])),
            "source": "map.overrides.json",
        })
    for k, v in (ov.get("notes") or {}).items():
        external_evidence.append({
            "id": str(k),
            "label": str(v),
            "kind": "annotation",
            "links": [str(k)],
            "source": "map.overrides.json",
        })
    if tob_data:
        for item in tob_data.get("external_evidence", []) or []:
            if isinstance(item, dict):
                external_evidence.append({
                    "id": str(item.get("id", "")),
                    "label": str(item.get("label") or item.get("title") or "evidence"),
                    "kind": str(item.get("kind", "trailmark")),
                    "links": list(item.get("links", [])),
                    "source": tob_rel or "trailmark",
                })

    compiled = _scan_compiled(root, exclude)
    if tob_data and isinstance(tob_data.get("compiled"), list):
        compiled.extend(tob_data["compiled"][:20])

    sev_counts = {"high": 0, "medium": 0, "low": 0, "info": 0}
    for f in findings:
        s = f["severity"] if f["severity"] in sev_counts else "info"
        sev_counts[s] += 1

    report = {
        "engine": "native + trailmark" if (tob_data or cli_available) else "native static + AST",
        "trailmark_cli": cli_available,
        "trailofbits_file": tob_rel,
        "summary": {
            "files": len(file_ids),
            "edges": len(edges),
            "cycles": len(cycles),
            "orphans": len(orphans),
            "violations": len(violations),
            "entrypoints": len(entrypoints),
            "sinks": len(sinks),
            "constraints": len(constraints),
            "exceptions": exceptions["total"],
            "broad_exceptions": len(exceptions["broad_or_silent"]),
            "findings": len(findings),
            "findings_high": sev_counts["high"],
            "findings_medium": sev_counts["medium"],
            "findings_low": sev_counts["low"],
            "external_evidence": len(external_evidence),
            "compiled_artifacts": len(compiled),
        },
        "attack_surface": {
            "entrypoints": entrypoints[:120],
            "sinks": sinks[:120],
        },
        "input_constraints": constraints[:120],
        "exceptions": {
            "total": exceptions["total"],
            "broad_or_silent": exceptions["broad_or_silent"][:80],
            "custom_raises": exceptions["custom_raises"][:80],
        },
        "findings": findings[:200],
        "external_evidence": external_evidence[:80],
        "compiled": compiled[:60],
    }
    snaps, diff = _record_snapshot(root, report, file_ids)
    report["snapshots"] = snaps
    report["diff"] = diff
    report["summary"]["snapshots"] = len(snaps)
    return report
