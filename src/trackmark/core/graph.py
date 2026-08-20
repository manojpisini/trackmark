"""Dependency-graph builder (no web deps, so it is unit-testable). Language knowledge lives in langs/."""
import fnmatch, json, os, re
from trackmark.core import scope
from pathlib import Path

SKIP = {".git", "node_modules", ".venv", "venv", "__pycache__", "target", "dist", "build", ".next", ".idea", ".vscode", ".mypy_cache", ".pytest_cache", "vendor", ".tm"}


def sccs(nodes, edges):
    """Strongly-connected components with >1 node = import cycles (iterative Tarjan: safe on deep graphs)."""
    adj = {n: [] for n in nodes}
    for a, b in edges: adj[a].append(b)
    idx, low, on, st, out, c = {}, {}, set(), [], [], [0]
    for s0 in nodes:
        if s0 in idx: continue
        idx[s0] = low[s0] = c[0]; c[0] += 1; st.append(s0); on.add(s0); work = [(s0, iter(adj[s0]))]
        while work:
            v, it = work[-1]
            for w in it:
                if w not in idx: idx[w] = low[w] = c[0]; c[0] += 1; st.append(w); on.add(w); work.append((w, iter(adj[w]))); break
                if w in on: low[v] = min(low[v], idx[w])
            else:
                work.pop()
                if work: low[work[-1][0]] = min(low[work[-1][0]], low[v])
                if low[v] == idx[v]:
                    comp = []
                    while True:
                        w = st.pop(); on.discard(w); comp.append(w)
                        if w == v: break
                    if len(comp) > 1: out.append(sorted(comp))
    return out


