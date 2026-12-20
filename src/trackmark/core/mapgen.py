"""Map generator: parse the project ONCE in the background and write .tm/MAP.json (graph + analysis + precomputed layout).
The dashboard only reads and draws that file - no parsing, no layout work in the browser. Humans/agents can enrich it via .tm/map.overrides.json."""
import fnmatch, hashlib, json, math, os, random, time
from pathlib import Path
from trackmark.core import codebase
from trackmark.core import graph as G
from trackmark.core import scope

OV = "map.overrides.json"


def overrides(root):
    try: return json.loads((root / ".tm" / OV).read_text("utf-8"))
    except (OSError, ValueError): return {}


def trailofbits_enrichment(root):
    """Optionally ingest Trail of Bits `trailmark` JSON export (.trailmark/analysis.json or .tm/trailofbits.json) to enrich relational/call-graph edges."""
    for cand in (root / ".tm" / "trailofbits.json", root / ".trailmark" / "analysis.json"):
        if cand.is_file():
            try:
                data = json.loads(cand.read_text("utf-8"))
                if isinstance(data, dict) and ("edges" in data or "call_graph" in data):
                    return data
            except (OSError, ValueError):
                pass
    return None


def fingerprint(root, rules=(), exclude=()):
    """Cheap change detector: names + mtimes + sizes of source files, the rules and the overrides file."""
    from trackmark import langs
    h = hashlib.sha1(json.dumps([rules, list(exclude)], sort_keys=True).encode())
    for d, ds, fs in scope.walk(root, exclude, G.SKIP):
        ds.sort()
        for f in sorted(fs):
            if langs.for_file(f):
                try: st = os.stat(os.path.join(d, f)); h.update(f"{d}/{f}{st.st_mtime_ns}{st.st_size}".encode())
                except OSError: pass
    p = root / ".tm" / OV
    if p.exists(): h.update(str(p.stat().st_mtime_ns).encode())
    return h.hexdigest()[:16]


def force_layout(ids, edges, radius, iters=220, seed=7):
    """Fruchterman-Reingold with node radii: positions for the folder-level graph (n <= ~90, so this is cheap)."""
    n = len(ids)
    if n <= 1: return {i: (0.0, 0.0) for i in ids}
    r = random.Random(seed); R = max(60.0, sum(radius.values()) / n * math.sqrt(n)); k = max(40.0, math.sqrt(4 * R * R / n)); t = R / 4
    pos = {i: [R * math.cos(2 * math.pi * j / n) + r.uniform(-4, 4), R * math.sin(2 * math.pi * j / n) + r.uniform(-4, 4)] for j, i in enumerate(ids)}
    for _ in range(iters):
        dis = {i: [0.0, 0.0] for i in ids}
        for a in range(n):
            for b in range(a + 1, n):
                x, y = ids[a], ids[b]; dx, dy = pos[x][0] - pos[y][0], pos[x][1] - pos[y][1]; d = math.hypot(dx, dy) or 0.01
                f = k * k / max(d - radius[x] - radius[y], 1.0); ux, uy = dx / d, dy / d
                dis[x][0] += ux * f; dis[x][1] += uy * f; dis[y][0] -= ux * f; dis[y][1] -= uy * f
        for s, tg, w in edges:
            dx, dy = pos[s][0] - pos[tg][0], pos[s][1] - pos[tg][1]; d = math.hypot(dx, dy) or 0.01; f = d * d / k * min(3.0, 1 + math.log(w))
            dis[s][0] -= dx / d * f; dis[s][1] -= dy / d * f; dis[tg][0] += dx / d * f; dis[tg][1] += dy / d * f
        for i in ids:
            m = math.hypot(*dis[i]) or 0.01; s = min(m, t) / m; pos[i][0] += dis[i][0] * s; pos[i][1] += dis[i][1] * s
        t *= 0.975
    return {i: (round(p[0], 1), round(p[1], 1)) for i, p in pos.items()}


