#!/usr/bin/env python3
"""STAGING-ONLY fail-closed preflight. Exit 1 unless every env file and override
targets exactly the approved staging origin/ref. Not a network air gap."""
import os, re, sys
from pathlib import Path
from urllib.parse import urlsplit

APPROVED_ORIGIN = "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud"
APPROVED_REF = "aixgvkpakcwjudcrofxb"
FORBIDDEN = ["bcimdzwqgpkrfexutmoo"]
URL_KEYS = ("VITE_SUPABASE_URL", "SUPABASE_URL")
REF_KEYS = ("VITE_SUPABASE_PROJECT_ID", "SUPABASE_PROJECT_ID")

def parse_env(p: Path) -> dict:
    out = {}
    for line in p.read_text().splitlines():
        m = re.match(r'\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$', line)
        if m: out[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return out

def check_url(u: str) -> str | None:
    try: s = urlsplit(u)
    except Exception: return "unparseable URL"
    if s.username or s.password or "@" in s.netloc: return "userinfo not allowed"
    if s.scheme != "https": return "non-https scheme"
    if s.port not in (None, 443): return "unexpected port"
    origin = f"{s.scheme}://{s.hostname}"
    if origin != APPROVED_ORIGIN: return f"origin {origin!r} != approved"
    if s.path not in ("", "/") or s.query or s.fragment: return "URL must be a bare origin"
    return None

def run(root: Path, environ: dict) -> list[str]:
    errs = []
    base = root / ".env"
    if not base.exists(): return [".env missing"]
    files = sorted(p for p in root.glob(".env*") if p.is_file())
    seen_url = False
    for f in files:
        env = parse_env(f)
        raw = f.read_text()
        for bad in FORBIDDEN:
            if bad in raw: errs.append(f"{f.name}: forbidden source ref")
        for k in URL_KEYS:
            if k in env:
                seen_url |= f.name == ".env"
                e = check_url(env[k])
                if e: errs.append(f"{f.name}:{k}: {e}")
        for k in REF_KEYS:
            if k in env and env[k] != APPROVED_REF: errs.append(f"{f.name}:{k}: ref mismatch")
    if not seen_url: errs.append(".env: VITE_SUPABASE_URL missing")
    if parse_env(base).get("VITE_SUPABASE_PROJECT_ID") != APPROVED_REF: errs.append(".env: project id missing/mismatch")
    for k in URL_KEYS + REF_KEYS:  # process-level overrides beat .env in Vite/scripts
        if k in environ:
            v = environ[k]
            e = check_url(v) if k in URL_KEYS else (None if v == APPROVED_REF else "ref mismatch")
            if e: errs.append(f"process env {k}: {e}")
    cfg = root / "supabase/config.toml"
    if not cfg.exists() or f'project_id = "{APPROVED_REF}"' not in cfg.read_text(): errs.append("config.toml project_id missing/mismatch")
    return errs

if __name__ == "__main__":
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    errs = run(root, dict(os.environ))
    if errs:
        print("PREFLIGHT FAIL:\n  " + "\n  ".join(errs), file=sys.stderr); sys.exit(1)
    print(f"PREFLIGHT OK: {APPROVED_ORIGIN} ({APPROVED_REF})")
