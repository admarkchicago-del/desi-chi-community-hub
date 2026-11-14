#!/usr/bin/env python3
"""
Desi Herald — payment-failure / grace / downgrade E2E runner (D8B).

Companion to `run.py`. Where `run.py` proves that money buys access, this
runner proves the opposite direction: that a *failed* payment degrades access
gracefully and never takes a business off the public directory.

For each plan under test (Premium, Featured) it drives the staff-only,
test-mode-only simulator through the full lifecycle and asserts server truth at
every step:

    1. baseline        paid plan active, business publicly readable
    2. fail            billing past_due, grace window open in the future,
                       PAID ACCESS RETAINED (this is the grace guarantee)
    3. exhaust_grace   grace collapses, subscription expires, entitlements
                       fall back to Free / not-featured
    4. recover         paid state restored, grace cleared

At every step it re-checks public directory access with an ANONYMOUS client.
The listing's moderation status and public readability must be byte-identical
to the baseline — a billing problem is never a moderation problem.

Usage:
    E2E_STAFF_EMAIL=staff@example.com \
    E2E_STAFF_PASSWORD=... \
    E2E_PREMIUM_BUSINESS_ID=<uuid> \
    E2E_FEATURED_BUSINESS_ID=<uuid> \
    python scripts/stripe-e2e/failure_run.py

Optional:
    E2E_BUSINESS_ID   fallback used for any plan-specific id that is missing
    E2E_CASES         comma list, e.g. premium,featured
    E2E_BASE_URL      default http://localhost:8080
    E2E_KEEP_FAILED   1 = skip the final recover step (leave it broken)
    E2E_NO_WRITE      1 = do not update the closeout document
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
CLOSEOUT = ROOT / ".lovable" / "desiherald-directory-d8-billing-activation-closeout.md"
RESULTS_JSON = ROOT / ".lovable" / "stripe-e2e-failure-results.json"
START = "<!-- STRIPE-E2E-FAILURE:START -->"
END = "<!-- STRIPE-E2E-FAILURE:END -->"

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:8080").rstrip("/")
ALL_CASES = ["premium", "featured"]
GRACE_STATES = {"past_due", "grace", "unpaid"}
LAPSED_STATES = {"expired", "canceled"}


def read_env_file(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.exists():
        return out
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip().strip('"').strip("'")
    return out


ENV = {**read_env_file(ROOT / ".env"), **read_env_file(ROOT / ".env.development"), **os.environ}
SUPABASE_URL = ENV.get("VITE_SUPABASE_URL", "").rstrip("/")
ANON_KEY = ENV.get("VITE_SUPABASE_PUBLISHABLE_KEY", "")
PK_TOKEN = ENV.get("VITE_PAYMENTS_CLIENT_TOKEN", "")


def fail(msg: str) -> None:
    print(f"config error: {msg}", file=sys.stderr)
    sys.exit(2)


def now() -> datetime:
    return datetime.now(timezone.utc)


def parse_ts(v):
    if not v:
        return None
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00"))
    except ValueError:
        return None


# ---------------------------------------------------------------- server side

def sign_in(email: str, password: str) -> str:
    r = requests.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": ANON_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=30,
    )
    if r.status_code != 200:
        fail(f"staff sign-in failed ({r.status_code}): {r.text[:200]}")
    return r.json()["access_token"]


def rpc(token: str | None, name: str, payload: dict | None = None) -> tuple[int, object]:
    headers = {"apikey": ANON_KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(
        f"{SUPABASE_URL}/rest/v1/rpc/{name}", headers=headers, json=payload or {}, timeout=45
    )
    try:
        return r.status_code, r.json()
    except Exception:
        return r.status_code, r.text[:300]


def simulate(token: str, business_id: str, mode: str) -> tuple[int, object]:
    return rpc(token, "admin_billing_simulate_payment_failure", {
        "_business_id": business_id,
        "_mode": mode,
    })


def entitlements(token: str, business_id: str) -> dict:
    """Commercial resolver — carries the effective plan and featured placement."""
    _, data = rpc(token, "admin_business_commercial", {"_business_id": business_id})
    if isinstance(data, list):
        data = data[0] if data else {}
    return data if isinstance(data, dict) else {}



def subscription(token: str, business_id: str) -> dict:
    r = requests.get(
        f"{SUPABASE_URL}/rest/v1/directory_subscriptions",
        headers={"apikey": ANON_KEY, "Authorization": f"Bearer {token}"},
        params={
            "business_id": f"eq.{business_id}",
            "environment": "eq.test",
            "select": "id,plan_code,billing_interval,billing_status,grace_until,current_period_end,ended_at,state_synced_at",
            "order": "state_synced_at.desc",
            "limit": "1",
        },
        timeout=30,
    )
    rows = r.json() if r.ok else []
    return rows[0] if rows else {}


def public_view(business_id: str) -> dict:
    """Anonymous read of the listing — exactly what a visitor's browser does."""
    r = requests.get(
        f"{SUPABASE_URL}/rest/v1/businesses",
        headers={"apikey": ANON_KEY},
        params={"id": f"eq.{business_id}", "select": "id,name,slug,status"},
        timeout=30,
    )
    rows = r.json() if r.ok else []
    row = rows[0] if isinstance(rows, list) and rows else {}
    return {
        "http": r.status_code,
        "readable": bool(row),
        "status": row.get("status"),
        "slug": row.get("slug"),
    }


