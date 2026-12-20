"""Stack, version and command detection (onboarding + dashboard command buttons). Reads manifests only; the sole thing it ever executes is `<tool> --version`."""
import json, os, re, shutil, subprocess
from trackmark.core import scope
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SKIP = {".git", "node_modules", ".venv", "venv", "__pycache__", "target", "dist", "build", ".next", ".idea", ".vscode", ".tm", "vendor"}
LP = "" if os.name == "nt" else "./"  # prefix for project-local wrappers (gradlew, mvnw)
TOOLS = {"Go": ["go", "version"], "Rust": ["rustc", "--version"], "Python": ["python", "--version"], "JavaScript": ["node", "--version"], "TypeScript": ["node", "--version"],
         "Java": ["java", "-version"], "Kotlin": ["kotlinc", "-version"], "Elixir": ["elixir", "--version"], "Swift": ["swift", "--version"], "Zig": ["zig", "version"],
         "C++": ["g++", "--version"], "C": ["gcc", "--version"], "Lua": ["lua", "-v"], "Odin": ["odin", "version"], "Erlang": ["erl", "-noshell", "-eval", 'io:format("~s",[erlang:system_info(otp_release)]),halt().']}


def rd(p):
    try: return Path(p).read_text("utf-8", "ignore")
    except OSError: return ""


def tool_version(cmd):
    exe = shutil.which(cmd[0]) or (shutil.which("python3") if cmd[0] == "python" else None)
    if not exe: return None
    try:
        r = subprocess.run([exe, *cmd[1:]], capture_output=True, text=True, timeout=6)
        ls = [l for l in (r.stdout + "\n" + r.stderr).splitlines() if l.strip()]; return (next((l for l in ls if re.search(r"\d", l)), ls[0] if ls else ""))[:80]
    except Exception: return None


def clean_tool_version(raw):
    if not raw: return ""
    m = re.search(r"(\d+(?:\.\d+)+[a-zA-Z0-9_.-]*)", raw) or re.search(r"(\d+)", raw)
    return m.group(1) if m else raw.strip().split()[0]


def ver_ok(want, have):
    n = lambda s: tuple(int(x) for x in (re.findall(r"\d+", s or "")[:2] + ["0", "0"])[:2])
    return bool(have) and (not re.search(r"\d", want or "") or n(have) >= n(want))


def scan(p, exclude=()):
    from trackmark import langs
    c, n = {}, 0
    for d, ds, fs in scope.walk(p, exclude, SKIP):
        for f in fs:
            m = langs.for_file(f)
            if not m: continue
            k, lf = m[0].__name__.split(".")[-1], f.lower()
            if lf.endswith((".yml", ".yaml")) and not lf.startswith(("docker-compose", "compose")): k = "yaml"
            if lf.endswith(".sql"): k = "sql"
            c[k] = c.get(k, 0) + 1; n += 1
            if n > 6000: return c
    return c


def git(p, *a):
    try: r = subprocess.run(["git", "-C", str(p), *a], capture_output=True, text=True, timeout=8); return r.stdout.strip() if r.returncode == 0 else None
    except Exception: return None


