import pytest


@pytest.fixture(autouse=True)
def _home(tmp_path_factory, monkeypatch):
    monkeypatch.setenv("PYTHONUTF8", "1")
    monkeypatch.setenv("TRAILMARK_HOME", str(tmp_path_factory.mktemp("tmhome")))  # tests must never touch the real ~/.trailmark