def plan_of(ent: dict) -> str:
    return str(ent.get("effective_plan") or ent.get("plan") or ent.get("plan_code") or "free")


def is_featured(ent: dict) -> bool:
    return bool(ent.get("is_featured") or ent.get("featured") or ent.get("featured_effective"))


def has_paid_access(ent: dict, plan: str) -> bool:
    return is_featured(ent) if plan == "featured" else plan_of(ent) not in ("", "free")


# ---------------------------------------------------------------- assertions

class Case:
    def __init__(self, plan: str, business_id: str):
        self.plan = plan
        self.business_id = business_id
        self.checks: list[dict] = []
        self.reason = ""

    def check(self, name: str, ok: bool, detail: str = "") -> bool:
        self.checks.append({"name": name, "ok": bool(ok), "detail": detail})
        print(f"    {'PASS' if ok else 'FAIL'}  {name}{f' — {detail}' if detail else ''}")
        if not ok and not self.reason:
            self.reason = f"{name}: {detail}" if detail else name
        return bool(ok)

    @property
    def passed(self) -> bool:
        return bool(self.checks) and all(c["ok"] for c in self.checks)


def run_case(token: str, plan: str, business_id: str) -> Case:
    case = Case(plan, business_id)
    print(f"\n=== {plan} — payment failure lifecycle ===")

    # ---- 1. baseline -------------------------------------------------------
    base_pub = public_view(business_id)
    base_ent = entitlements(token, business_id)
    base_sub = subscription(token, business_id)
    print(f"  baseline: billing={base_sub.get('billing_status')} plan={plan_of(base_ent)} "
          f"featured={is_featured(base_ent)} public={base_pub}")

    if not base_sub:
        case.check("test-mode subscription exists", False, "no test subscription — run run.py first")
        return case
    if not case.check("baseline paid access", has_paid_access(base_ent, plan),
                      f"plan={plan_of(base_ent)} featured={is_featured(base_ent)}"):
        return case
    case.check("baseline publicly readable", base_pub["readable"], f"http {base_pub['http']}")

    def public_unchanged(step: str) -> None:
        pub = public_view(business_id)
        case.check(
            f"{step}: public directory access uninterrupted",
            pub["readable"] == base_pub["readable"]
            and pub["status"] == base_pub["status"]
            and pub["slug"] == base_pub["slug"],
            f"{pub} vs baseline {base_pub}",
        )

    # ---- 2. simulate failed payment ---------------------------------------
    code, res = simulate(token, business_id, "fail")
    if not case.check("simulator: toggle failure authorised", code == 200, f"http {code}: {str(res)[:160]}"):
        return case

    sub = subscription(token, business_id)
    ent = entitlements(token, business_id)
    grace = parse_ts(sub.get("grace_until"))
    case.check("failure: billing marked past due", sub.get("billing_status") in GRACE_STATES,
               f"status={sub.get('billing_status')}")
    case.check("failure: grace window open in the future", bool(grace and grace > now()),
               f"grace_until={sub.get('grace_until')}")
    case.check("grace: paid access retained during grace", has_paid_access(ent, plan),
               f"plan={plan_of(ent)} featured={is_featured(ent)}")
    public_unchanged("grace")

    # ---- 3. exhaust the grace window --------------------------------------
    code, res = simulate(token, business_id, "exhaust_grace")
    if not case.check("simulator: grace exhaustion authorised", code == 200, f"http {code}: {str(res)[:160]}"):
        return case

    sub = subscription(token, business_id)
    ent = entitlements(token, business_id)
    case.check("downgrade: subscription lapsed", sub.get("billing_status") in LAPSED_STATES,
               f"status={sub.get('billing_status')}")
    if plan == "featured":
        case.check("downgrade: featured placement removed", not is_featured(ent),
                   f"featured={is_featured(ent)}")
    else:
        case.check("downgrade: entitlements fall back to Free", plan_of(ent) == "free",
                   f"plan={plan_of(ent)}")
    public_unchanged("downgrade")

    # ---- 4. recover --------------------------------------------------------
    if os.environ.get("E2E_KEEP_FAILED") == "1":
        print("  E2E_KEEP_FAILED=1 — leaving the subscription in the lapsed state")
        return case

    code, res = simulate(token, business_id, "recover")
    if not case.check("simulator: recovery authorised", code == 200, f"http {code}: {str(res)[:160]}"):
        return case

    sub = subscription(token, business_id)
    ent = entitlements(token, business_id)
    case.check("recovery: billing active again", sub.get("billing_status") == "active",
               f"status={sub.get('billing_status')}")
    case.check("recovery: grace window cleared", sub.get("grace_until") in (None, ""),
               f"grace_until={sub.get('grace_until')}")
    case.check("recovery: paid access restored", has_paid_access(ent, plan),
               f"plan={plan_of(ent)} featured={is_featured(ent)}")
    public_unchanged("recovery")
    return case