def detect(path, exclude=()):
    p = Path(path).resolve(); T = lambda n: rd(p / n); has = lambda *n: any((p / x).exists() for x in n); stacks, cmds, extra = [], {}, []
    first = lambda pat, t: (re.search(pat, t, re.M) or [None, None])[1]
    def add(lang, want, src, pm="", **c):
        stacks.append({"lang": lang, "wanted": want or "", "src": src, "manifest": src, "package_manager": pm})
        for k, v in c.items():
            if v: cmds.setdefault(k, v)
    if has("go.mod"):
        add("Go", first(r"^go\s+([\d.]+)", T("go.mod")), "go.mod", pm="go modules", build="go build ./...", test="go test ./...", run="go run .", fmt="gofmt -l .",
            lint="golangci-lint run" if has(".golangci.yml", ".golangci.yaml", ".golangci.toml") else "go vet ./...")
    if has("Cargo.toml"):
        t = T("Cargo.toml") + T("rust-toolchain.toml") + T("rust-toolchain")
        add("Rust", first(r'rust-version\s*=\s*"([\d.]+)"', t) or first(r'channel\s*=\s*"([\w.]+)"', t), "Cargo.toml", pm="cargo", build="cargo build", test="cargo test", lint="cargo clippy --all-targets", run="cargo run", fmt="cargo fmt --check")
    if has("pyproject.toml", "requirements.txt", "setup.py", "Pipfile", "uv.lock"):
        t = T("pyproject.toml"); uv = has("uv.lock") or "[tool.uv" in t; po = "[tool.poetry" in t or has("poetry.lock"); pre = "uv run " if uv else "poetry run " if po else "python -m "
        pm = "uv" if uv else ("poetry" if po else ("pipenv" if has("Pipfile") else "pip"))
        src = "uv.lock" if has("uv.lock") else ("pyproject.toml" if t else ("requirements.txt" if has("requirements.txt") else ("setup.py" if has("setup.py") else "Pipfile")))
        add("Python", first(r'requires-python\s*=\s*"([^"]+)"', t) or first(r"(\d+(?:\.\d+)*)", T(".python-version")), src, pm=pm, test=pre + "pytest",
            lint=pre + "ruff check" if ("ruff" in t or has("ruff.toml", ".ruff.toml")) else "", fmt=pre + "ruff format --check" if "ruff" in t else "", build="uv build" if uv else "python -m build" if t else "")
    if has("package.json"):
        try: j = json.loads(T("package.json"))
        except ValueError: j = {}
        sc = j.get("scripts") or {}; deps = {**(j.get("dependencies") or {}), **(j.get("devDependencies") or {})}
        pm = next((m for m, f in (("pnpm", "pnpm-lock.yaml"), ("yarn", "yarn.lock"), ("bun", "bun.lockb"), ("bun", "bun.lock")) if has(f)), "npm"); r = lambda s: f"{pm} test" if s == "test" else f"{pm} run {s}"
        add("TypeScript" if has("tsconfig.json") or "typescript" in deps else "JavaScript", (j.get("engines") or {}).get("node") or T(".nvmrc").strip().lstrip("v"), "package.json", pm=pm,
            **{k: r(s) for k, s in (("build", "build"), ("test", "test"), ("lint", "lint"), ("fmt", "format"), ("run", next((x for x in ("dev", "start") if x in sc), ""))) if s and s in sc})
        extra += [{"l": f"{pm}: {s}", "c": r(s)} for s in sc if s not in ("build", "test", "lint", "dev", "start", "format")][:8]
    if has("pom.xml"):
        m = LP + "mvnw" if has("mvnw") else "mvn"; add("Java", first(r"<(?:maven\.compiler\.release|java\.version|maven\.compiler\.source)>(\d+(?:\.\d+)?)<", T("pom.xml")), "pom.xml", pm="maven", build=m + " -q package", test=m + " -q test")
    if has("build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts"):
        t = T("build.gradle") + T("build.gradle.kts"); g = LP + "gradlew" if has("gradlew") else "gradle"
        add("Kotlin" if "kotlin" in t.lower() else "Java", first(r"(?:JavaVersion\.VERSION_|jvmToolchain\(|JavaLanguageVersion\.of\()(\d+)", t), "build.gradle", pm="gradle", build=g + " build", test=g + " test", lint=g + " check", run=g + " run")
    if has("mix.exs"):
        t = T("mix.exs"); add("Elixir", first(r'elixir:\s*"([^"]+)"', t), "mix.exs", pm="mix", build="mix compile", test="mix test", run="mix run", fmt="mix format --check-formatted", lint="mix credo" if "credo" in t else "mix format --check-formatted")
    if has("rebar.config"): add("Erlang", "", "rebar.config", pm="rebar3", build="rebar3 compile", test="rebar3 eunit", lint="rebar3 dialyzer")
    if has("Package.swift"): add("Swift", first(r"swift-tools-version:\s*([\d.]+)", T("Package.swift")), "Package.swift", pm="swiftpm", build="swift build", test="swift test", run="swift run", lint="swiftlint" if has(".swiftlint.yml") else "")
    if has("build.zig"): add("Zig", first(r'minimum_zig_version\s*=\s*"([^"]+)"', T("build.zig.zon")), "build.zig", pm="zig", build="zig build", test="zig build test", run="zig build run", fmt="zig fmt --check .")
    if has("CMakeLists.txt"):
        t = T("CMakeLists.txt"); add("C++" if re.search(r"CXX_STANDARD|project\([^)]*CXX", t) else "C", first(r"cmake_minimum_required\(VERSION\s+([\d.]+)", t), "CMakeLists.txt", pm="cmake", build="cmake --build build", test="ctest --test-dir build")
        extra.append({"l": "cmake configure", "c": "cmake -S . -B build"})
    if has("Dockerfile", "Containerfile"): extra.append({"l": "docker build", "c": f"docker build -t {p.name.lower()} ."})
    if has("docker-compose.yml", "docker-compose.yaml", "compose.yaml", "compose.yml"): extra += [{"l": "compose up", "c": "docker compose up -d"}, {"l": "compose ps", "c": "docker compose ps"}, {"l": "compose down", "c": "docker compose down"}]
    for mf, tool in (("Makefile", "make"), ("makefile", "make"), ("justfile", "just"), ("Justfile", "just")):
        t = T(mf)
        if not t: continue
        names = re.findall(r"^([a-z][\w-]*)\s*(?:[^:=\n]*)?:(?!=)", t, re.M)
        for k in ("build", "test", "lint", "run", "fmt"):
            if k in names: cmds[k] = f"{tool} {k}"           # a project-defined target beats the language default
        extra += [{"l": f"{tool} {n}", "c": f"{tool} {n}"} for n in names if n not in ("build", "test", "lint", "run", "fmt", "all", "default")][:8]
    langs = scan(p, exclude)
    if langs.get("odin") and not any(s["lang"] == "Odin" for s in stacks): add("Odin", "", "*.odin", pm="odin", build="odin build .", test="odin test .", lint="odin check .", run="odin run .")
    if langs.get("lua") and not any(s["lang"] == "Lua" for s in stacks): add("Lua", "", "*.lua", pm="luarocks" if has(".luarocks") else "lua", test="busted" if has(".busted") else "", lint="luacheck ." if has(".luacheckrc") else "")

    inside = git(p, "rev-parse", "--git-dir") is not None or (p / ".git").exists()
    tools_to_check = []
    if inside:
        tools_to_check.append(("git", ["git", "--version"]))
    if has("Dockerfile", "Containerfile", "docker-compose.yml", "docker-compose.yaml", "compose.yaml", "compose.yml"):
        tools_to_check.append(("docker", ["docker", "--version"]))

    seen_names = set(t[0] for t in tools_to_check)
    for s in stacks:
        pm = s.get("package_manager", "")
        if pm and pm not in seen_names:
            if pm == "uv": tools_to_check.append(("uv", ["uv", "--version"]))
            elif pm == "poetry": tools_to_check.append(("poetry", ["poetry", "--version"]))
            elif pm == "pipenv": tools_to_check.append(("pipenv", ["pipenv", "--version"]))
            elif pm == "pip": tools_to_check.append(("pip", ["pip", "--version"]))
            elif pm in ("pnpm", "yarn", "bun", "npm"): tools_to_check.append((pm, [pm, "--version"]))
            elif pm == "cargo": tools_to_check.append(("cargo", ["cargo", "--version"]))
            elif pm == "go modules": tools_to_check.append(("go", ["go", "version"]))
            elif pm == "maven": tools_to_check.append(("mvn", [LP + "mvnw" if has("mvnw") else "mvn", "-version"]))
            elif pm == "gradle": tools_to_check.append(("gradle", [LP + "gradlew" if has("gradlew") else "gradle", "--version"]))
            elif pm == "mix": tools_to_check.append(("mix", ["mix", "--version"]))
            elif pm == "rebar3": tools_to_check.append(("rebar3", ["rebar3", "version"]))
            elif pm == "zig": tools_to_check.append(("zig", ["zig", "version"]))
            elif pm == "swiftpm": tools_to_check.append(("swift", ["swift", "--version"]))
            elif pm == "cmake": tools_to_check.append(("cmake", ["cmake", "--version"]))
            elif pm == "odin": tools_to_check.append(("odin", ["odin", "version"]))
            elif pm == "luarocks": tools_to_check.append(("luarocks", ["luarocks", "--version"]))
            seen_names.add(pm)

    if has("Makefile", "makefile") and "make" not in seen_names:
        tools_to_check.append(("make", ["make", "--version"]))
        seen_names.add("make")
    if has("justfile", "Justfile") and "just" not in seen_names:
        tools_to_check.append(("just", ["just", "--version"]))
        seen_names.add("just")
    if has("CMakeLists.txt") and "cmake" not in seen_names:
        tools_to_check.append(("cmake", ["cmake", "--version"]))
        seen_names.add("cmake")
    if has("build.ninja", "ninja.build") and "ninja" not in seen_names:
        tools_to_check.append(("ninja", ["ninja", "--version"]))
        seen_names.add("ninja")

    with ThreadPoolExecutor(8) as ex:
        for s, v in zip(stacks, ex.map(lambda s: tool_version(TOOLS[s["lang"]]) if s["lang"] in TOOLS else None, stacks)):
            s["installed"] = v
            s["ok"] = ver_ok(s["wanted"], v) if v else None
            cv = clean_tool_version(v)
            s["version"] = cv or s.get("wanted", "")
        tl = []
        for item, v in zip(tools_to_check, ex.map(lambda t: tool_version(t[1]), tools_to_check)):
            tl.append({"name": item[0], "installed": v, "version": clean_tool_version(v)})
    lang = ", ".join(f"{s['lang']} {s['wanted']}".strip() for s in stacks)
    docs = find_docs(p, exclude); nc = int(git(p, "rev-list", "--count", "HEAD") or 0) if inside else 0
    mode_hint = "existing" if nc >= 3 or sum(langs.values()) >= 5 else "new"
    dl_est = estimate_target_date(langs, len(stacks), mode_hint)
    return {"name": p.name, "path": str(p), "stacks": stacks, "langs": sorted(langs.items(), key=lambda x: -x[1]), "commands": cmds, "extra": extra, "tools": tl,
            "profile": {"Name": p.name, "Language": lang, **{k.capitalize(): cmds.get(k, "") for k in ("build", "test", "lint", "run")}},
            "git": {"repo": inside, "branch": git(p, "rev-parse", "--abbrev-ref", "HEAD") if inside else None, "remote": git(p, "remote", "get-url", "origin") if inside else None, "dirty": len((git(p, "status", "--porcelain") or "").splitlines()) if inside else 0},
            "agents": has("AGENTS.md"), "installed": has(".tm/config.json"), "docs": docs, "goal": goal_hint(p, docs), "commits": nc, "mode_hint": mode_hint, "deadline_est": dl_est}


