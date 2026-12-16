"""Pure-ASGI guard for a localhost dashboard: Host, Origin, token, permission levels.

Pure ASGI (not BaseHTTPMiddleware) so it also covers WebSockets and does not
buffer Server-Sent Events.
"""

from __future__ import annotations

import hmac
import json
import secrets
from collections.abc import Awaitable, Callable, Mapping, MutableMapping
from http.cookies import SimpleCookie
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit

Scope = MutableMapping[str, Any]
Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]
ASGIApp = Callable[[Scope, Receive, Send], Awaitable[None]]

LEVELS = ("view", "control", "terminal")  # each level implies the ones before it
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
LOOPBACK_NAMES = frozenset({"127.0.0.1", "localhost", "::1"})
COOKIE_PREFIX = "tm_"
_BASE_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
    (b"content-security-policy", b"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:"),
]


def new_tokens(*, terminal: bool = False) -> dict[str, str]:
    """Fresh per-session tokens. The terminal token exists only when explicitly enabled."""
    levels = LEVELS if terminal else LEVELS[:2]
    return {lvl: secrets.token_urlsafe(32) for lvl in levels}


class LocalGuard:
    def __init__(
        self,
        app: ASGIApp,
        *,
        port: int,
        tokens: Mapping[str, str],
        terminal_prefix: str = "/terminal",
        open_paths: frozenset[str] = frozenset({"/healthz"}),
        extra_hosts: frozenset[str] = frozenset(),
    ) -> None:
        if "view" not in tokens or any(t not in LEVELS for t in tokens):
            raise ValueError("tokens must use levels view/control/terminal and include 'view'")
        self.app, self.port = app, port
        self.tokens = dict(tokens)
        self.terminal_prefix = terminal_prefix
        self.open_paths = open_paths
        self.names = LOOPBACK_NAMES | {h.lower() for h in extra_hosts}

    # ---- checks -------------------------------------------------------------
    def _host_ok(self, host: str) -> bool:
        host = host.strip().lower()
        if host.startswith("["):  # [::1]:8765
            end = host.find("]")
            name, rest = host[1:end], host[end + 1 :]
            port = rest[1:] if rest.startswith(":") else ""
        else:
            name, _, port = host.partition(":")
        return name in self.names and port == str(self.port)

    def _origin_ok(self, origin: str) -> bool:
        try:
            u = urlsplit(origin)
            return (
                u.scheme in ("http", "https")
                and (u.hostname or "").lower() in self.names
                and u.port == self.port
            )
        except ValueError:
            return False

    def _required(self, scope: Scope) -> str:
        path = scope["path"]
        if path == self.terminal_prefix or path.startswith(self.terminal_prefix + "/"):
            return "terminal"
        if scope["type"] == "http" and scope["method"] not in SAFE_METHODS:
            return "control"
        return "view"

    def _level_of(self, credential: str) -> str | None:
        found = None
        for lvl, tok in self.tokens.items():  # no early exit: constant-time-ish
            if hmac.compare_digest(credential.encode(), tok.encode()):
                found = lvl
        return found

    def _credentials(self, headers: Mapping[str, str]) -> list[str]:
        out: list[str] = []
        auth = headers.get("authorization", "")
        if auth[:7].lower() == "bearer ":
            out.append(auth[7:].strip())
        if headers.get("x-tm-token"):
            out.append(headers["x-tm-token"].strip())
        if headers.get("cookie"):
            jar: SimpleCookie = SimpleCookie()
            try:
                jar.load(headers["cookie"])
            except Exception:  # malformed cookie header: ignore it
                return out
            out += [m.value for k, m in jar.items() if k.startswith(COOKIE_PREFIX)]
        return out

    # ---- responses ----------------------------------------------------------
    async def _deny(self, scope: Scope, receive: Receive, send: Send, status: int, why: str) -> None:
        if scope["type"] == "websocket":
            await receive()  # websocket.connect
            await send({"type": "websocket.close", "code": 1008})
            return
        body = json.dumps({"error": "forbidden", "reason": why}).encode()
        await send({"type": "http.response.start", "status": status,
                    "headers": [*_BASE_HEADERS, (b"content-type", b"application/json"),
                                (b"cache-control", b"no-store"),
                                (b"content-length", str(len(body)).encode())]})  # fmt: skip
        await send({"type": "http.response.body", "body": body})

    # ---- entry point --------------------------------------------------------
    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            return await self.app(scope, receive, send)

        raw = scope["headers"]
        h = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in raw}
        if sum(1 for k, _ in raw if k in (b"host", b"origin")) != (2 if "origin" in h else 1):
            return await self._deny(scope, receive, send, 400, "duplicate-header")
        if not self._host_ok(h.get("host", "")):  # DNS rebinding
            return await self._deny(scope, receive, send, 403, "host")
        if h.get("sec-fetch-site", "same-origin") not in ("same-origin", "none"):
            return await self._deny(scope, receive, send, 403, "cross-site")
        origin = h.get("origin")
        if scope["type"] == "websocket" and origin is None:
            return await self._deny(scope, receive, send, 403, "origin-required")
        if origin is not None and not self._origin_ok(origin):  # CSWSH / CSRF
            return await self._deny(scope, receive, send, 403, "origin")

        is_get = scope["type"] == "http" and scope["method"] == "GET"
        if is_get and scope["path"] in self.open_paths:
            return await self._pass(scope, receive, send)

        level = self._required(scope)
        if level not in self.tokens:
            return await self._deny(scope, receive, send, 403, f"{level}-disabled")

        if is_get:  # one-time bootstrap: /?token=...  ->  cookie + clean redirect
            query = parse_qsl(scope.get("query_string", b"").decode("latin-1"))
            given = next((v for k, v in query if k == "token"), None)
            if given and (lvl := self._level_of(given)):
                rest = urlencode([(k, v) for k, v in query if k != "token"])
                where = scope["path"] + (f"?{rest}" if rest else "")
                cookie = f"{COOKIE_PREFIX}{lvl}={given}; HttpOnly; SameSite=Strict; Path=/"
                await send({"type": "http.response.start", "status": 303,
                            "headers": [*_BASE_HEADERS, (b"location", where.encode()),
                                        (b"set-cookie", cookie.encode()),
                                        (b"cache-control", b"no-store"),
                                        (b"content-length", b"0")]})  # fmt: skip
                return await send({"type": "http.response.body", "body": b""})

        need = LEVELS.index(level)
        credentials = self._credentials(h)
        if scope["type"] == "websocket" and scope["path"] == self.terminal_prefix:
            query = dict(parse_qsl(scope.get("query_string", b"").decode("latin-1")))
            if query.get("t"):
                credentials.append(query["t"])
        ok = any((lv := self._level_of(c)) is not None and LEVELS.index(lv) >= need
                 for c in credentials)  # fmt: skip
        if not ok:
            return await self._deny(scope, receive, send, 401, "token")
        await self._pass(scope, receive, send)

    async def _pass(self, scope: Scope, receive: Receive, send: Send) -> None:
        sensitive = scope["path"].startswith(("/api", "/events"))

        async def send_wrapped(msg: Message) -> None:
            if msg["type"] == "http.response.start":
                extra = list(_BASE_HEADERS)
                if sensitive:
                    extra.append((b"cache-control", b"no-store"))
                msg = {**msg, "headers": [*msg.get("headers", []), *extra]}
            await send(msg)

        await self.app(scope, receive, send_wrapped)
