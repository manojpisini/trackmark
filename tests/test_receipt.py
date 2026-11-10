import subprocess
from pathlib import Path

import pytest

from trackmark.core import receipt as R


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    (tmp_path / "a.py").write_text("x = 1\n")
    for cmd in (["init", "-q"], ["add", "."], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"]):
        subprocess.run(["git", *cmd], cwd=tmp_path, check=True, capture_output=True)
    return tmp_path


def mk(repo, **kw):
    base = dict(task="P1.02", argv=["pytest", "-q"], cwd=".", exit_code=0, duration_ms=10, timed_out=False,
                stdout="112 passed in 3.2s\n", stderr="", scope_paths=["a.py"], root=repo, tool_version="0.7.0")
    return R.build(**{**base, **kw})


def test_pass_and_integrity(repo):
    r = mk(repo)
    assert r["verdict"] == "pass" and r["result"]["tests"]["collected"] == 112
    assert r["receipt_id"] == "ev_" + r["integrity"]["digest"][:12]
    assert R.verify_integrity(r)
    r["result"]["exit_code"] = 1  # tampering is detected
    assert not R.verify_integrity(r)


@pytest.mark.parametrize(("out", "code", "verdict"), [
    ("no tests ran in 0.01s\n", 5, "fail"),
    ("0 passed in 0.01s\n", 0, "no-tests"),
    ("3 failed, 109 passed, 2 skipped in 4s\n", 1, "fail"),
    ("3 failed, 109 passed in 4s\n", 0, "fail"),      # exit code lies, counts do not
    ("all good\n", 0, "unverified"),                    # exit 0 proves nothing
    ("test result: ok. 12 passed; 0 failed; 1 ignored; 0 measured\n", 0, "pass"),
])
def test_verdicts(repo, out, code, verdict):
    assert mk(repo, stdout=out, exit_code=code)["verdict"] == verdict


def test_timeout_is_fail(repo):
    assert mk(repo, timed_out=True)["verdict"] == "fail"


def test_staleness_and_completion(repo):
    r = mk(repo)
    assert R.freshness(r, repo) == ("fresh", [])
    assert R.may_complete(r, repo) == (True, "fresh")
    (repo / "a.py").write_text("x = 2\n")
    state, changed = R.freshness(r, repo)
    assert (state, changed) == ("stale", ["a.py"])
    ok, why = R.may_complete(r, repo)
    assert not ok and "a.py" in why
    (repo / "a.py").write_text("x = 1\n")  # reverted: content-addressed, so fresh again
    assert R.freshness(r, repo)[0] == "fresh"


def test_missing_file_is_stale_and_unscoped_is_reported(repo):
    r = mk(repo, scope_paths=["gone.py"])
    assert r["scope"]["files"] == {"gone.py": None}
    assert R.freshness(r, repo)[0] == "fresh"           # missing at run time, still missing now
    assert R.freshness(mk(repo, scope_paths=[]), repo)[0] == "unscoped"


def test_unverified_cannot_complete(repo):
    ok, why = R.may_complete(mk(repo, stdout="ok\n"), repo)
    assert not ok and "unverified" in why