def estimate_target_date(langs: dict, stack_count: int = 1, mode: str = "existing") -> dict:
    """Estimate a realistic initial target deadline from codebase size when the user hasn't specified one."""
    import datetime as _dt
    total_files = sum(langs.values())
    base_days = 7 if mode == "new" else 5
    size_days = min(45, max(2, round(total_files * 0.45) + max(0, stack_count - 1) * 3))
    days = max(5, min(60, base_days + size_days))
    target = str(_dt.date.today() + _dt.timedelta(days=days))
    return {"target_date": target, "estimated_days": days, "basis": f"{total_files} source files across {max(1, stack_count)} stack(s)"}


KINDS = [("brief", r"(?i)^(readme|brief|prd|overview|vision|goals?|about)"), ("plan", r"(?i)(plan|roadmap|milestone|implementation|backlog|todo|tasks?|build)"),
         ("release", r"(?i)(changelog|release|history|news)"), ("spec", r"(?i)(spec|design|architecture|adr|rfc|requirements)")]
DOCDIRS = {"docs", "doc", "documentation", "design", "plans", "specs", "planning", "notes"}


def find_docs(p, exclude=()):
    """Planning/brief/spec/changelog documents already in the project - agents ingest these instead of starting from nothing."""
    base, out = Path(p), []
    for d, ds, fs in scope.walk(base, exclude, SKIP):
        rel = Path(d).relative_to(base); ds[:] = [x for x in ds if len(rel.parts) < 3]
        for f in fs:
            if not f.lower().endswith((".md", ".markdown", ".txt", ".rst", ".adoc")) or f.upper() in ("AGENTS.MD", "CLAUDE.MD", "GEMINI.MD", "LICENSE.TXT"): continue
            stem = os.path.splitext(f)[0]; kind = next((k for k, rx in KINDS if re.search(rx, stem)), None)
            if not kind and not (rel.parts and rel.parts[-1].lower() in DOCDIRS): continue
            fp = Path(d) / f; txt = rd(fp)[:400_000]; cb = re.findall(r"^\s*[-*+]\s+\[([ xX])\]", txt, re.M)
            if kind == "brief" and rel.parts: kind = "doc"
            out.append({"path": (rel / f).as_posix(), "kind": kind or "doc", "size": fp.stat().st_size, "title": (re.search(r"^#\s+(.+)$", txt, re.M) or [None, ""])[1][:80],
                        "cb": f"{sum(c == ' ' for c in cb)} open / {sum(c != ' ' for c in cb)} done checkboxes" if cb else ""})
    order = {k: i for i, k in enumerate(("brief", "plan", "release", "spec", "doc"))}
    return sorted(out, key=lambda x: (order[x["kind"]], x["path"].count("/"), -x["size"]))[:25]


