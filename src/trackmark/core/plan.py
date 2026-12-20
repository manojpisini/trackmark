"""The plan engine: parse the Markdown plan, regenerate the progress table, lint, forecast, and the pure md->md writers (tasks, phases, milestones, logs) that every writer shares."""
from trackmark.core.base import *  # noqa: F401,F403


def parse(md):
    ph, log, cur, inlog, skip = [], [], None, False, False
    for ln in md.splitlines():
        if re.search(r"<!-- (BRIEF|SCHEDULE|PROGRESS):BEGIN -->", ln): skip = True; continue
        if re.search(r"<!-- (BRIEF|SCHEDULE|PROGRESS):END -->", ln): skip = False; continue
        if skip: continue
        if "<!-- LOG:BEGIN -->" in ln: inlog = True; continue
        if "<!-- LOG:END -->" in ln: inlog = False; continue
        if inlog:
            if re.match(r"^\| (L-\d+ \| )?\d{4}-\d\d-\d\d[ T\d:]*\|", ln):
                c = [x.strip() for x in ln.strip().strip("|").split("|")]; r = Row()
                if c[0].startswith("L-") and len(c) >= 5: r.extend([c[1], c[2], c[3], "|".join(c[5:])]); r.id, r.level = c[0], c[4]
                else: r.extend(c[:3] + ["|".join(c[3:])]); r.id = f"L-{len(log) + 1:04d}"
                sm = re.search(r"\[(\w+)\]", r[2]); r.level = r.level if r.level in ("info", "ok", "warn", "error") else LV.get(sm[1] if sm else "", "info")
                cm_ = re.search(r"\s*\[commit ([0-9a-f]{7,40})\]", r[3]); r.commit = cm_[1] if cm_ else ""
                if cm_: r[3] = (r[3][:cm_.start()] + r[3][cm_.end():]).strip()
                log.append(r)
            continue
        if (m := PHASE.match(ln)):
            sm = SRC.search(m[2]); cur = {"id": m[1], "title": SRC.sub("", m[2]).strip(), "src": sm[1] if sm else "initial", "exit": "", "est": "", "tasks": []}; ph.append(cur); continue
        if (m := EXIT.match(ln)) and cur: cur["exit"], cur["est"] = m[1], m[2] or ""; continue
        if (m := TASK.match(ln)) and cur:
            af, es, sm = AFTER.search(m[3]), EST.search(m[3]), SRC.search(m[3])  # optional inline metadata: "(after: P1.01)" "(est: 2h)" "(src: user)"
            cur["tasks"].append({"id": m[2], "t": SRC.sub("", EST.sub("", AFTER.sub("", m[3]))).strip(), "s": ST[m[1]], "src": sm[1] if sm else "initial",
                                 "deps": [x.strip() for x in af[1].split(",") if x.strip()] if af else [], "est": round(float(es[1]) * {"m": 1 / 60, "h": 1, "d": 6}[es[2]], 2) if es else None})
    return [p for p in ph if p["tasks"] or p["exit"]], log


def cnt(ts): return {k: sum(t["s"] == k for t in ts) for k in ST.values()}


def table(ph, eol):
    r = ["| Phase | Done | WIP | Blocked | Total | % |", "|---|---|---|---|---|---|"]
    al = []
    for p in ph:
        c, n = cnt(p["tasks"]), len(p["tasks"]); al += p["tasks"]
        r.append(f"| {p['id']} {p['title']} | {c['done']} | {c['wip']} | {c['blocked']} | {n} | {100*c['done']//max(n,1)}% |")
    c, n = cnt(al), len(al)
    r.append(f"| **TOTAL** | **{c['done']}** | {c['wip']} | {c['blocked']} | **{n}** | **{100*c['done']//max(n,1)}%** |")
    return eol.join(r)


def sync(root, cfg, write=True):
    f = root / cfg["plan"]; md = f.read_bytes().decode("utf-8"); eol = "\r\n" if "\r\n" in md else "\n"
    ph, _ = parse(md)
    pat = re.compile(r"<!-- PROGRESS:BEGIN -->.*?<!-- PROGRESS:END -->", re.S)
    if not pat.search(md): sys.exit("PROGRESS markers missing in plan")
    md2 = pat.sub(lambda _: f"<!-- PROGRESS:BEGIN -->{eol}{table(ph, eol)}{eol}<!-- PROGRESS:END -->", md)
    if write and md2 != md: wr(f, md2)
    return md, md2


