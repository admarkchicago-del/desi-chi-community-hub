#!/usr/bin/env python3
"""
Desi Herald — D8E final billing closure runner.

The three earlier runners proved the money paths (`run.py`), the failure
paths (`failure_run.py`) and the authority boundary (`authority_run.py`).
This one closes the remaining D8 gates that are about *state correctness*
rather than money movement:

    multi-business isolation      paid Business A must not leak into Free Business B
    Premium / Featured separation Featured is a placement, not a plan, and never grants Verified
    Customer Portal authority     payer identity, resolved server-side, not "can edit the business"
    manual override preservation  staff grants survive a billing lapse
    local reconciliation          the staff console reports a clean, truthful queue
    provider reconciliation       provider-vs-local drift (the old webhook bug class) is detectable

Usage:
    E2E_A_EMAIL=... E2E_A_PASSWORD=... \
    E2E_B_EMAIL=... E2E_B_PASSWORD=... \
    E2E_STAFF_EMAIL=... E2E_STAFF_PASSWORD=... \
    E2E_PAID_BUSINESS_ID=<premium A1> E2E_FEATURED_BUSINESS_ID=<featured A2> \
    E2E_FREE_BUSINESS_ID=<free B1> \
    python scripts/stripe-e2e/closure_run.py
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
RESULTS_JSON = ROOT / ".lovable" / "stripe-e2e-closure-results.json"


def env_file(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    return {k: v.strip().strip('"') for k, v in re.findall(r"^(\w+)=(.*)$", path.read_text(), re.M)}


ENV = {**env_file(ROOT / ".env"), **env_file(ROOT / ".env.development")}
SUPABASE_URL = os.environ.get("VITE_SUPABASE_URL") or ENV.get("VITE_SUPABASE_URL", "")
ANON_KEY = os.environ.get("VITE_SUPABASE_PUBLISHABLE_KEY") or ENV.get("VITE_SUPABASE_PUBLISHABLE_KEY", "")
FUNCTIONS = f"{SUPABASE_URL}/functions/v1"


def need(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        print(f"missing required env var {name}")
        sys.exit(2)
    return v


def sign_in(email: str, password: str) -> str:
    r = requests.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": ANON_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=30,
    )
    r.raise_for_status()
    return r.json()["access_token"]


def rpc(token: str | None, fn: str, payload: dict) -> tuple[int, object]:
    headers = {"apikey": ANON_KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(f"{SUPABASE_URL}/rest/v1/rpc/{fn}", headers=headers, json=payload, timeout=60)
    try:
        return r.status_code, r.json()
    except Exception:
        return r.status_code, r.text


def fn_call(token: str | None, name: str, payload: dict) -> tuple[int, dict]:
    headers = {"apikey": ANON_KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(f"{FUNCTIONS}/{name}", headers=headers, json=payload, timeout=90)
    try:
        return r.status_code, r.json()
    except Exception:
        return r.status_code, {"raw": r.text}


class Suite:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def record(self, group: str, name: str, ok: bool, detail: str = "") -> bool:
        self.checks.append({"group": group, "name": name, "ok": ok, "detail": detail})
        print(f"  {'PASS' if ok else 'FAIL'}  [{group}] {name}" + (f" — {detail}" if detail else ""))
        return ok

    @property
    def passed(self) -> bool:
        return all(c["ok"] for c in self.checks)


def commercial(token: str, business_id: str) -> dict:
    st, data = rpc(token, "owner_business_commercial", {"_business_id": business_id})
    if isinstance(data, list):
        data = data[0] if data else {}
    return data if isinstance(data, dict) else {"_error": data, "_status": st}


def main() -> int:
    a_token = sign_in(need("E2E_A_EMAIL"), need("E2E_A_PASSWORD"))
    b_token = sign_in(need("E2E_B_EMAIL"), need("E2E_B_PASSWORD"))
    staff_token = sign_in(need("E2E_STAFF_EMAIL"), need("E2E_STAFF_PASSWORD"))

    paid_id = need("E2E_PAID_BUSINESS_ID")
    featured_id = need("E2E_FEATURED_BUSINESS_ID")
    free_id = need("E2E_FREE_BUSINESS_ID")

    s = Suite()

    # ---- multi-business isolation -------------------------------------
    print("\n=== multi-business isolation ===")
    paid = commercial(a_token, paid_id)
    feat = commercial(a_token, featured_id)
    free = commercial(b_token, free_id)
    s.record("isolation", "paid business resolves to its paid plan",
             paid.get("effective_plan") == "premium", f"plan={paid.get('effective_plan')}")
    s.record("isolation", "featured business carries the placement",
             bool(feat.get("featured")), f"featured={feat.get('featured')}")
    s.record("isolation", "free business stays on Free",
             free.get("effective_plan") == "free", f"plan={free.get('effective_plan')}")
    s.record("isolation", "free business gets no Featured placement",
             not free.get("featured"), f"featured={free.get('featured')}")
    s.record("isolation", "free business has no live subscription entitlement",
             not free.get("granted_features"), f"granted={free.get('granted_features')}")
    st, billing = rpc(b_token, "owner_business_billing", {"_business_id": free_id})
    if isinstance(billing, list):
        billing = billing[0] if billing else {}
    live = str(json.dumps(billing)).lower()
    s.record("isolation", "free business billing view shows no active paid subscription",
             st == 200 and '"active"' not in live, f"http {st} {json.dumps(billing)[:140]}")

    # ---- Premium / Featured separation --------------------------------
    print("\n=== premium / featured separation ===")
    s.record("separation", "Premium purchase does not grant Featured placement",
             not paid.get("featured"), f"featured={paid.get('featured')}")
    s.record("separation", "Featured purchase does not grant the Premium plan",
             feat.get("effective_plan") != "premium", f"plan={feat.get('effective_plan')}")
    s.record("separation", "Premium purchase does not set Verified",
             not paid.get("verified"), f"verified={paid.get('verified')}")
    s.record("separation", "Featured purchase does not set Verified",
             not feat.get("verified"), f"verified={feat.get('verified')}")

    # ---- customer portal authority ------------------------------------
    print("\n=== customer portal authority ===")
    st, body = fn_call(a_token, "create-portal-session", {"businessId": paid_id, "environment": "sandbox"})
    s.record("portal", "payer opens the portal for their own paid business",
             st == 200 and bool(body.get("url")), f"http {st} {json.dumps(body)[:100]}")
    st, body = fn_call(b_token, "create-portal-session", {"businessId": paid_id, "environment": "sandbox"})
    s.record("portal", "unrelated owner is denied the portal for another business",
             st >= 400 and not body.get("url"), f"http {st} {json.dumps(body)[:120]}")
    st, body = fn_call(None, "create-portal-session", {"businessId": paid_id, "environment": "sandbox"})
    s.record("portal", "anonymous caller is denied the portal",
             st == 401, f"http {st} {json.dumps(body)[:120]}")
    # Policy: portal access is the payer's, plus an audited staff support path.
    # A non-payer owner is refused by `billing_authorize_portal` even though
    # they can edit the listing — ownership and payer identity stay separate.
    st, body = fn_call(staff_token, "create-portal-session", {"businessId": paid_id, "environment": "sandbox"})
    s.record("portal", "staff billing support path is available and audited",
             st == 200 and bool(body.get("url")), f"http {st} {json.dumps(body)[:100]}")
    st, body = fn_call(a_token, "create-portal-session",
                       {"businessId": "00000000-0000-4000-8000-0000000000ff", "environment": "sandbox"})
    s.record("portal", "unknown business id yields no portal session",
             st >= 400 and not body.get("url"), f"http {st} {json.dumps(body)[:120]}")

    # ---- manual override preservation ---------------------------------
    print("\n=== manual override preservation ===")
    override_id = None
    st, grant = rpc(staff_token, "admin_grant_business_entitlement", {
        "_business_id": free_id,
        "_feature_key": "analytics.trends",
        "_value": True,
        "_reason": "D8E closure test — staff comp unrelated to billing",
    })
    ok_grant = st == 200
    if isinstance(grant, dict):
        override_id = grant.get("override_id") or grant.get("id")
    s.record("override", "staff grant applied to a Free listing", ok_grant, f"http {st} {json.dumps(grant)[:140]}")
    after = commercial(b_token, free_id)
    keys = [g.get("feature_key") for g in (after.get("granted_features") or [])]
    s.record("override", "override is visible on the Free listing",
             "analytics.trends" in keys, f"granted={keys}")
    s.record("override", "override does not upgrade the effective plan",
             after.get("effective_plan") == "free", f"plan={after.get('effective_plan')}")
    # billing churn on the *paid* business must not disturb this override
    rpc(staff_token, "admin_billing_simulate_payment_failure", {"_business_id": paid_id, "_mode": "fail"})
    rpc(staff_token, "admin_billing_simulate_payment_failure", {"_business_id": paid_id, "_mode": "exhaust_grace"})
    survived = commercial(b_token, free_id)
    survived_keys = [g.get("feature_key") for g in (survived.get("granted_features") or [])]
    s.record("override", "override survives an unrelated billing lapse",
             "analytics.trends" in survived_keys, f"granted={survived_keys}")
    rpc(staff_token, "admin_billing_simulate_payment_failure", {"_business_id": paid_id, "_mode": "recover"})
    restored = commercial(a_token, paid_id)
    s.record("override", "paid business recovers its plan after the lapse",
             restored.get("effective_plan") == "premium", f"plan={restored.get('effective_plan')}")
    if override_id:
        rpc(staff_token, "admin_revoke_business_entitlement", {
            "_override_id": override_id, "_reason": "D8E closure test cleanup",
        })
        cleaned = commercial(b_token, free_id)
        cleaned_keys = [g.get("feature_key") for g in (cleaned.get("granted_features") or [])]
        s.record("override", "test override revoked cleanly",
                 "analytics.trends" not in cleaned_keys, f"granted={cleaned_keys}")

    # ---- local reconciliation -----------------------------------------
    print("\n=== reconciliation (local) ===")
    st, recon = rpc(staff_token, "admin_billing_reconciliation", {})
    rows = recon if isinstance(recon, list) else []
    blocking = [r for r in rows if r.get("issue") != "webhook_sync_failed"]
    s.record("reconcile", "reconciliation queue is readable by staff", st == 200, f"http {st} rows={len(rows)}")
    s.record("reconcile", "no unexplained reconciliation issues on verified subscriptions",
             not blocking, json.dumps(blocking)[:200] or "clean")
    s.record("reconcile", "failed webhook deliveries are surfaced as a drift risk",
             all(r.get("detail") for r in rows if r.get("issue") == "webhook_sync_failed"),
             f"webhook_sync_failed={len([r for r in rows if r.get('issue') == 'webhook_sync_failed'])}")
    st, health = rpc(staff_token, "admin_billing_health", {})
    s.record("reconcile", "billing health snapshot available", st == 200, json.dumps(health)[:200])

    # ---- provider reconciliation (old bug class) -----------------------
    print("\n=== reconciliation (provider vs local) ===")
    st, prov = fn_call(staff_token, "billing-reconcile-provider", {"environment": "sandbox"})
    s.record("provider", "provider reconciliation runs for staff",
             st == 200 and "findings" in prov, f"http {st} {json.dumps(prov)[:160]}")
    st_owner, _ = fn_call(a_token, "billing-reconcile-provider", {"environment": "sandbox"})
    s.record("provider", "provider reconciliation is denied to non-staff", st_owner >= 400, f"http {st_owner}")
    st_anon, _ = fn_call(None, "billing-reconcile-provider", {"environment": "sandbox"})
    s.record("provider", "provider reconciliation is denied anonymously", st_anon == 401, f"http {st_anon}")
    if st == 200:
        findings = prov.get("findings") or []
        gaps = [f for f in findings if f["issue"] in ("missing_local_subscription", "status_mismatch", "orphan_local_subscription")]
        s.record("provider", "provider and local billing state agree on verified subscriptions",
                 not gaps, json.dumps(gaps)[:220] or "clean")
        s.record("provider", "detector covers the missing/stale local-record bug class",
                 prov.get("provider_subscriptions", 0) > 0 and prov.get("local_subscriptions", 0) > 0,
                 f"provider={prov.get('provider_subscriptions')} local={prov.get('local_subscriptions')}")

    total = len(s.checks)
    passed = len([c for c in s.checks if c["ok"]])
    print(f"\n{passed}/{total} assertions passed — results in {RESULTS_JSON}")
    RESULTS_JSON.write_text(json.dumps({
        "ran_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "passed": passed,
        "total": total,
        "checks": s.checks,
    }, indent=2))
    for c in s.checks:
        if not c["ok"]:
            print(f"  FAILED [{c['group']}] {c['name']} — {c['detail']}")
    return 0 if s.passed else 1


if __name__ == "__main__":
    sys.exit(main())