def goal_hint(p, docs):
    """First real paragraph of the README/brief - pre-fills the goal field."""
    for dd in [x for x in docs if x["kind"] in ("brief", "doc") and x["path"].lower().startswith(("readme", "brief", "docs/brief", "docs/readme"))] + docs:
        paras = [re.sub(r"[#>*_`\[\]]|\(http[^)]*\)", "", x).strip() for x in re.split(r"\n\s*\n", rd(Path(p) / dd["path"])[:6000])]
        for x in paras:
            x = " ".join(x.split())
            if len(x) > 40 and not x.startswith(("!", "<", "|", "---", "[![")) and not re.match(r"^(table of contents|contents|license)", x, re.I): return x[:300]
    return ""


def scan_md(p, exclude=()):
    """Compact, script-generated inventory so agents never crawl the repo: stack, layout, entry points, tests, TODO markers, git history, docs."""
    import datetime
    from trackmark import langs
    p = Path(p).resolve(); info = detect(p, exclude); L = [f"# Project scan - {p.name}", f"_generated {datetime.datetime.now():%Y-%m-%d %H:%M} by TrackMark; do not edit. Refresh: `trackmark scan`_", ""]
    L += ["## Stack", *(f"- {s['lang']} {s['wanted'] or ''} (from {s['src']}; installed: {s['installed'] or 'not found'})" for s in info["stacks"]), f"- files by language: " + ", ".join(f"{k} {v}" for k, v in info["langs"]), ""]
    try:
        dev = detect_dev(p, exclude)
        if dev and dev.get("metrics") and dev["metrics"].get("total_loc"):
            m = dev["metrics"]
            L += ["## Codebase Metrics", f"- LOC: {m['total_loc']:,} total ({m['code_loc']:,} code, {m['test_loc']:,} test · {m['test_ratio']}% test ratio)",
                  f"- Dependencies (production): " + (", ".join(d['name'] for d in dev.get('deps_prod', [])[:10]) or "none detected"),
                  f"- Dependencies (dev): " + (", ".join(d['name'] for d in dev.get('deps_dev', [])[:10]) or "none detected"), ""]
    except Exception: pass
    L += ["## Commands (detected)", *(f"- {k}: `{v}`" for k, v in info["commands"].items()), *(f"- {x['l']}: `{x['c']}`" for x in info["extra"][:8]), ""]
    tops = {}; todos = []; tests = []; entry = []; total = 0
    for d, ds, fs in scope.walk(p, exclude, SKIP):
        for f in fs:
            fp = Path(d) / f; rel = fp.relative_to(p).as_posix(); top = rel.split("/")[0] if "/" in rel else "."; sz = fp.stat().st_size; t = tops.setdefault(top, [0, 0]); t[0] += 1; t[1] += sz; total += 1
            if re.search(r"(^|/)(test_[^/]+|[^/]+_test\.\w+|[^/]+\.(spec|test)\.\w+)$|(^|/)(tests?|spec|__tests__)/", rel): tests.append(rel)
            if re.search(r"(^|/)(main\.\w+|__main__\.py|index\.(js|ts)|app\.py|lib\.rs|init\.lua|Program\.cs)$", rel) and len(entry) < 12: entry.append(rel)
            if langs.for_file(f) and sz < 200_000 and len(todos) < 60:
                for i, ln in enumerate(rd(fp).splitlines(), 1):
                    m = re.search(r"\b(TODO|FIXME|HACK|XXX)\b[:\s(]*(.{0,90})", ln)
                    if m and len(todos) < 60: todos.append(f"{rel}:{i} {m[1]} {m[2].strip()}")
    L += [f"## Layout ({total} files)", *(f"- `{k}/` {v[0]} files, {v[1] // 1024} KB" for k, v in sorted(tops.items(), key=lambda x: -x[1][1])[:14]), ""]
    L += ["## Entry points (guessed)", *([f"- `{x}`" for x in entry] or ["- none found"]), "", f"## Tests ({len(tests)} files)", *(f"- `{x}`" for x in tests[:10]), ""]
    L += [f"## Open markers (TODO/FIXME/HACK, first {len(todos)})", *([f"- {x}" for x in todos] or ["- none"]), ""]
    if info["git"]["repo"]:
        lg = git(p, "log", "--pretty=format:%h %ad %an: %s", "--date=short", "-n", "15") or ""; fl = (git(p, "log", "--reverse", "--pretty=format:%ad", "--date=short", "-n", "1") or "")
        au = git(p, "shortlog", "-sn", "HEAD") or ""; tg = git(p, "tag", "--sort=-creatordate", "--format=%(refname:short) %(creatordate:short)") or ""
        L += ["## Git", f"- {info['commits']} commits on `{info['git']['branch']}`; first commit {git(p, 'log', '--max-parents=0', '--pretty=format:%ad', '--date=short', '-n', '1') or fl}", "- authors: " + ", ".join(" ".join(x.split()[1:]) + f" ({x.split()[0]})" for x in au.splitlines()[:6]),
              "- tags (past releases): " + (", ".join(tg.splitlines()[:10]) or "none"), "- recent commits:", *(f"  - {x}" for x in lg.splitlines()), ""]
    L += ["## Documents", *([f"- `{x['path']}` - {x['kind']}{': ' + x['title'] if x['title'] else ''}{' (' + x['cb'] + ')' if x['cb'] else ''}" for x in info["docs"]] or ["- none found"]), ""]
    return "\n".join(L)