def lint(ph, log):
    ids, w = [t["id"] for p in ph for t in p["tasks"]], []
    w += [f"duplicate task id {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    done_logged = {re.match(r"(\S+)", r[2])[1] for r in log if "[done]" in r[2]}
    w += [f"{t['id']} is [x] with no log evidence" for p in ph for t in p["tasks"] if t["s"] == "done" and t["id"] not in done_logged]
    if sum(t["s"] == "wip" for p in ph for t in p["tasks"]) > 1: w.append("more than one task in progress")
    for t in (t for p in ph for t in p["tasks"] if t["s"] == "wip"):
        r = next((x for x in reversed(log) if x[2].startswith(t["id"] + " [wip]")), None)
        try: h = (dt.datetime.now() - dt.datetime.fromisoformat(r[0].replace(" ", "T"))).total_seconds() / 3600 if r else 0
        except ValueError: h = 0
        if h > 8: w.append(f"{t['id']} in progress for {h:.0f}h (stale? finish, block, or reset it)")
    byid = {t["id"]: t for p in ph for t in p["tasks"]}
    for t in byid.values():
        for d in t["deps"]:
            if d not in byid: w.append(f"{t['id']} waits on unknown task {d}")
            elif t["s"] in ("wip", "done") and byid[d]["s"] != "done": w.append(f"{t['id']} started before its dependency {d} is done")
    def visit(n, path):
        if n in path: return path[path.index(n):] + [n]
        for d in byid.get(n, {"deps": []})["deps"]:
            if d in byid and (c := visit(d, path + [n])): return c
    for n in byid:
        if (c := visit(n, [])): w.append("dependency cycle: " + " -> ".join(c)); break
    return w


def ready(al):
    done = {t["id"] for t in al if t["s"] == "done"}; return [t for t in al if t["s"] == "open" and all(d in done for d in t["deps"])]


def cycle_hours(log):
    ev = {}
    for d, a, t, n in log:
        if m := re.match(r"(\S+) \[(\w+)\]", t):
            try: ev.setdefault(m[1], []).append((dt.datetime.fromisoformat(d.replace(" ", "T")), m[2]))
            except ValueError: pass
    out = []
    for es in ev.values():
        a = next((x[0] for x in es if x[1] == "wip"), None); b = next((x[0] for x in reversed(es) if x[1] == "done"), None)
        if a and b and b > a: out.append((b - a).total_seconds() / 3600)
    return out


def forecast(ph, log, cfg=None, sims=600):
    """Monte-Carlo finish dates: remaining tasks sampled from your own finished-task durations (or their (est: ..) tags). Calendar days = hours / work_hours per day; weekends are not modelled."""
    left = [t for p in ph for t in p["tasks"] if t["s"] != "done"]; today = dt.date.today()
    if not left: return {"p50": str(today), "p80": str(today), "p95": str(today), "basis": "complete", "left": 0}
    hist = [min(h, 16.0) for h in cycle_hours(log)]; rnd = random.Random(7); wh = float((cfg or {}).get("work_hours", 6)) or 6; tot = []
    for _ in range(sims):
        s_ = 0.0
        for t in left: s_ += t["est"] * rnd.lognormvariate(0, 0.3) if t.get("est") else (rnd.choice(hist) if hist else rnd.choice([2.0, 4.0, 8.0]))
        tot.append(s_)
    tot.sort(); at = lambda q: str(today + dt.timedelta(days=math.ceil(tot[int(q * (sims - 1))] / wh)))
    if len(hist) < 3:
        cal = f"insufficient data ({len(hist)}/3 finished)"
    else:
        est_map = {t["id"]: t["est"] for p in ph for t in p["tasks"] if t.get("est") and t["s"] == "done"}
        done_ids = []
        for _, _, s_, _ in log:
            m = re.match(r"(\S+) \[done\]", s_)
            if m and m[1] in est_map:
                done_ids.append(m[1])
        paired = [(h_, est_map[tid]) for tid, h_ in zip(done_ids, hist) if tid in est_map] if est_map else []
        if paired:
            hits = sum(1 for act, est in paired if act <= est * 1.3)
            cal = f"{hits}/{len(paired)} within p80 ({100 * hits // len(paired)}%)"
        else:
            cal = f"{len(hist)} samples"
    return {"p50": at(.5), "p80": at(.8), "p95": at(.95), "left": len(left), "calibration": cal, "basis": f"{len(hist)} finished tasks" if hist else "defaults (no history yet)"}


def docs_info(root):
    d = root / ".tm" / "docs"
    return {p.name: "<!-- TEMPLATE" not in p.read_text("utf-8", "ignore")[:600] for p in sorted(d.glob("*.md"))} if d.exists() else {}


def map_meta(root):
    try: return json.loads((root / ".tm" / "MAP.meta.json").read_text("utf-8"))
    except (OSError, ValueError): return None


def block(md, tag):
    m = re.search(rf"<!-- {tag}:BEGIN -->\r?\n?(.*?)<!-- {tag}:END -->", md, re.S); return m[1].strip() if m else None


def put(md, tag, body):
    eol = "\r\n" if "\r\n" in md else "\n"; pat = re.compile(rf"<!-- {tag}:BEGIN -->.*?<!-- {tag}:END -->", re.S)
    new = f"<!-- {tag}:BEGIN -->{eol}{body.strip()}{eol}<!-- {tag}:END -->"
    return pat.sub(lambda _: new, md, 1) if pat.search(md) else md.rstrip() + eol * 2 + new + eol


def profile(root):
    f = root / "AGENTS.md"
    return dict(re.findall(r"^(\w+):[ \t]*(.*)$", block(f.read_text("utf-8"), "PROFILE") or "", re.M)) if f.exists() else {}


def set_profile(root, d):
    f = root / "AGENTS.md"; md = f.read_text("utf-8") if f.exists() else "# AGENTS.md\n"; cur = profile(root)
    cur.update({k: " ".join(str(v).split()) for k, v in d.items() if k in PKEYS and str(v).strip()})
    wr(f, put(md, "PROFILE", "```\n" + "\n".join(f"{k}: {cur.get(k, 'TODO')}" for k in PKEYS) + "\n```"))


def set_brief(root, cfg, text):
    f = root / cfg["plan"]; wr(f, put(f.read_text("utf-8"), "BRIEF", text.strip() or "TODO: goal, scope, non-goals"))


def setup_needs(root, md):
    p = profile(root); return {"profile": any(p.get(k, "TODO") == "TODO" for k in ("Language", "Build", "Test")), "brief": "TODO" in (block(md, "BRIEF") or "TODO")}


def schedule(md, ph):
    rows, today = [], dt.date.today()
    for ln in (block(md, "SCHEDULE") or "").splitlines():
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        try: due = dt.date.fromisoformat(c[1])
        except (IndexError, ValueError): continue
        ids = [x.strip() for x in c[2].split(",") if x.strip()] if len(c) > 2 else []
        ts = [t for p in ph if p["id"] in ids for t in p["tasks"]]; pct = 100 * sum(t["s"] == "done" for t in ts) // len(ts) if ts else 0
        st = "done" if ts and pct == 100 else "late" if due < today else "at-risk" if (due - today).days <= 7 and pct < 75 else "on-track"
        rows.append({"name": c[0], "due": c[1], "phases": ids, "pct": pct, "status": st, "note": c[3] if len(c) > 3 else ""})
    return rows


def append_log(root, md, agent, subject, note, level="", detail=""):
    """Append a log row with a stable ID (L-0001, ...). `detail` (text or @file) is stored in .tm/logs/<ID>.md and shown expandable on the dashboard."""
    eol = "\r\n" if "\r\n" in md else "\n"; lid = f"L-{len(parse(md)[1]) + 1:04d}"
    if level and level not in ("info", "ok", "warn", "error"): sys.exit("--level must be info, ok, warn or error")
    if detail:
        try: txt = Path(detail[1:]).read_text("utf-8") if detail.startswith("@") else detail
        except OSError as e: sys.exit(f"cannot read detail file: {e}")
        d = root / ".tm" / "logs"; d.mkdir(parents=True, exist_ok=True); (d / f"{lid}.md").write_text(txt.strip() + "\n", "utf-8")
    row = f"| {lid} | {dt.datetime.now():%Y-%m-%d %H:%M} | {agent} | {subject} | {level} | {' '.join(str(note).split()).replace('|', '/')} |"
    return md.replace("<!-- LOG:END -->", row + eol + "<!-- LOG:END -->", 1), lid


def set_box(md, tid, ch): return re.sub(r"^(\s*- )\[[ x~!]\]( \*\*" + re.escape(tid) + r"\*\*)", lambda m: f"{m[1]}[{ch}]{m[2]}", md, count=1, flags=re.M)


def md_add_task(md, pid, text, at=None):
    eol = "\r\n" if "\r\n" in md else "\n"; ph, _ = parse(md); p = next((x for x in ph if x["id"] == pid), None)
    if not p: sys.exit(f"unknown phase {pid}; phases: {[x['id'] for x in ph]} (create one: phase ID \"Title\")")
    nid = f"{pid}.{max((int(t['id'].rsplit('.', 1)[1]) for t in p['tasks']), default=0) + 1:02d}"; ls = md.splitlines(keepends=True); line = f"- [ ] **{nid}** {text}{eol}"
    if at:
        if at not in {t["id"] for t in p["tasks"]}: sys.exit(f"--at {at} is not a task of phase {pid}")
        i = next(i for i, l in enumerate(ls) if (m := TASK.match(l.rstrip("\r\n"))) and m[2] == at)
    elif p["tasks"]: i = max(i for i, l in enumerate(ls) if (m := TASK.match(l.rstrip("\r\n"))) and m[2] == p["tasks"][-1]["id"])
    else: i = next(i for i, l in enumerate(ls) if l.startswith(f"### {pid} ")) + 2; line = eol + line   # after the Exit line
    ls.insert(i + 1, line); return "".join(ls), nid


def md_add_phase(md, pid, title, exit_="", est="", src="agent"):
    eol = "\r\n" if "\r\n" in md else "\n"
    if not re.fullmatch(r"[A-Za-z][\w-]*", pid): sys.exit("phase ID must look like P3")
    if re.search(rf"^### {re.escape(pid)} [·—–-] ", md, re.M): sys.exit(f"phase {pid} already exists")
    sec = eol.join([f"### {pid} · {title}" + (f" (src: {src})" if src and src != "initial" else ""), "", f"> **Exit:** {exit_ or 'TODO measurable exit criteria'} · **Est:** {est or 'TBD'}", "", ""])
    m = re.search(r"^## Agent log", md, re.M); return md[:m.start()] + sec + md[m.start():] if m else md.rstrip() + eol * 2 + sec


def md_add_milestone(md, name, due, ids, note=""):
    try: dt.date.fromisoformat(due)
    except ValueError: sys.exit("date must be a real YYYY-MM-DD")
    ph, _ = parse(md); bad = [i for i in ids.split(",") if i not in {p["id"] for p in ph}]
    if bad: sys.exit(f"unknown phase(s) {bad}; phases: {[p['id'] for p in ph]}")
    eol = "\r\n" if "\r\n" in md else "\n"
    if block(md, "SCHEDULE") is None: md = put(md, "SCHEDULE", "")
    return md.replace("<!-- SCHEDULE:END -->", f"| {name.replace('|', '/')} | {due} | {ids} | {note.replace('|', '/')} |" + eol + "<!-- SCHEDULE:END -->", 1)


def parse_impl(text):
    """Read a filled IMPLEMENTATION_PLAN.md template: phases + checkbox tasks without IDs."""
    out, cur = [], None
    for ln in text.splitlines():
        if m := PHASE.match(ln): cur = {"id": m[1], "title": SRC.sub("", m[2]).strip(), "exit": "", "est": "", "tasks": []}; out.append(cur); continue
        if (m := EXIT.match(ln)) and cur: cur["exit"], cur["est"] = m[1], m[2] or ""; continue
        if cur and (m := re.match(r"^\s*- \[([ xX])\] (?:\*\*[\w.-]+\*\* )?(.+)$", ln)): cur["tasks"].append({"text": m[2].strip(), "done": m[1] != " "})
    return out


def seed_into(root, cfg, precision="standard", progress="evidence", docs=None, scopes=None):
    """Script-side heavy lifting: read plan-like documents deterministically and create phases/tasks (origin 'import'). progress: evidence|trust|none."""
    from trackmark.core import detect
    allk = detect.find_docs(root, cfg.get("exclude", [])); docs = docs if docs is not None else ([x for x in allk if x["path"] in cfg.get("docs", [])] or allk)
    sc = scopes if scopes is not None else (cfg.get("scopes") or [])
    it = detect.interpret(root, docs, precision, scopes=sc); f = root / cfg["plan"]; md = f.read_bytes().decode("utf-8"); ph, _ = parse(md)
    norm = lambda x: re.sub(r"\W+", " ", SRC.sub("", EST.sub("", AFTER.sub("", x))).lower()).strip(); known = {norm(t["t"]) for p in ph for t in p["tasks"]}
    nxt = max([int(re.sub(r"\D", "", p["id"]) or 0) for p in ph] + [0]) + 1; made = [0, 0, 0]
    for p in it["phases"]:
        tasks = [t for t in p["tasks"] if norm(t["text"]) not in known]
        if not tasks and precision != "outline": continue
        pid = f"P{nxt}"; nxt += 1; md = md_add_phase(md, pid, p["title"], p.get("exit") or f"every item of '{p['title']}' done and verified", "TBD", "import"); made[0] += 1
        for t in tasks:
            md, tid = md_add_task(md, pid, t["text"] + " (src: import)"); known.add(norm(t["text"])); made[1] += 1
            if t["done"] and progress == "trust": md = set_box(md, tid, "x"); md, _ = append_log(root, md, "trailmark-seed", f"{tid} [done]", f"ticked in {p['src']} (UNVERIFIED - trusted by your onboarding choice)", "warn"); made[2] += 1
    note = f"seeded {made[0]} phases / {made[1]} tasks from {len(docs)} documents ({precision}{'; scopes: ' + ', '.join(it.get('scopes', [])) if it.get('scopes') else ''})"
    md, _ = append_log(root, md, "trailmark-seed", "plan [note]", f"{note}; {made[2]} marked done from checkboxes (unverified)", "info" if not made[2] else "warn")
    wr(f, md); sync(root, cfg); return f"seeded {made[0]} phases, {made[1]} tasks ({made[2]} marked done from document checkboxes, unverified)"


def md_adjust_milestone(md, name, new_due=None, delta_days=0):
    if new_due:
        try: dt.date.fromisoformat(new_due)
        except ValueError: sys.exit("date must be a real YYYY-MM-DD")
    eol = "\r\n" if "\r\n" in md else "\n"
    lines = md.splitlines(keepends=True)
    in_sched, found, out = False, False, []
    for l in lines:
        if "<!-- SCHEDULE:BEGIN -->" in l: in_sched = True; out.append(l); continue
        if "<!-- SCHEDULE:END -->" in l: in_sched = False; out.append(l); continue
        if in_sched and l.strip().startswith("|") and not l.strip().startswith("|---|"):
            c = [x.strip() for x in l.strip().strip("|").split("|")]
            if len(c) >= 3 and c[0] == name:
                try:
                    cur_d = dt.date.fromisoformat(c[1])
                    target_d = dt.date.fromisoformat(new_due) if new_due else cur_d + dt.timedelta(days=int(delta_days))
                    c[1] = str(target_d)
                    note = c[3] if len(c) > 3 else ""
                    indent = l[:len(l) - len(l.lstrip())]
                    out.append(f"{indent}| {c[0]} | {c[1]} | {c[2]} | {note} |{eol}")
                    found = True
                    continue
                except ValueError: pass
        out.append(l)
    if not found: sys.exit(f"milestone '{name}' not found in schedule")
    return "".join(out)
