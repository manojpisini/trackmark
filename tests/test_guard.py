import pytest
from starlette.applications import Starlette
from starlette.responses import JSONResponse, PlainTextResponse
from starlette.routing import Route, WebSocketRoute
from starlette.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from trackmark.server.guard import LocalGuard, new_tokens

PORT = 8765
BASE = f"http://127.0.0.1:{PORT}"
OK_ORIGIN = {"Origin": BASE}


async def state(_): return JSONResponse({"x": 1})
async def mutate(_): return JSONResponse({"changed": True})
async def health(_): return PlainTextResponse("ok")
async def term(ws):
    await ws.accept(); await ws.send_text("shell"); await ws.close()


def make(terminal=False):
    inner = Starlette(routes=[
        Route("/api/state", state), Route("/api/set", mutate, methods=["POST"]),
        Route("/healthz", health), WebSocketRoute("/terminal", term)])
    tokens = new_tokens(terminal=terminal)
    return TestClient(LocalGuard(inner, port=PORT, tokens=tokens), base_url=BASE), tokens


def auth(t): return {"Authorization": f"Bearer {t}"}


def test_health_is_open_but_host_checked():
    c, _ = make()
    assert c.get("/healthz").status_code == 200
    assert c.get("/healthz", headers={"Host": "evil.example:8765"}).status_code == 403


def test_view_requires_token():
    c, t = make()
    assert c.get("/api/state").status_code == 401
    assert c.get("/api/state", headers=auth("wrong")).status_code == 401
    assert c.get("/api/state", headers=auth(t["view"])).json() == {"x": 1}


@pytest.mark.parametrize("host", ["evil.example:8765", "127.0.0.1:9999", "127.0.0.1", "localhost.evil.com:8765"])
def test_dns_rebinding_rejected(host):
    c, t = make()
    r = c.get("/api/state", headers={**auth(t["view"]), "Host": host})
    assert r.status_code in (400, 403)


def test_ipv6_and_localhost_hosts_allowed():
    c, t = make()
    for host in (f"localhost:{PORT}", f"[::1]:{PORT}"):
        assert c.get("/api/state", headers={**auth(t["view"]), "Host": host}).status_code == 200


def test_cross_origin_rejected_even_with_token():
    c, t = make()
    for o in ("https://evil.example", "null", "http://127.0.0.1:9999"):
        r = c.post("/api/set", headers={**auth(t["control"]), "Origin": o})
        assert r.status_code == 403 and r.json()["reason"] == "origin"
    assert c.get("/api/state", headers={**auth(t["view"]), "Sec-Fetch-Site": "cross-site"}).status_code == 403


def test_mutation_needs_control_level():
    c, t = make()
    assert c.post("/api/set", headers={**auth(t["view"]), **OK_ORIGIN}).status_code == 401
    assert c.post("/api/set", headers={**auth(t["control"]), **OK_ORIGIN}).json() == {"changed": True}


def test_token_bootstrap_sets_cookie_and_strips_token():
    c, t = make()
    r = c.get(f"/api/state?token={t['control']}&a=1", follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"] == "/api/state?a=1"
    assert "HttpOnly" in r.headers["set-cookie"] and "SameSite=Strict" in r.headers["set-cookie"]
    assert c.get("/api/state").json() == {"x": 1}  # cookie jar now authenticates
    assert c.post("/api/set", headers=OK_ORIGIN).json() == {"changed": True}


def test_bad_bootstrap_token_not_accepted():
    c, _ = make()
    assert c.get("/api/state?token=nope", follow_redirects=False).status_code == 401


def _ws_ok(c, headers):
    try:
        with c.websocket_connect("/terminal", headers=headers) as ws:
            return ws.receive_text() == "shell"
    except WebSocketDisconnect:
        return False


def test_websocket_rules():
    # TestClient always sends Host: testserver on websockets, so set it explicitly.
    c, t = make(terminal=True)
    good = {"Host": f"127.0.0.1:{PORT}", "Origin": BASE, **auth(t["terminal"])}
    assert _ws_ok(c, good)  # positive control: each variant below differs by ONE thing
    with c.websocket_connect(f"/terminal?t={t['terminal']}", headers={"Host": f"127.0.0.1:{PORT}", "Origin": BASE}) as ws:
        assert ws.receive_text() == "shell"  # browser WebSocket clients send credentials in the URL
    assert not _ws_ok(c, {k: v for k, v in good.items() if k != "Origin"})        # origin required
    assert not _ws_ok(c, {**good, "Origin": "https://evil.example"})              # cross-site
    assert not _ws_ok(c, {k: v for k, v in good.items() if k != "Authorization"}) # no token
    assert not _ws_ok(c, {**good, **auth(t["control"])})                          # level too low
    assert not _ws_ok(c, {**good, "Host": "evil.example:8765"})                   # rebinding


def test_terminal_disabled_by_default():
    c, t = make(terminal=False)
    assert not _ws_ok(c, {"Host": f"127.0.0.1:{PORT}", "Origin": BASE, **auth(t["control"])})


def test_security_headers_present():
    c, t = make()
    r = c.get("/api/state", headers=auth(t["view"]))
    assert r.headers["x-frame-options"] == "DENY" and r.headers["cache-control"] == "no-store"
