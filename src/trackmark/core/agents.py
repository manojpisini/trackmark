"""Configurable agent identities and departments for the catalog UI.

Identity fields are deliberately limited to work context (name, role, department,
status, focus, notes). Gender metadata is never stored, inferred or exposed.
All defaults use fictional names and departments.
"""
import copy
import re

AGENT_STATUSES = ("active", "paused", "retired")
AGENT_FIELDS = ("id", "name", "role", "department", "status", "focus", "notes")
DEPARTMENT_FIELDS = ("id", "name", "description")
MAX_AGENTS = 40
MAX_DEPARTMENTS = 20

DEFAULT_DEPARTMENTS = [
    {"id": "engineering", "name": "Engineering", "description": "Builds and maintains product behaviour, code and automated tests."},
    {"id": "quality", "name": "Quality & Assurance", "description": "Verifies behaviour, runs regression suites and guards release gates."},
    {"id": "security", "name": "Security & Trust", "description": "Reviews access, input safety, dependency risk and attack surface."},
    {"id": "design", "name": "Product & Design", "description": "Shapes user flows, interface clarity and onboarding experiences."},
    {"id": "operations", "name": "Operations & Release", "description": "Keeps builds, CI, packaging and runtime operations healthy."},
    {"id": "knowledge", "name": "Knowledge & Docs", "description": "Maintains decision records, usage guides and handoff notes."},
]

DEFAULT_AGENTS = [
    {"id": "ada-quill", "name": "Ada Quill", "role": "Builder", "department": "engineering",
     "status": "active", "focus": "Core features, refactors and focused tests", "notes": "Pairs with Verifier on acceptance checks."},
    {"id": "brin-tallow", "name": "Brin Tallow", "role": "Verifier", "department": "quality",
     "status": "active", "focus": "Regression runs, evidence receipts and release gates", "notes": "Confirms commands and outputs before tasks finish."},
    {"id": "cove-marlow", "name": "Cove Marlow", "role": "Sentinel", "department": "security",
     "status": "active", "focus": "Threat modeling, dependency review and attack surface reduction", "notes": "Flags risky inputs and secret exposure early."},
    {"id": "dara-pell", "name": "Dara Pell", "role": "Cartographer", "department": "design",
     "status": "active", "focus": "Information architecture, dashboards and onboarding flows", "notes": "Keeps navigation legible and keyboard friendly."},
    {"id": "ember-voss", "name": "Ember Voss", "role": "Steward", "department": "operations",
     "status": "active", "focus": "CI/CD, release verification and operational runbooks", "notes": "Checks packaging and cross-OS readiness."},
    {"id": "fable-quince", "name": "Fable Quince", "role": "Archivist", "department": "knowledge",
     "status": "active", "focus": "Decision records, usage docs and handoff notes", "notes": "Turns solved problems into reusable evidence."},
]

DEFAULT_CATALOG = {"departments": DEFAULT_DEPARTMENTS, "agents": DEFAULT_AGENTS}


def _slug(value, fallback):
    s = re.sub(r"[^a-z0-9]+", "-", str(value or "").strip().lower()).strip("-")
    return (s[:40] or fallback)


def _unique(base, seen, fallback):
    cid = _slug(base, fallback); n = 2
    while cid in seen:
        cid = f"{_slug(base, fallback)[:34]}-{n}"; n += 1
    seen.add(cid); return cid


def normalize_departments(items):
    out, seen = [], set()
    for i, raw in enumerate(items if isinstance(items, list) else []):
        if not isinstance(raw, dict): continue
        name = " ".join(str(raw.get("name", "")).split())[:80]
        if not name: continue
        did = _unique(raw.get("id") or name, seen, f"dept-{i + 1}")
        out.append({"id": did, "name": name, "description": " ".join(str(raw.get("description", "")).split())[:240]})
        if len(out) >= MAX_DEPARTMENTS: break
    return out


def normalize_agents(items, departments):
    """Normalize identities; drops any metadata outside the work-context allowlist (e.g. gender)."""
    dept_ids = [d["id"] for d in departments]
    allowed = set(dept_ids)
    out, seen = [], set()
    for i, raw in enumerate(items if isinstance(items, list) else []):
        if not isinstance(raw, dict): continue
        name = " ".join(str(raw.get("name", "")).split())[:80] or f"Agent {i + 1}"
        aid = _unique(raw.get("id") or name, seen, f"agent-{i + 1}")
        dept = _slug(raw.get("department") or "", "")
        if dept not in allowed: dept = "unassigned"
        status = str(raw.get("status", "active")).strip().lower()
        if status not in AGENT_STATUSES: status = "active"
        out.append({
            "id": aid, "name": name,
            "role": " ".join(str(raw.get("role", "")).split())[:60] or "Contributor",
            "department": dept, "status": status,
            "focus": " ".join(str(raw.get("focus", "")).split())[:200],
            "notes": " ".join(str(raw.get("notes", "")).split())[:400],
        })
        if len(out) >= MAX_AGENTS: break
    return out


def normalize_catalog(data):
    """Build a safe catalog from stored or submitted data. Missing keys fall back to the fictional defaults."""
    data = data if isinstance(data, dict) else {}
    if "departments" in data:
        depts = normalize_departments(data.get("departments"))
        if not depts: depts = copy.deepcopy(DEFAULT_DEPARTMENTS)
    else:
        depts = copy.deepcopy(DEFAULT_DEPARTMENTS)
    if "agents" in data:
        agents = normalize_agents(data.get("agents"), depts)
    else:
        agents = normalize_agents(copy.deepcopy(DEFAULT_AGENTS), depts)
    if any(a["department"] == "unassigned" for a in agents) and not any(d["id"] == "unassigned" for d in depts):
        depts.append({"id": "unassigned", "name": "Unassigned", "description": "Identities waiting for a department assignment."})
    return {"departments": depts, "agents": agents}


def default_catalog():
    return copy.deepcopy(DEFAULT_CATALOG)


def agent_catalog(cfg=None):
    stored = (cfg or {}).get("agent_catalog") if isinstance(cfg, dict) else None
    if not isinstance(stored, dict) or not stored:
        return default_catalog()
    return normalize_catalog(stored)


def save_catalog(cfg, data):
    """Normalize and store the catalog in config; returns the saved catalog."""
    cat = normalize_catalog(data)
    cfg["agent_catalog"] = cat
    return cat


def catalog_usage(catalog, usage):
    """Attach log activity counts by identity id or display name."""
    usage = usage or {}
    for a in catalog.get("agents", []):
        n = int(usage.get(a["id"], 0)) + (int(usage.get(a["name"], 0)) if a["name"] != a["id"] else 0)
        a["usage"] = n
    return catalog


def catalog_metadata():
    """Field schema for clients and validation checks (never includes gender or inferred traits)."""
    return {"agent_fields": list(AGENT_FIELDS), "department_fields": list(DEPARTMENT_FIELDS),
            "statuses": list(AGENT_STATUSES), "max_agents": MAX_AGENTS, "max_departments": MAX_DEPARTMENTS}