def top_entries(p, exclude=()):
    """Top-level folders/files with sizes - lets the user decide what belongs to the project."""
    base, out = Path(p), []
    for e in sorted(os.scandir(base), key=lambda e: e.name.lower()):
        if e.name in SKIP or e.name == ".git": continue
        if e.is_dir(follow_symlinks=False):
            n = sz = 0
            for d, ds, fs in os.walk(e.path):
                ds[:] = [x for x in ds if x not in SKIP]
                for f in fs:
                    n += 1
                    try: sz += os.stat(os.path.join(d, f)).st_size
                    except OSError: pass
                if n > 60000: break
            out.append({"path": e.name + "/", "kind": "dir", "files": n, "size": sz, "excluded": scope.is_excluded(e.name, exclude)})
        elif e.is_file(): out.append({"path": e.name, "kind": "file", "files": 1, "size": e.stat().st_size, "excluded": scope.is_excluded(e.name, exclude)})
    return sorted(out, key=lambda x: -x["size"])


SCOPE_CATALOG = [
    {"id": "core", "label": "Core functionality", "desc": "Main behaviour, data flow and integration work.", "phases": [
        ("Core behaviour baseline", "Map and verify the primary behaviour of the existing system"),
        ("Core implementation", "Implement the primary product or service behaviour end to end")]},
    {"id": "testing", "label": "Testing & quality", "desc": "Automated tests, coverage and regression checks.", "phases": [
        ("Testing baseline", "Run the existing test suite and capture the baseline")]},
    {"id": "security", "label": "Security & hardening", "desc": "Input validation, dependency risk and attack surface reduction.", "phases": [
        ("Security review", "Review authentication, input handling and dependency risk")]},
    {"id": "frontend", "label": "Frontend & UX", "desc": "Screens, interaction flows and accessibility.", "phases": [
        ("Frontend flows", "Build and verify the primary user-facing flows")]},
    {"id": "docs", "label": "Documentation", "desc": "Usage docs, architecture notes and contributor guidance.", "phases": [
        ("Documentation", "Document usage, architecture decisions and contribution steps")]},
    {"id": "release", "label": "Release & operations", "desc": "Packaging, CI/CD and deployment readiness.", "phases": [
        ("Release readiness", "Verify packaging, CI checks and release steps")]},
]

SCOPE_TASKS = {
    "core": ["Run {build} and record the current baseline result", "Review the main entry point and list the core behaviours it owns", "Implement the next core behaviour change with a focused test", "Verify the core flow end to end with {test}"],
    "testing": ["Run {test} and record the baseline pass/fail counts", "Add tests for the highest-risk untested path", "Add a regression test for the latest fixed defect", "Verify {test} passes cleanly before release"],
    "security": ["Scan dependencies and note exploitable advisories", "Validate input boundaries on every public entry point", "Review secret handling and confirm none reach logs", "Add an authorization check where a route mutates data"],
    "frontend": ["Inspect the main user flow and note interaction gaps", "Implement the primary screen state and loading feedback", "Verify keyboard access and visible focus on controls", "Check responsive layout at mobile and desktop widths"],
    "docs": ["Document how to install and run the project locally", "Record architecture decisions and module boundaries", "Add troubleshooting notes for common failures", "Verify README commands match the detected commands"],
    "release": ["Confirm {build} produces the release artifact", "Verify CI runs {test} on every change", "Document the tagged release and rollback steps", "Check packaging metadata and changelog before release"],
}


