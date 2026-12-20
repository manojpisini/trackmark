"""Commit message rules (stdlib only): past tense, specific, short, and free of process or tooling vocabulary.
Used by the commit-msg git hook, the dashboard's commit button and `commit-check`. Tasks link to commits through the plan log (a commit hash is recorded when a task is marked done), never through the message."""
import re

PRESENT = set("""add fix update remove delete create implement change refactor merge rename move improve make use support enable disable handle allow prevent bump revert introduce replace clean cleanup tidy adjust tweak correct
resolve extract split reduce increase optimize optimise simplify drop rewrite wire hook install configure set put cut read reset ship polish finalize finalise complete start finish build run test document describe write apply bypass
expose hide show log print emit validate verify check ensure guard harden patch sanitize escape normalise normalize cache load save store sync pin unpin lock unlock release tag deploy publish migrate port upgrade downgrade swap align
format lint refine restructure organize organise streamline stabilize stabilise fortify scaffold bootstrap seed rework revise relax tighten wrap unwrap inline deduplicate dedupe decouple isolate trim prune order sort group count render""".split())
IRREGULAR = set("""built rebuilt made ran reran wrote rewrote overwrote took gave got kept left lost sent spent hid began chose drew fell found held knew led met rose saw sold stood threw won understood undid redid withdrew wove
bound broke fed forgot froze grew hung laid meant paid rode rang sank sat shook shot shut slid spoke spun stole struck swept swung taught told thought woke wore""".split())
NOT_VERBS_ED = {"need", "seed", "feed", "speed", "embed", "proceed", "succeed", "exceed", "bleed", "breed", "shed", "shred", "bed", "red", "wed", "sled", "indeed", "reed", "weed"}
BANNED = [r"phases?", r"plans?", r"planned", r"planning", r"tasks?", r"milestones?", r"roadmaps?", r"backlog", r"sprints?", r"epics?", r"tickets?", r"deliverables?", r"trailmark", r"onboarding", r"ingest\w*", r"dashboard",
          r"agents?", r"agentic", r"ai", r"llm", r"claude", r"anthropic", r"gpt", r"openai", r"copilot", r"gemini", r"cursor", r"p\d+(?:\.\d+)?", r"l-\d+", r"\.trailmark\S*", r"(?:agents|claude|gemini|scan|plan|implementation_plan)\.md", r"map\.json"]
VAGUE = r"\b(wip|misc|miscellaneous|stuff|things?|various|minor|tweaks?|changes|etc|temp|tmp|todo|fixme|hack|asdf|updates)\b"
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50\u2705\u274C]")
MERGE_DEFAULT = re.compile(r"^(Merge (branch|pull request|remote-tracking|tag)\b|Revert \"|fixup! |squash! )")

# Modular rule groups: onboarding and Settings can enable or disable each group independently.
RULE_MODULES = [
    {"id": "past_tense", "label": "Past-tense subject", "desc": "Subject starts with a past-tense verb; default merge/revert wording is rejected."},
    {"id": "no_process", "label": "No process or tooling vocabulary", "desc": "Rejects words like plan, task, phase, agent, dashboard, ticket and vague filler in commit messages."},
    {"id": "specific", "label": "Specific subject", "desc": "At least 12 characters and three words; warns when the subject packs in several 'and' clauses."},
    {"id": "length", "label": "Subject length limit", "desc": "Subject must stay within max_subject characters (default 72)."},
    {"id": "surface", "label": "Clean subject surface", "desc": "Capital first letter, no trailing period, no type prefix (feat:/fix:), no emoji."},
    {"id": "body", "label": "Body formatting", "desc": "Blank line before the body, 72-character wrap, past-tense bullets, no I/we/this commit."},
]


def module_ids():
    return [m["id"] for m in RULE_MODULES]


def normalize_rules(rules):
    """Sanitize configurable commit rule settings while keeping unknown keys harmless."""
    r = dict(rules or {})
    out = {}
    if "enabled" in r: out["enabled"] = bool(r.get("enabled", True))
    if "modules" in r and r.get("modules") is not None:
        valid = set(module_ids()); out["modules"] = [m for m in r.get("modules", []) if m in valid]
    if "max_subject" in r:
        try: out["max_subject"] = max(30, min(160, int(r.get("max_subject") or 72)))
        except (TypeError, ValueError): pass
    if "banned" in r:
        b = r.get("banned") if isinstance(r.get("banned"), list) else []
        out["banned"] = [str(x)[:80] for x in b if str(x).strip()][:50]
    return out


def _clean(msg): return [l for l in str(msg).replace("\r\n", "\n").split("\n") if not l.startswith("#")]