# ---------------------------------------------------------------- reporting

STEP_ROWS = [
    ("Grace retained", ["grace: paid access retained during grace", "failure: grace window open in the future",
                        "failure: billing marked past due"]),
    ("Downgrade", ["downgrade: subscription lapsed", "downgrade: entitlements fall back to Free",
                   "downgrade: featured placement removed"]),
    ("Recovery", ["recovery: billing active again", "recovery: grace window cleared",
                  "recovery: paid access restored"]),
    ("Public access", ["baseline publicly readable", "grace: public directory access uninterrupted",
                       "downgrade: public directory access uninterrupted",
                       "recovery: public directory access uninterrupted"]),
]


def group_result(case: Case, names: list[str]) -> str:
    hits = [c for c in case.checks if c["name"] in names]
    if not hits:
        return "—"
    return "PASS" if all(c["ok"] for c in hits) else "FAIL"


def render_table(cases: list[Case], ran_at: str) -> str:
    lines = [
        START,
        "",
        f"_Automated payment-failure / grace / downgrade run — {ran_at}. Generated by "
        "`scripts/stripe-e2e/failure_run.py`; do not edit by hand._",
        "",
        "| Plan | Grace retained | Downgrade | Recovery | Public access | Result |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for c in cases:
        cells = " | ".join(group_result(c, names) for _label, names in STEP_ROWS)
        lines.append(f"| {c.plan.capitalize()} | {cells} | **{'PASS' if c.passed else 'FAIL'}** |")
    passed = sum(1 for c in cases if c.passed)
    lines += [
        "",
        f"**{passed}/{len(cases)} passed.** Public directory readability was re-checked with an "
        "anonymous client after every state change — a failed payment removes paid entitlements only, "
        "never the listing.",
        "",
        END,
    ]
    for c in cases:
        if not c.passed and c.reason:
            lines.insert(len(lines) - 1, f"- {c.plan}: first failure — {c.reason}")
    return "\n".join(lines)


def write_closeout(block: str) -> None:
    if os.environ.get("E2E_NO_WRITE") == "1" or not CLOSEOUT.exists():
        return
    text = CLOSEOUT.read_text()
    if START in text and END in text:
        text = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _m: block, text, flags=re.S)
    else:
        text = text.rstrip() + "\n\n## 8. Payment failure, grace and downgrade\n\n" + block + "\n"
    CLOSEOUT.write_text(text)


# ---------------------------------------------------------------- main

def main() -> int:
    email = os.environ.get("E2E_STAFF_EMAIL") or os.environ.get("E2E_EMAIL")
    password = os.environ.get("E2E_STAFF_PASSWORD") or os.environ.get("E2E_PASSWORD")
    if not (email and password):
        fail("E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD are required (needs manage_directory_billing)")
    if not SUPABASE_URL or not ANON_KEY:
        fail("backend URL / key missing from .env")
    if PK_TOKEN and not PK_TOKEN.startswith("pk_test_"):
        fail("VITE_PAYMENTS_CLIENT_TOKEN is not a test-mode key — refusing to run against live")

    fallback = os.environ.get("E2E_BUSINESS_ID")
    wanted = [c.strip() for c in os.environ.get("E2E_CASES", ",".join(ALL_CASES)).split(",") if c.strip()]
    for c in wanted:
        if c not in ALL_CASES:
            fail(f"unknown case '{c}'")

    targets: list[tuple[str, str]] = []
    for plan in wanted:
        bid = os.environ.get(f"E2E_{plan.upper()}_BUSINESS_ID") or fallback
        if not bid:
            fail(f"E2E_{plan.upper()}_BUSINESS_ID (or E2E_BUSINESS_ID) is required for the {plan} case")
        targets.append((plan, bid))

    token = sign_in(email, password)

    # Authority gate: the simulator must reject callers without billing rights,
    # so a 200 here also proves the staff account is correctly permissioned.
    code, _ = rpc(token, "admin_billing_simulation_targets")
    if code != 200:
        fail(f"staff account cannot use the simulator (http {code}) — needs manage_directory_billing")

    cases = [run_case(token, plan, bid) for plan, bid in targets]

    ran_at = now().strftime("%Y-%m-%d %H:%M UTC")
    RESULTS_JSON.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(
        {"ran_at": ran_at, "cases": [
            {"plan": c.plan, "business_id": c.business_id, "passed": c.passed,
             "reason": c.reason, "checks": c.checks} for c in cases]},
        indent=2,
    ) + "\n")
    write_closeout(render_table(cases, ran_at))

    ok = all(c.passed for c in cases)
    print(f"\n{sum(1 for c in cases if c.passed)}/{len(cases)} cases passed — results in {RESULTS_JSON}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
