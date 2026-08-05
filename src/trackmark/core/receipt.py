"""Evidence receipts: what was run, what it proved, and which files it covered."""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SCHEMA = 1


def canonical_bytes(obj: Any) -> bytes:
    """Sorted keys, no whitespace, UTF-8. Receipts use ints and strings only (no floats)."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def receipt_digest(receipt: dict[str, Any]) -> str:
    body = {k: v for k, v in receipt.items() if k not in ("integrity", "receipt_id")}
    return hashlib.sha256(canonical_bytes(body)).hexdigest()


def seal(receipt: dict[str, Any]) -> dict[str, Any]:
    d = receipt_digest(receipt)
    receipt["integrity"] = {"alg": "sha256-canonical-json", "digest": d}
    receipt["receipt_id"] = "ev_" + d[:12]  # content-addressed; this is what PLAN.md references
    return receipt


def verify_integrity(receipt: dict[str, Any]) -> bool:
    return receipt.get("integrity", {}).get("digest") == receipt_digest(receipt)


def file_digest(path: Path) -> str | None:
    try:
        h = hashlib.sha256()
        with path.open("rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
        return h.hexdigest()
    except OSError:
        return None  # missing or unreadable counts as "different"


# ---- test-count parsing (prefer JUnit XML when the Test command can write it) -----------
_PYTEST = re.compile(r"(\d+) (passed|failed|skipped|error|errors|xfailed|xpassed)")
_CARGO = re.compile(r"test result: \w+\. (\d+) passed; (\d+) failed; (\d+) ignored")


def parse_counts(output: str) -> dict[str, int] | None:
    """Return {'collected','passed','failed','skipped','errors'} or None if unparseable."""
    cargo = _CARGO.findall(output)
    if cargo:
        p = sum(int(a) for a, _, _ in cargo)
        f = sum(int(b) for _, b, _ in cargo)
        s = sum(int(c) for _, _, c in cargo)
        return {"collected": p + f + s, "passed": p, "failed": f, "skipped": s, "errors": 0}
    lines = [ln for ln in output.splitlines() if _PYTEST.search(ln) and " in " in ln]
    if not lines:
        return None
    c = {"passed": 0, "failed": 0, "skipped": 0, "errors": 0}
    for n, word in _PYTEST.findall(lines[-1]):
        key = {"error": "errors", "errors": "errors"}.get(word, word)
        if key in c:
            c[key] += int(n)
    return {"collected": sum(c.values()), **c}


def verdict_for(exit_code: int, timed_out: bool, tests: dict[str, int] | None) -> str:
    """pass | fail | no-tests | unverified. Only 'pass' may complete a task by default."""
    if timed_out or exit_code != 0:
        return "fail"
    if tests is None:
        return "unverified"  # exit 0 but we cannot prove any test ran
    if tests["collected"] == 0:
        return "no-tests"
    return "pass" if tests["failed"] == 0 and tests["errors"] == 0 else "fail"


def git_state(root: Path) -> dict[str, Any]:
    def git(*a: str) -> str:
        r = subprocess.run(["git", *a], cwd=root, capture_output=True, text=True, check=False)
        return r.stdout.strip() if r.returncode == 0 else ""

    return {
        "head": git("rev-parse", "HEAD") or None,
        "tree": git("rev-parse", "HEAD^{tree}") or None,
        "branch": git("rev-parse", "--abbrev-ref", "HEAD") or None,
        "dirty": bool(git("status", "--porcelain", "--untracked-files=no")),
    }


def build(
    *, task: str, argv: list[str], cwd: str, exit_code: int, duration_ms: int, timed_out: bool,
    stdout: str, stderr: str, scope_paths: list[str], root: Path, tool_version: str,
    command_source: str = "config.Test",
) -> dict[str, Any]:  # fmt: skip
    tests = parse_counts(stdout + "\n" + stderr)
    receipt: dict[str, Any] = {
        "schema": SCHEMA,
        "task": task,
        "kind": "test-run",
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tool": {"name": "trackmark", "version": tool_version},
        "command": {"argv": argv, "cwd": cwd, "source": command_source},
        "result": {"exit_code": exit_code, "duration_ms": duration_ms, "timed_out": timed_out,
                   "tests": tests},  # fmt: skip
        "output": {"stdout_sha256": hashlib.sha256(stdout.encode()).hexdigest(),
                   "stderr_sha256": hashlib.sha256(stderr.encode()).hexdigest(),
                   "stdout_bytes": len(stdout.encode()), "stderr_bytes": len(stderr.encode())},  # fmt: skip
        "repo": git_state(root),
        "scope": {"files": {p: file_digest(root / p) for p in sorted(scope_paths)}},
        "verdict": verdict_for(exit_code, timed_out, tests),
    }
    return seal(receipt)


def freshness(receipt: dict[str, Any], root: Path) -> tuple[str, list[str]]:
    """('fresh' | 'stale' | 'unscoped', changed_paths). Stale = a covered file changed since."""
    files: dict[str, str | None] = receipt["scope"]["files"]
    if not files:
        return "unscoped", []
    changed = [p for p, d in files.items() if file_digest(root / p) != d]
    return ("stale" if changed else "fresh"), changed


def may_complete(receipt: dict[str, Any], root: Path, *, require_fresh: bool = True) -> tuple[bool, str]:
    if not verify_integrity(receipt):
        return False, "receipt digest mismatch"
    if receipt["verdict"] != "pass":
        return False, f"verdict is {receipt['verdict']}"
    state, changed = freshness(receipt, root)
    if require_fresh and state == "stale":
        return False, "covered files changed after the run: " + ", ".join(changed)
    return True, state