def graph(ROOT, rules=(), exclude=()):
    """Project-internal dependency graph via per-language plugins in langs/. Contents are parsed in memory only; paths + sizes are returned."""
    from trackmark import langs
    fs = []
    for d, ds, names in os.walk(ROOT):
        rd_ = os.path.relpath(d, ROOT).replace("\\", "/").replace(".", "", 1) if d == str(ROOT) else os.path.relpath(d, ROOT).replace("\\", "/")
        ds[:] = [x for x in ds if x not in SKIP and not scope.is_excluded((rd_ + "/" + x).lstrip("/"), exclude)]
        fs += [os.path.relpath(os.path.join(d, n), ROOT).replace("\\", "/") for n in names if langs.for_file(n)]
    fs = sorted((f for f in fs if not scope.is_excluded(f, exclude)), key=lambda x: (x.count("/"), x))[:2000]; idx = set(fs); bydir, sx, dsx = {}, {}, {}
    nm = lambda m: m.__name__.split(".")[-1]
    for f in fs:
        bydir.setdefault(os.path.dirname(f), []).append(f); stem = os.path.splitext(f)[0]
        if os.path.basename(stem) in ("index", "mod", "__init__"): stem = os.path.dirname(stem)
        ps = stem.split("/")
        for k in range(len(ps)):
            for L in [nm(m) for m in langs.for_file(f)] + ["*"]: sx.setdefault((L, "/".join(ps[k:])), f)
    for d in sorted(bydir, key=len):
        ps = d.split("/")
        for k in range(len(ps)): dsx.setdefault("/".join(ps[k:]), bydir[d][0])
    ALL = list(langs.BY_EXT)
    AL = []  # import aliases: tsconfig/jsconfig paths + baseUrl, and monorepo workspace package names
    def jload(p):
        try: return json.loads(re.sub(r"/\*.*?\*/|(?<!:)//[^\n]*", "", (ROOT / p).read_text("utf-8"), flags=re.S))
        except (OSError, ValueError): return {}
    for cf in ("tsconfig.json", "jsconfig.json", "tsconfig.base.json"):
        co = jload(cf).get("compilerOptions", {}); bu = co.get("baseUrl", ".").strip("./")
        for k, v in (co.get("paths") or {}).items():
            if v: AL.append((k.rstrip("*"), os.path.normpath(os.path.join(bu, v[0].rstrip("*"))).replace("\\", "/").strip("./") + ("/" if k.endswith("*") else "")))
        if "baseUrl" in co: AL.append(("", bu + "/" if bu else ""))
    gm = re.search(r"^module\s+(\S+)", (ROOT / "go.mod").read_text("utf-8", "ignore") if (ROOT / "go.mod").exists() else "", re.M); GOMOD = gm[1] if gm else None
    for f in fs:
        if os.path.basename(f) == "package.json" and (n := jload(f).get("name")):
            dn_ = os.path.dirname(f); AL += [(n + "/", dn_ + "/" if dn_ else ""), (n, dn_)]
    def first(q): return next((c for c in [q] + [q + e for e in ALL] + [f"{q}/{n}{e}" for n in ("index", "mod", "__init__") for e in ALL] if c in idx), None) or (bydir.get(q) or [None])[0]
    def res(lm, f, kind, tgt):
        dn = os.path.dirname(f); tgt = re.sub(r"^\$\{?\w+\}?/", "", tgt.strip().replace("\\", "/"))
        if kind == "spec":
            if tgt.startswith("."): kind = "path"
            else:
                for pre, dst in AL:
                    h = first((dst + tgt[len(pre):]).rstrip("/")) if (pre == "" or pre.endswith("/")) and tgt.startswith(pre) else first(dst) if dst and tgt == pre else None
                    if h: return h
                return None
        if kind == "path":
            if re.match(r"^(\w+:|//)", tgt): return None
            return first(os.path.normpath(os.path.join(dn, tgt)).replace("\\", "/")) or sx.get(("*", os.path.splitext(tgt.lstrip("./"))[0]))
        if kind == "dir": return dsx.get(tgt)
        sep = getattr(lm, "SEP", "."); dots = len(tgt) - len(tgt.lstrip(".")) if sep == "." else 0
        ps = [x for x in tgt.lstrip(".").split(sep) if x]
        if getattr(lm, "SNAKE", 0): ps = [re.sub(r"(?<!^)(?=[A-Z])", "_", x).lower() for x in ps]
        if kind == "go":
            if GOMOD and tgt.startswith(GOMOD + "/"):  # exact: module-relative package dir
                h = dsx.get(tgt[len(GOMOD) + 1:])
                if h and os.path.dirname(h) != dn: return h
            for i in range(len(ps) - 1 if len(ps) > 1 else 1):
                h = dsx.get("/".join(ps[i:]))
                if h and os.path.dirname(h) != dn: return h
            return None
        for i in range(len(ps), 0, -1):
            q = "/".join(ps[:i]); h = first(os.path.normpath(os.path.join(dn, *([".."] * (dots - 1)), q)).replace("\\", "/")) if dots else sx.get((nm(lm), q))
            if h: return h
    edges = set()
    for f in fs:
        try:
            if os.path.getsize(ROOT / f) > 400_000: continue
            t = (ROOT / f).read_text("utf-8", "ignore")
        except OSError: continue
        for lm in langs.for_file(f):
            for pat, kind in lm.RX:
                for m in re.finditer(pat, t, re.M):
                    h = res(lm, f, kind, m[1])
                    if h and h != f: edges.add((f, h))
    L = lambda f: nm(langs.for_file(f)[0])
    E = sorted(edges); deg = {}
    for x, y in E: deg[x] = deg.get(x, 0) + 1; deg[y] = deg.get(y, 0) + 1
    viol = [(x, y, r.get("why", "")) for r in rules for x, y in E if fnmatch.fnmatch(x, r["from"]) and fnmatch.fnmatch(y, r["to"])]
    return {"nodes": [{"id": f, "g": f.split("/")[0] if "/" in f else ".", "l": L(f)} for f in fs], "edges": E, "langs": sorted({L(f) for f in fs}),
            "cycles": sccs(fs, E), "orphans": [f for f in fs if f not in deg], "violations": viol, "truncated": len(fs) >= 2000}
