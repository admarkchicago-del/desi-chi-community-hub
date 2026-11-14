#!/usr/bin/env python3
"""STAGING-ONLY anon HTTP probes for M0. Outbound allowlist = approved staging
origin only; redirects are never followed. Uses only the publishable key."""
import json, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit
import requests
sys.path.insert(0, str(Path(__file__).parent))
from preflight import APPROVED_ORIGIN, parse_env

root = Path(__file__).resolve().parents[2]
subprocess.run(["python3", str(Path(__file__).parent / "preflight.py"), str(root)], check=True)
KEY = parse_env(root / ".env")["VITE_SUPABASE_PUBLISHABLE_KEY"]

class AllowlistSession(requests.Session):
    def request(self, method, url, **kw):
        s = urlsplit(url)
        if f"{s.scheme}://{s.netloc}" != APPROVED_ORIGIN:
            raise RuntimeError(f"egress blocked: {s.netloc}")
        kw["allow_redirects"] = False
        r = super().request(method, url, timeout=20, **kw)
        if 300 <= r.status_code < 400:
            raise RuntimeError(f"redirect blocked -> {r.headers.get('location')}")
        return r

S = AllowlistSession(); S.headers.update({"apikey": KEY, "Content-Type": "application/json"})
Z = "00000000-0000-0000-0000-000000000001"
probes = [
  ("POST", "/rest/v1/event_orders", {"event_id": Z, "buyer_name": "x", "buyer_email": "x@example.invalid"}, "deny"),
  ("POST", "/rest/v1/event_tickets", {"event_id": Z, "order_id": Z, "tier_id": Z, "ticket_code": "x"}, "deny"),
  ("POST", "/rest/v1/event_ticket_tiers", {"event_id": Z, "name": "x"}, "deny"),
  ("PATCH", "/rest/v1/event_orders?id=not.is.null", {"buyer_name": "x"}, "deny"),
  ("PATCH", "/rest/v1/event_ticket_tiers?id=not.is.null", {"name": "x"}, "deny"),
  ("DELETE", "/rest/v1/event_tickets?id=not.is.null", None, "deny"),
  ("GET", "/rest/v1/event_orders?select=id", None, "deny"),
  ("GET", "/rest/v1/event_organizers?select=verification_note", None, "deny"),
  ("GET", "/rest/v1/event_organizers?select=*", None, "deny"),
  ("POST", "/rest/v1/rpc/increment_tier_sold", {"_tier_id": Z, "_qty": 1}, "deny"),
  ("POST", "/rest/v1/rpc/lookup_ticket_by_code", {"_code": "x"}, "deny"),
  ("POST", "/rest/v1/rpc/admin_events_set_organizer_verification", {"_organizer_id": Z, "_state": "verified", "_note": "x"}, "deny"),
  ("GET", "/rest/v1/event_organizers?select=id,name,slug,verified,website", None, "ok"),
  ("GET", "/rest/v1/events?select=id,slug,external_url&limit=1", None, "ok"),
]
fails = 0
for m, path, body, exp in probes:
    r = S.request(m, APPROVED_ORIGIN + path, data=json.dumps(body) if body else None)
    got = "ok" if r.status_code < 300 else "deny"
    ok = got == exp; fails += not ok
    print(("PASS" if ok else "FAIL"), m, path.split("?")[0], r.status_code, (r.json().get("code") if r.status_code >= 300 and r.content else ""))
for bad in ["https://bcimdzwqgpkrfexutmoo.supabase.co/rest/v1/", "https://example.com/"]:
    try: S.get(bad); print("FAIL egress allowed", bad); fails += 1
    except RuntimeError as e: print("PASS", e)
sys.exit(1 if fails else 0)
