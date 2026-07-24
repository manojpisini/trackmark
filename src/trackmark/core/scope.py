"""User-selected exclusions: paths/globs hidden from Trailmark's tree, treemap, map, scans and hotspots.
Agents may still read excluded paths when the user explicitly asks - this only limits what Trailmark itself processes and displays."""
import fnmatch, os


def is_excluded(rel, pats):
    rel = str(rel).replace("\\", "/").strip("/")
    for p in pats or ():
        p = str(p).strip().replace("\\", "/")
        if not p: continue
        q = p.rstrip("/")
        if any(c in q for c in "*?["):
            if fnmatch.fnmatch(rel, q) or fnmatch.fnmatch(rel, q + "/*") or fnmatch.fnmatch(rel.rsplit("/", 1)[-1], q): return True
        elif rel == q or rel.startswith(q + "/") or ("/" not in q and q in rel.split("/")): return True
    return False


def walk(root, exclude=(), skip=()):
    """os.walk that prunes skipped and excluded directories (never descends into them) and filters excluded files."""
    root = str(root)
    for d, ds, fs in os.walk(root):
        rel = os.path.relpath(d, root).replace("\\", "/"); rel = "" if rel == "." else rel
        ds[:] = [x for x in ds if x not in skip and not is_excluded((rel + "/" + x).lstrip("/"), exclude)]
        yield d, ds, [f for f in fs if not is_excluded((rel + "/" + f).lstrip("/"), exclude)]
