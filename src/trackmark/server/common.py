"""Shared Starlette server utilities: deterministic static caching, bounded SSE queues, and HTML shell rendering."""
from __future__ import annotations

import asyncio
from pathlib import Path
from starlette.responses import JSONResponse
from starlette.staticfiles import StaticFiles


class CachedStaticFiles(StaticFiles):
    """StaticFiles with explicit Cache-Control headers to prevent heuristic browser caching."""

    def __init__(self, *args, cache_control: str = "no-cache", **kwargs):
        super().__init__(*args, **kwargs)
        self._cache_control = cache_control

    async def get_response(self, path: str, scope):
        resp = await super().get_response(path, scope)
        resp.headers.setdefault("Cache-Control", self._cache_control)
        return resp


def render_html_shell(web_dir: Path, filename: str, token: str, assets: tuple[str, ...], extra: dict[str, str] | None = None) -> str:
    """Read an HTML shell, inject the per-session token and ?v=<mtime_ns> cache-busters."""
    html = (web_dir / filename).read_text("utf-8").replace("__TOKEN__", token)
    for k, v in (extra or {}).items():
        html = html.replace(k, v)
    for asset in assets:
        ap = web_dir / asset.lstrip("/")
        ver = int(ap.stat().st_mtime_ns) if ap.exists() else 0
        html = html.replace(asset, f"{asset}?v={ver}")
    return html


def bounded_enqueue(q: asyncio.Queue, msg: str) -> None:
    """Enqueue an SSE message without blocking; drop oldest if the client tab is stalled."""
    if q.full():
        try:
            q.get_nowait()
        except asyncio.QueueEmpty:
            pass
    try:
        q.put_nowait(msg)
    except asyncio.QueueFull:
        pass


async def healthz(_r):
    from trackmark._version import __version__
    return JSONResponse({"ok": True, "version": __version__})