def is_past(word):
    w = word.lower()
    if w in PRESENT: return False
    if w in IRREGULAR: return True
    return w.endswith("ed") and w not in NOT_VERBS_ED and len(w) > 3


def problems(msg, rules=None):
    """Return (errors, warnings), each a list of one-line explanations that include the fix."""
    r = {"max_subject": 72, "banned": [], "enabled": True, **(rules or {})}; E, W = [], []
    L = _clean(msg)
    while L and not L[-1].strip(): L.pop()
    if not r["enabled"]: return [], []
    mods = None if r.get("modules") is None else set(r.get("modules") or [])
    on = lambda name: mods is None or name in mods
    if not L or not L[0].strip(): return ["empty message - describe what changed, in the past tense"], []
    sub = L[0].rstrip(); words = re.findall(r"[A-Za-z][A-Za-z'-]*", sub)
    if on("past_tense"):
        if MERGE_DEFAULT.match(sub): E.append("default merge/revert/squash wording - write your own, e.g. \"Merged the export work into main\" or \"Reverted the cache change that broke startup\"")
        if words and not MERGE_DEFAULT.match(sub) and not is_past(words[0]):
            E.append(f"\"{words[0]}\" is not a past-tense verb - start with e.g. Added, Fixed, Removed, Renamed, Refactored, Replaced, Documented, Tested")
    if on("length") and len(sub) > r["max_subject"]: E.append(f"subject is {len(sub)} characters - keep it to {r['max_subject']} or fewer")
    if on("specific"):
        if len(sub) < 12 or len(words) < 3: E.append("subject too short to be specific - say what changed and where (3+ words)")
        if len(re.findall(r"\band\b", sub, re.I)) > 1: W.append("several \" and \" in the subject - this may be more than one change; consider splitting the commit")
    if on("surface"):
        if sub[:1].islower(): E.append("start the subject with a capital letter")
        if sub.endswith("."): E.append("drop the trailing period from the subject")
        if re.match(r"^\w+(\([^)]*\))?!?:", sub): E.append("no type prefixes like \"feat:\" or \"fix(core):\" - write a plain past-tense sentence")
        if EMOJI.search(str(msg)): E.append("no emoji")
    full = "\n".join(L)
    if on("no_process"):
        for p in BANNED + [re.escape(x) for x in r["banned"]]:
            if (m := re.search(rf"(?<![\w.-])({p})(?![\w])", full, re.I)): E.append(f"\"{m[1]}\" refers to process/tooling vocabulary - describe the code change itself instead"); break
        if (m := re.search(VAGUE, full, re.I)): E.append(f"\"{m[1]}\" is vague - name what changed")
    if on("body"):
        if len(L) > 1 and L[1].strip(): E.append("leave a blank line between the subject and the body")
        for i, ln in enumerate(L[2:], 3):
            if len(ln) > 72 and not re.match(r"^\s*(https?://|[A-Za-z-]+: )", ln): W.append(f"line {i} is {len(ln)} characters - wrap the body at 72")
            b = re.match(r"^\s*[-*]\s+([A-Za-z][A-Za-z'-]*)", ln)
            if b and not is_past(b.group(1)): E.append(f"body bullet \"{b.group(1)}\" is not past tense (line {i})")
            if re.search(r"\b(I|we|this commit|this change)\b", ln, re.I) and not ln.strip().startswith(">"): W.append(f"line {i}: avoid \"I/we/this commit\" - state what changed, in the past tense")
    return E, W


def report(msg, rules=None):
    E, W = problems(msg, rules)
    return (not E), "\n".join([f"  ✗ {x}" for x in E] + [f"  ! {x}" for x in W])


HOOK_BEGIN, HOOK_END = "# TRAILMARK-HOOK:BEGIN", "# TRAILMARK-HOOK:END"
HOOK = f'''{HOOK_BEGIN}
# commit message rules (past tense, no process vocabulary). Remove this block, or run: hooks remove
if command -v tm >/dev/null 2>&1; then tm commit-check --file "$1" || exit 1
elif command -v python3 >/dev/null 2>&1; then python3 -m trackmark commit-check --file "$1" || exit 1
elif command -v python >/dev/null 2>&1; then python -m trackmark commit-check --file "$1" || exit 1
fi
{HOOK_END}
'''

PRE_PUSH_HOOK = f'''{HOOK_BEGIN}
# pre-push integrity gate. Remove this block, or run: hooks remove
if command -v tm >/dev/null 2>&1; then tm check --strict || exit 1
elif command -v python3 >/dev/null 2>&1; then python3 -m trackmark check --strict || exit 1
elif command -v python >/dev/null 2>&1; then python -m trackmark check --strict || exit 1
fi
{HOOK_END}
'''