def build(root, rules=(), exclude=()):
    t0 = time.time(); g = G.graph(root, rules, exclude); ov = overrides(root); ign = ov.get("ignore", []); keep = lambda i: not any(fnmatch.fnmatch(i, x) for x in ign)
    nodes = [dict(n) for n in g["nodes"] if keep(n["id"])]; ids = {n["id"] for n in nodes}; edges = [list(e) for e in g["edges"] if e[0] in ids and e[1] in ids]
    cache_p = root / ".tm" / "map.cache.json"
    try: cache = json.loads(cache_p.read_text("utf-8")) if cache_p.exists() else {}
    except Exception: cache = {}
    new_cache = {}
    for n in nodes:
        n["confidence"] = "exact AST" if str(n.get("l", "")).lower() == "python" else "heuristic"
        try:
            p = root / n["id"]
            st = p.stat()
            ck = f"{st.st_size}:{st.st_mtime_ns}"
            ent = cache.get(n["id"])
            if ent and ent.get("k") == ck:
                n["size"], n["loc"] = ent["size"], ent["loc"]
            else:
                n["size"] = st.st_size
                n["loc"] = sum(1 for _ in open(p, "rb")) if st.st_size < 2_000_000 else 0
            new_cache[n["id"]] = {"k": ck, "size": n["size"], "loc": n["loc"]}
        except OSError: n["size"] = n["loc"] = 0
    try:
        cache_p.parent.mkdir(parents=True, exist_ok=True)
        cache_p.write_text(json.dumps(new_cache), "utf-8")
    except OSError: pass
    for x in ov.get("external", []):
        xid = "ext:" + str(x.get("id", "")); nodes.append({"id": xid, "l": "external", "g": "external", "size": 0, "loc": 0, "label": x.get("label", x.get("id"))}); ids.add(xid)
        edges += [[f, xid, "external"] for f in x.get("links", []) if f in ids]
    for e in ov.get("edges", []):
        if len(e) >= 2 and e[0] in ids and e[1] in ids: edges.append([e[0], e[1], e[2] if len(e) > 2 else "manual"])
    tob = trailofbits_enrichment(root)
    if tob:
        for e in tob.get("edges", []) or tob.get("call_graph", []):
            if isinstance(e, (list, tuple)) and len(e) >= 2 and e[0] in ids and e[1] in ids:
                edges.append([e[0], e[1], "trailofbits"])
                for n in nodes:
                    if n["id"] in (e[0], e[1]): n["confidence"] = "exact AST + trailmark"
    deg = {}
    for e in edges: deg[e[0]] = deg.get(e[0], [0, 0]); deg[e[0]][1] += 1; deg[e[1]] = deg.get(e[1], [0, 0]); deg[e[1]][0] += 1
    for n in nodes: n["fi"], n["fo"] = deg.get(n["id"], [0, 0])
    # folder level: the deepest grouping that still has <= 90 groups
    best = 1
    for d in range(1, 5):
        if len({"/".join(n["id"].split("/")[:-1][:d]) or "." for n in nodes}) > 90 and d > 1: break
        best = d
    key = lambda i: "/".join(i.split("/")[:-1][:best]) or "."
    D = {}
    for n in nodes:
        o = D.setdefault(key(n["id"]), {"id": key(n["id"]), "n": 0, "loc": 0, "langs": {}}); o["n"] += 1; o["loc"] += n["loc"]; o["langs"][n["l"]] = o["langs"].get(n["l"], 0) + 1
        n["d"] = o["id"]
    dw = {}
    for e in edges:
        a, b = key(e[0]), key(e[1])
        if a != b: dw[(a, b)] = dw.get((a, b), 0) + 1
    dedges = [(a, b, w) for (a, b), w in dw.items()]; rad = {k: 7.5 * math.sqrt(v["n"]) + 18 for k, v in D.items()}
    pos = force_layout(sorted(D), dedges, rad)
    for k, v in D.items(): v["l"] = max(v["langs"], key=v["langs"].get); v["x"], v["y"] = pos[k]; del v["langs"]
    by = {}
    for n in nodes: by.setdefault(n["d"], []).append(n)
    for k, ns in by.items():                                                  # files: sunflower spiral around their folder's centre (O(n), no overlap)
        ns.sort(key=lambda n: -(n["loc"] + 40 * n["fi"]))
        for j, n in enumerate(ns): r_, a_ = 7.5 * math.sqrt(j + 0.6), j * 2.399963; n["x"], n["y"] = round(pos[k][0] + r_ * math.cos(a_), 1), round(pos[k][1] + r_ * math.sin(a_), 1)
    pairs = [(e[0], e[1]) for e in edges]; nid = [n["id"] for n in nodes]; deg2 = {x for p in pairs for x in p}
    viol = [(x, y, r.get("why", "")) for r in rules for x, y in pairs if fnmatch.fnmatch(x, r["from"]) and fnmatch.fnmatch(y, r["to"])]
    cycles = G.sccs(nid, pairs)
    orphans = [i for i in nid if i not in deg2 and not i.startswith("ext:")]
    analysis = codebase.analyze(root, nodes, edges, cycles=cycles, orphans=orphans, violations=viol, overrides=ov, exclude=exclude, tob=tob)
    return {"nodes": nodes, "edges": edges, "dirs": {"nodes": list(D.values()), "edges": [{"s": a, "t": b, "w": w} for a, b, w in dedges], "depth": best},
            "langs": sorted({n["l"] for n in nodes}), "cycles": cycles, "orphans": orphans, "violations": viol, "notes": ov.get("notes", {}),
            "analysis": analysis,
            "meta": {"generated": time.strftime("%Y-%m-%dT%H:%M:%S"), "seconds": round(time.time() - t0, 2), "files": len(nodes), "edges": len(edges), "cycles": len(cycles), "by": "script", "overrides": bool(ov.get("edges") or ov.get("external") or ov.get("notes") or ign), "trailofbits": bool(tob)}}


def ensure(root, cfg, force=False):
    """Rebuild MAP.json only when something changed (fingerprint). Returns True if it was rebuilt."""
    root = Path(root); out = root / ".tm" / "MAP.json"; rules = cfg.get("rules", []); ex = cfg.get("exclude", []); fp = fingerprint(root, rules, ex)
    if not force and out.exists():
        try:
            if json.loads((root / ".tm" / "MAP.meta.json").read_text("utf-8")).get("fingerprint") == fp: return False
        except (OSError, ValueError): pass
    m = build(root, rules, ex); m["meta"]["fingerprint"] = fp; out.parent.mkdir(parents=True, exist_ok=True)
    for f, data in ((out, m), (out.with_name("MAP.meta.json"), m["meta"])):
        tmp = f.with_suffix(f.suffix + ".tmp"); tmp.write_text(json.dumps(data, separators=(",", ":")), "utf-8"); os.replace(tmp, f)
    return True