def scope_catalog():
    return [{"id": s["id"], "label": s["label"], "desc": s["desc"]} for s in SCOPE_CATALOG]


def scoped_phases(p, scopes=None, precision="standard"):
    """Generate deterministic starter phases/tasks for the work scopes chosen during onboarding."""
    ids = list(dict.fromkeys(s for s in (scopes or []) if any(c["id"] == s for c in SCOPE_CATALOG)))
    if not ids: return []
    try: cmds = detect(p).get("commands", {})
    except Exception: cmds = {}
    build = cmds.get("build") or "the build command"; test = cmds.get("test") or "the test suite"
    cap = {"outline": 2, "standard": 4, "fine": 6}.get(precision, 4)
    out = []
    for sid in ids:
        cat = next(s for s in SCOPE_CATALOG if s["id"] == sid)
        for title, exit_ in cat["phases"]:
            tasks = [t.format(build=build, test=test) for t in SCOPE_TASKS.get(sid, [])][:cap]
            out.append({"title": title, "src": f"scope:{sid}", "exit": exit_, "scope": sid, "tasks": [{"text": t, "done": False} for t in tasks]})
    return out


def interpret(p, docs, precision="standard", scopes=None):
    """Deterministic reading of plan-like documents (no AI): headings -> phases, checkboxes (plus plain bullets when fine-grained) -> tasks. Optional selected scopes generate additional starter phases."""
    cap = {"outline": 0, "standard": 14, "fine": 40}.get(precision, 14); phases, order = {}, []
    for d in docs:
        if d["kind"] not in ("plan", "doc", "spec", "brief"): continue
        head, fence = None, False
        for ln in rd(Path(p) / d["path"])[:400_000].splitlines():
            if ln.strip().startswith("```"): fence = not fence; continue
            if fence: continue
            if m := re.match(r"^#{2,3}\s+(.+?)\s*#*$", ln): head = re.sub(r"[`*_]", "", m[1]).strip()[:80]; continue
            cb = re.match(r"^\s*[-*+]\s+\[([ xX])\]\s+(.+)$", ln)
            bl = re.match(r"^\s*[-*+]\s+(?!\[)(.{14,160})$", ln) if precision == "fine" and d["kind"] == "plan" else None
            if not (cb or bl) or not head: continue
            k = (d["path"], head)
            if k not in phases: phases[k] = {"title": head, "src": d["path"], "tasks": []}; order.append(k)
            phases[k]["tasks"].append({"text": re.sub(r"\s+", " ", re.sub(r"[`*_]|\[([^\]]+)\]\([^)]*\)", r"\1", (cb or bl)[2 if cb else 1])).strip()[:140], "done": bool(cb and cb[1] != " ")})
    out = [phases[k] for k in order][:12]
    for x in out: x["tasks"] = x["tasks"][:cap]
    extra = scoped_phases(p, scopes, precision)
    if extra:
        have = {x["title"].strip().lower() for x in out}
        out = [x for x in out if x["title"].strip().lower() not in {e_["title"].lower() for e_ in extra}] + [x for x in extra if x["title"].strip().lower() not in have]
    return {"phases": out, "tasks": sum(len(x["tasks"]) for x in out), "done": sum(t["done"] for x in out for t in x["tasks"]),
            "scopes": list(dict.fromkeys(s for s in (scopes or []) if any(c["id"] == s for c in SCOPE_CATALOG)))}


def categorize_dep(name):
    n = name.lower()
    if any(x in n for x in ("starlette", "fastapi", "flask", "django", "express", "react", "next", "vue", "svelte", "axum", "actix", "gin", "fiber", "tornado", "nest")):
        return "Framework"
    if any(x in n for x in ("uvicorn", "gunicorn", "hypercorn", "node", "bun", "asgi", "wsgi")):
        return "Server & Runtime"
    if any(x in n for x in ("sql", "postgres", "pg", "sqlite", "redis", "mongo", "prisma", "diesel", "orm", "database", "sqlalchemy", "alembic")):
        return "Database & Storage"
    if any(x in n for x in ("test", "pytest", "jest", "vitest", "mocha", "playwright", "cypress", "httpx", "mock", "chai", "coverage")):
        return "Testing & Quality"
    if any(x in n for x in ("lint", "ruff", "eslint", "prettier", "black", "flake", "mypy", "type", "clippy", "biome", "pylint")):
        return "Linter & Formatter"
    if any(x in n for x in ("uv", "build", "vite", "webpack", "rollup", "esbuild", "setuptools", "wheel", "cargo", "poetry", "turbopack")):
        return "Build & Bundler"
    if any(x in n for x in ("pty", "cli", "click", "typer", "rich", "term", "chalk", "commander", "argparse", "xterm")):
        return "CLI & Terminal"
    return "Library / Utility"


