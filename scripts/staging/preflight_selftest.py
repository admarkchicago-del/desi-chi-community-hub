#!/usr/bin/env python3
"""STAGING-ONLY: proves preflight rejects unsafe targets."""
import sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from preflight import run, APPROVED_ORIGIN, APPROVED_REF

def case(env_files, environ=None, cfg=True):
    d = Path(tempfile.mkdtemp())
    for name, body in env_files.items(): (d / name).write_text(body)
    if cfg:
        (d / "supabase").mkdir(); (d / "supabase/config.toml").write_text(f'project_id = "{APPROVED_REF}"\n')
    return run(d, environ or {})

good = f'VITE_SUPABASE_PROJECT_ID="{APPROVED_REF}"\nVITE_SUPABASE_URL="{APPROVED_ORIGIN}"\n'
cases = {
  "approved": (case({".env": good}), False),
  "production ref": (case({".env": good.replace(APPROVED_REF, "bcimdzwqgpkrfexutmoo")}), True),
  "production URL": (case({".env": good.replace(APPROVED_ORIGIN, "https://bcimdzwqgpkrfexutmoo.supabase.co")}), True),
  "arbitrary host": (case({".env": good.replace(APPROVED_ORIGIN, "https://evil.example.com")}), True),
  "other lovable.cloud": (case({".env": good.replace(APPROVED_ORIGIN, "https://c--other-prod.lovable.cloud")}), True),
  "userinfo trick": (case({".env": good.replace("https://", "https://x@")}), True),
  "http scheme": (case({".env": good.replace("https://", "http://")}), True),
  "alt mode file": (case({".env": good, ".env.production": 'VITE_SUPABASE_URL="https://bcimdzwqgpkrfexutmoo.supabase.co"\n'}), True),
  "process override": (case({".env": good}, {"VITE_SUPABASE_URL": "https://bcimdzwqgpkrfexutmoo.supabase.co"}), True),
  "missing .env": (case({}), True),
  "missing URL": (case({".env": f'VITE_SUPABASE_PROJECT_ID="{APPROVED_REF}"\n'}), True),
  "missing config": (case({".env": good}, cfg=False), True),
}
bad = 0
for name, (errs, should_fail) in cases.items():
    ok = bool(errs) == should_fail
    bad += not ok
    print(("PASS" if ok else "FAIL"), name, "->", "rejected" if errs else "accepted")
sys.exit(1 if bad else 0)