def detect_dev(path, exclude=()):
    """Comprehensive development breakdown: codebase LOC/metrics, toolchains, production & dev dependencies, scripts, and guardrails."""
    from trackmark import langs
    p = Path(path).resolve()
    info = detect(p, exclude)
    deps_prod = []
    deps_dev = []

    # Python
    pyproject = p / "pyproject.toml"
    if pyproject.exists():
        txt = rd(pyproject)
        parsed_toml = None
        try:
            import tomllib
            parsed_toml = tomllib.loads(txt)
        except Exception: pass

        if parsed_toml:
            for item in parsed_toml.get("project", {}).get("dependencies", []):
                name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', item)[0]).strip()
                spec = item[len(name):].strip()
                if name: deps_prod.append({"name": name, "spec": spec or "*", "type": "production", "source": "pyproject.toml", "category": categorize_dep(name)})
            
            # Dev deps in dependency-groups or tool.poetry
            dev_list = parsed_toml.get("dependency-groups", {}).get("dev", [])
            if isinstance(dev_list, list):
                for item in dev_list:
                    name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', item)[0]).strip()
                    spec = item[len(name):].strip()
                    if name: deps_dev.append({"name": name, "spec": spec or "*", "type": "dev", "source": "pyproject.toml", "category": categorize_dep(name)})
            
            for grp, items in parsed_toml.get("project", {}).get("optional-dependencies", {}).items():
                if isinstance(items, list):
                    for item in items:
                        name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', item)[0]).strip()
                        spec = item[len(name):].strip()
                        if name: deps_dev.append({"name": name, "spec": f"({grp}) " + (spec or "*"), "type": "dev", "source": "pyproject.toml", "category": categorize_dep(name)})
        else:
            m_deps = re.search(r'(?:^|\n)\s*dependencies\s*=\s*\[(.*?)\]', txt, re.S)
            if m_deps:
                for item in re.findall(r'["\']([^"\']+)["\']', m_deps.group(1)):
                    name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', item)[0]).strip()
                    spec = item[len(name):].strip()
                    if name: deps_prod.append({"name": name, "spec": spec or "*", "type": "production", "source": "pyproject.toml", "category": categorize_dep(name)})
            m_dev = re.search(r'(?:dev-dependencies|group\.dev\.dependencies|\[dependency-groups\][\s\S]*?dev)\s*=\s*\[(.*?)\]', txt, re.S)
            if m_dev:
                for item in re.findall(r'["\']([^"\']+)["\']', m_dev.group(1)):
                    name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', item)[0]).strip()
                    spec = item[len(name):].strip()
                    if name: deps_dev.append({"name": name, "spec": spec or "*", "type": "dev", "source": "pyproject.toml", "category": categorize_dep(name)})

    req_txt = p / "requirements.txt"
    if req_txt.exists():
        for line in rd(req_txt).splitlines():
            line = line.strip()
            if line and not line.startswith(("#", "-")):
                name = re.sub(r'\[.*?\]', '', re.split(r'[<>=~;!]', line)[0]).strip()
                spec = line[len(name):].strip()
                if name: deps_prod.append({"name": name, "spec": spec or "*", "type": "production", "source": "requirements.txt", "category": categorize_dep(name)})

    for dev_req_name in ("requirements-dev.txt", "dev-requirements.txt", "test-requirements.txt"):
        dev_req = p / dev_req_name
        if dev_req.exists():
            for line in rd(dev_req).splitlines():
                line = line.strip()
                if line and not line.startswith(("#", "-")):
                    name = re.split(r'[<>=~;!]', line)[0].strip()
                    spec = line[len(name):].strip()
                    if name: deps_dev.append({"name": name, "spec": spec or "*", "type": "dev", "source": dev_req_name, "category": categorize_dep(name)})

    # Node / JS / TS
    pkg_json = p / "package.json"
    if pkg_json.exists():
        try:
            pj = json.loads(rd(pkg_json))
            for name, spec in (pj.get("dependencies") or {}).items():
                deps_prod.append({"name": name, "spec": spec, "type": "production", "source": "package.json", "category": categorize_dep(name)})
            for name, spec in (pj.get("devDependencies") or {}).items():
                deps_dev.append({"name": name, "spec": spec, "type": "dev", "source": "package.json", "category": categorize_dep(name)})
            for name, spec in (pj.get("peerDependencies") or {}).items():
                deps_dev.append({"name": name, "spec": spec, "type": "peer", "source": "package.json", "category": categorize_dep(name)})
        except Exception: pass

    # Rust
    cargo = p / "Cargo.toml"
    if cargo.exists():
        txt = rd(cargo)
        cargo_data = None
        try:
            import tomllib
            cargo_data = tomllib.loads(txt)
        except Exception: pass
        if cargo_data:
            for name, val in cargo_data.get("dependencies", {}).items():
                spec = val if isinstance(val, str) else val.get("version", "*") if isinstance(val, dict) else "*"
                deps_prod.append({"name": name, "spec": spec, "type": "production", "source": "Cargo.toml", "category": categorize_dep(name)})
            for name, val in cargo_data.get("dev-dependencies", {}).items():
                spec = val if isinstance(val, str) else val.get("version", "*") if isinstance(val, dict) else "*"
                deps_dev.append({"name": name, "spec": spec, "type": "dev", "source": "Cargo.toml", "category": categorize_dep(name)})
        else:
            for block_name, target, kind in (("dependencies", deps_prod, "production"), ("dev-dependencies", deps_dev, "dev")):
                m = re.search(rf'\[{block_name}\](.*?)(?=\n\[|\Z)', txt, re.S)
                if m:
                    for line in m.group(1).splitlines():
                        line = line.strip()
                        if line and not line.startswith("#") and "=" in line:
                            name, val = line.split("=", 1)
                            target.append({"name": name.strip(), "spec": val.strip().strip('"\''), "type": kind, "source": "Cargo.toml", "category": categorize_dep(name.strip())})

    # Go
    go_mod = p / "go.mod"
    if go_mod.exists():
        txt = rd(go_mod)
        for m in re.finditer(r'^\s*([a-zA-Z0-9./_\-]+)\s+v([a-zA-Z0-9.\-+_]+)', txt, re.M):
            pkg, ver = m.group(1), m.group(2)
            if not pkg.startswith("//") and pkg not in ("module", "go"):
                deps_prod.append({"name": pkg, "spec": "v" + ver, "type": "production", "source": "go.mod", "category": categorize_dep(pkg)})

    # Deduplicate dependencies
    seen_prod = set()
    u_deps_prod = []
    for d in deps_prod:
        if d["name"] not in seen_prod:
            seen_prod.add(d["name"])
            u_deps_prod.append(d)

    seen_dev = set()
    u_deps_dev = []
    for d in deps_dev:
        if d["name"] not in seen_dev:
            seen_dev.add(d["name"])
            u_deps_dev.append(d)

    # LOC, tests, and module breakdown
    lang_loc = {}
    lang_files = {}
    lang_bytes = {}
    total_loc = 0
    total_files = 0
    total_bytes = 0
    test_files = 0
    test_loc = 0
    modules = {}

    for d, ds, fs in scope.walk(p, exclude, SKIP):
        rel_dir = Path(d).relative_to(p).as_posix()
        top_mod = rel_dir.split("/")[0] if "/" in rel_dir else "."
        for f in fs:
            fp = Path(d) / f
            m = langs.for_file(f)
            if not m: continue
            k = m[0].__name__.split(".")[-1]
            try:
                sz = fp.stat().st_size
                if sz > 500_000: lines = sz // 35
                else: lines = len(fp.read_text("utf-8", "ignore").splitlines())
            except OSError: continue
            lang_loc[k] = lang_loc.get(k, 0) + lines
            lang_files[k] = lang_files.get(k, 0) + 1
            lang_bytes[k] = lang_bytes.get(k, 0) + sz
            total_loc += lines
            total_files += 1
            total_bytes += sz

            is_test = bool(re.search(r"(^|/)(test_[^/]+|[^/]+_test\.\w+|[^/]+\.(spec|test)\.\w+)$|(^|/)(tests?|spec|__tests__)/", (rel_dir + "/" + f).lower()))
            if is_test:
                test_files += 1
                test_loc += lines

            mod_entry = modules.setdefault(top_mod, {"files": 0, "loc": 0, "bytes": 0})
            mod_entry["files"] += 1
            mod_entry["loc"] += lines
            mod_entry["bytes"] += sz

    lang_summary = []
    for lk, lloc in sorted(lang_loc.items(), key=lambda x: -x[1]):
        pct = round(100 * lloc / max(1, total_loc), 1)
        lang_summary.append({
            "lang": lk,
            "files": lang_files.get(lk, 0),
            "loc": lloc,
            "bytes": lang_bytes.get(lk, 0),
            "pct": pct
        })

    by_cat = {}
    for d in (u_deps_prod + u_deps_dev):
        c = d.get("category", "Library / Utility")
        by_cat[c] = by_cat.get(c, 0) + 1
        if "version" not in d: d["version"] = d.get("spec", "*")

    summary = {
        "total_files": total_files,
        "total_loc": total_loc,
        "total_bytes": total_bytes,
        "languages_count": len(lang_loc),
        "deps_prod_count": len(u_deps_prod),
        "deps_dev_count": len(u_deps_dev),
        "test_files": test_files,
        "test_loc": test_loc,
        "code_files": max(0, total_files - test_files),
        "code_loc": max(0, total_loc - test_loc),
        "test_loc_pct": round(100 * test_loc / max(1, total_loc), 1)
    }

    return {
        "summary": summary,
        "codebase": {
            "total_files": total_files,
            "total_loc": total_loc,
            "total_bytes": total_bytes,
            "code_files": max(0, total_files - test_files),
            "code_loc": max(0, total_loc - test_loc),
            "test_files": test_files,
            "test_loc": test_loc,
            "test_ratio": round(100 * test_loc / max(1, total_loc), 1),
            "languages": [{"name": x["lang"].capitalize(), **x} for x in lang_summary],
            "modules": sorted([{"name": k, **v} for k, v in modules.items()], key=lambda x: -x["loc"])[:16]
        },
        "languages": lang_summary,
        "dependencies": {
            "prod": u_deps_prod,
            "dev": u_deps_dev,
            "production": u_deps_prod,
            "development": u_deps_dev,
            "stats": {
                "total_prod": len(u_deps_prod),
                "total_dev": len(u_deps_dev),
                "total_all": len(u_deps_prod) + len(u_deps_dev),
                "by_category": by_cat
            }
        },
        "toolchain": {
            "stacks": info["stacks"],
            "tools": info["tools"],
            "commands": info["commands"],
            "scripts": {x["l"]: x["c"] for x in info["extra"]},
            "manifests": [s.get("manifest") for s in info["stacks"] if s.get("manifest")]
        },
        "toolchains": info["stacks"],
        "tools": info["tools"],
        "commands": info["commands"],
        "extra_scripts": info["extra"],
        "modules": sorted([{"name": k, **v} for k, v in modules.items()], key=lambda x: -x["loc"])[:16],
        "git": info["git"],
        "profile": info["profile"]
    }

