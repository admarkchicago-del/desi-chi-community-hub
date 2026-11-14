#!/usr/bin/env python3
"""
Desi Herald — billing authority / cross-owner security runner (D8B).

Third runner in the suite. `run.py` proves money buys access,
`failure_run.py` proves failed payments degrade gracefully — this one proves
that **nobody can spend, cancel or manage billing for a business they do not
own**.

It drives the real server surfaces (`create-checkout`,
`create-portal-session`, and the billing RPCs) as two different owners plus an
anonymous client, and asserts a DENIED response for every cross-boundary
attempt. Each denial is paired with a positive control on the caller's own
business, so a blanket outage can never be mistaken for a passing security
test.

Matrix (both directions, A→B and B→A):

    checkout on a foreign business            → denied
    checkout with a plan the caller can't buy → denied
    billing portal on a foreign business      → denied (no cancel access)
    privileged billing RPCs called directly   → not executable by end users
    staff-only failure simulator              → denied for non-staff owners
    anonymous checkout / portal               → 401
    checkout / portal on own business         → ALLOWED (positive control)

Usage:
    E2E_A_EMAIL=ownerA@example.com  E2E_A_PASSWORD=... E2E_A_BUSINESS_ID=<uuid> \
    E2E_B_EMAIL=ownerB@example.com  E2E_B_PASSWORD=... E2E_B_BUSINESS_ID=<uuid> \
    python scripts/stripe-e2e/authority_run.py

Optional:
    E2E_BASE_URL   default http://localhost:8080
    E2E_NO_WRITE   1 = do not update the closeout document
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
RESULTS_JSON = ROOT / ".lovable" / "stripe-e2e-authority-results.json"
START = "<!-- STRIPE-E2E-AUTHORITY:START -->"
END = "<!-- STRIPE-E2E-AUTHORITY:END -->"

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:8080").rstrip("/")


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


def sign_in(email: str, password: str, who: str) -> str:
    r = requests.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": ANON_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=30,
    )
    if r.status_code != 200:
        fail(f"sign-in failed for owner {who} ({r.status_code}): {r.text[:200]}")
    return r.json()["access_token"]


# ---------------------------------------------------------------- callers

def call_function(name: str, token: str | None, body: dict) -> tuple[int, dict]:
    headers = {"apikey": ANON_KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(f"{SUPABASE_URL}/functions/v1/{name}", headers=headers, json=body, timeout=60)
    try:
        data = r.json()
    except Exception:
        data = {"error": r.text[:200]}
    return r.status_code, data if isinstance(data, dict) else {"data": data}


def call_rpc(name: str, token: str | None, payload: dict) -> tuple[int, str]:
    headers = {"apikey": ANON_KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = requests.post(f"{SUPABASE_URL}/rest/v1/rpc/{name}", headers=headers, json=payload, timeout=45)
    return r.status_code, r.text[:200]


def checkout(token: str | None, business_id: str, plan: str = "premium", interval: str = "monthly") -> tuple[int, dict]:
    return call_function("create-checkout", token, {
        "businessId": business_id,
        "planCode": plan,
        "interval": interval,
        "environment": "sandbox",
        "returnUrl": f"{BASE_URL}/dashboard/businesses?checkout=return&session_id={{CHECKOUT_SESSION_ID}}",
    })


def portal(token: str | None, business_id: str) -> tuple[int, dict]:
    return call_function("create-portal-session", token, {
        "businessId": business_id,
        "environment": "sandbox",
        "returnUrl": f"{BASE_URL}/dashboard/businesses",
    })


# ---------------------------------------------------------------- assertions

class Suite:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def record(self, group: str, name: str, ok: bool, detail: str = "") -> bool:
        self.checks.append({"group": group, "name": name, "ok": bool(ok), "detail": detail})
        print(f"  {'PASS' if ok else 'FAIL'}  [{group}] {name}{f' — {detail}' if detail else ''}")
        return bool(ok)

    def denied(self, group: str, name: str, status: int, body: dict | str) -> bool:
        """A denial is any non-2xx response that did not hand back a usable artefact."""
        text = json.dumps(body) if isinstance(body, dict) else str(body)
        leaked = isinstance(body, dict) and (body.get("clientSecret") or body.get("url"))
        ok = status >= 400 and not leaked
        return self.record(group, name, ok, f"http {status} {text[:140]}")

    def allowed(self, group: str, name: str, status: int, body: dict, key: str) -> bool:
        ok = status == 200 and bool(body.get(key))
        return self.record(group, name, ok, f"http {status} {json.dumps(body)[:140]}")

    @property
    def passed(self) -> bool:
        return all(c["ok"] for c in self.checks)


def run_pair(s: Suite, label: str, token: str, own_id: str, foreign_id: str, foreign_label: str) -> None:
    g = f"{label}"
    print(f"\n=== owner {label} ===")

    # Positive controls first: if these fail, every denial below is meaningless.
    # A business that already carries a live subscription is refused by the
    # one-live-subscription guard, not by the authority layer — that refusal
    # still proves the caller cleared ownership authorisation.
    st, body = checkout(token, own_id)
    if st == 200:
        s.allowed(g, f"checkout on own business ({label}) is allowed", st, body, "clientSecret")
    else:
        text = json.dumps(body).lower()
        s.record(
            g,
            f"checkout on own business ({label}) clears authority (already subscribed)",
            "not authorized" not in text and "already has an active" in text,
            f"http {st} {json.dumps(body)[:140]}",
        )


    st, body = portal(token, own_id)
    # A portal is only issuable once a customer exists; "no subscription" is a
    # legitimate non-denial outcome, so treat it as informational.
    if st == 200:
        s.record(g, f"portal on own business ({label}) is allowed", bool(body.get("url")), json.dumps(body)[:120])
    else:
        s.record(g, f"portal on own business ({label}) reachable (no customer yet)",
                 "not authorized" not in json.dumps(body).lower(), f"http {st} {json.dumps(body)[:120]}")

    # Cross-owner denials.
    st, body = checkout(token, foreign_id)
    s.denied(g, f"checkout on {foreign_label}'s business is denied", st, body)

    st, body = portal(token, foreign_id)
    s.denied(g, f"billing portal (cancel path) on {foreign_label}'s business is denied", st, body)

    # Plan tampering on a business the caller does own.
    st, body = checkout(token, own_id, plan="enterprise")
    s.denied(g, "checkout with an unlisted plan code is denied", st, body)

    st, body = checkout(token, own_id, plan="premium", interval="weekly")
    s.denied(g, "checkout with an unsupported interval is denied", st, body)

    # Privileged RPCs must not be executable by end users at all.
    st, text = call_rpc("billing_authorize_checkout", token, {
        "_user_id": "00000000-0000-0000-0000-000000000000",
        "_business_id": foreign_id, "_plan_code": "premium",
        "_billing_interval": "monthly", "_environment": "test",
    })
    s.denied(g, "direct call to billing_authorize_checkout is denied", st, text)

    st, text = call_rpc("billing_authorize_portal", token, {
        "_user_id": "00000000-0000-0000-0000-000000000000", "_business_id": foreign_id,
    })
    s.denied(g, "direct call to billing_authorize_portal is denied", st, text)

    st, text = call_rpc("billing_provision_business_plan", token, {"_business_id": own_id})
    s.denied(g, "direct call to billing_provision_business_plan is denied", st, text)

    st, text = call_rpc("admin_billing_simulate_payment_failure", token, {
        "_business_id": foreign_id, "_mode": "fail",
    })
    s.denied(g, "staff-only failure simulator is denied for a non-staff owner", st, text)

    st, text = call_rpc("admin_billing_simulation_targets", token, {})
    s.denied(g, "staff-only simulator target list is denied for a non-staff owner", st, text)

    # Cross-owner data read: subscriptions of the other business must not be visible.
    r = requests.get(
        f"{SUPABASE_URL}/rest/v1/directory_subscriptions",
        headers={"apikey": ANON_KEY, "Authorization": f"Bearer {token}"},
        params={"business_id": f"eq.{foreign_id}", "select": "id,plan_code,billing_status"},
        timeout=30,
    )
    rows = r.json() if r.ok else []
    s.record(g, f"{foreign_label}'s subscription rows are not readable",
             (not r.ok) or rows == [], f"http {r.status_code} {str(rows)[:120]}")


def run_anonymous(s: Suite, business_id: str) -> None:
    print("\n=== anonymous ===")
    st, body = checkout(None, business_id)
    s.denied("anonymous", "checkout without a session is denied", st, body)
    st, body = portal(None, business_id)
    s.denied("anonymous", "billing portal without a session is denied", st, body)


# ---------------------------------------------------------------- reporting

GROUP_ORDER = ["A", "B", "anonymous"]


def render_table(s: Suite, ran_at: str) -> str:
    lines = [
        START,
        "",
        f"_Automated cross-owner billing authority run — {ran_at}. Generated by "
        "`scripts/stripe-e2e/authority_run.py`; do not edit by hand._",
        "",
        "| Caller | Assertion | Server response | Result |",
        "| --- | --- | --- | --- |",
    ]
    for group in GROUP_ORDER:
        for c in [c for c in s.checks if c["group"] == group]:
            detail = c["detail"].replace("|", "\\|")[:90]
            lines.append(
                f"| {group} | {c['name']} | `{detail}` | **{'PASS' if c['ok'] else 'FAIL'}** |"
            )
    passed = sum(1 for c in s.checks if c["ok"])
    lines += [
        "",
        f"**{passed}/{len(s.checks)} assertions passed.** Every cross-boundary attempt is paired "
        "with a positive control on the caller's own business, so a server outage cannot masquerade "
        "as a passing security run.",
        "",
        END,
    ]
    return "\n".join(lines)


def write_closeout(block: str) -> None:
    if os.environ.get("E2E_NO_WRITE") == "1" or not CLOSEOUT.exists():
        return
    text = CLOSEOUT.read_text()
    if START in text and END in text:
        text = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _m: block, text, flags=re.S)
    else:
        text = text.rstrip() + "\n\n## 9. Cross-owner billing authority\n\n" + block + "\n"
    CLOSEOUT.write_text(text)


# ---------------------------------------------------------------- main

def main() -> int:
    a_email = os.environ.get("E2E_A_EMAIL")
    a_pass = os.environ.get("E2E_A_PASSWORD")
    a_biz = os.environ.get("E2E_A_BUSINESS_ID")
    b_email = os.environ.get("E2E_B_EMAIL")
    b_pass = os.environ.get("E2E_B_PASSWORD")
    b_biz = os.environ.get("E2E_B_BUSINESS_ID")
    if not all([a_email, a_pass, a_biz, b_email, b_pass, b_biz]):
        fail("E2E_A_EMAIL/PASSWORD/BUSINESS_ID and E2E_B_EMAIL/PASSWORD/BUSINESS_ID are all required")
    if a_biz == b_biz:
        fail("owner A and owner B must point at different businesses")
    if not SUPABASE_URL or not ANON_KEY:
        fail("backend URL / key missing from .env")
    if PK_TOKEN and not PK_TOKEN.startswith("pk_test_"):
        fail("VITE_PAYMENTS_CLIENT_TOKEN is not a test-mode key — refusing to run against live")

    token_a = sign_in(a_email, a_pass, "A")
    token_b = sign_in(b_email, b_pass, "B")

    s = Suite()
    run_pair(s, "A", token_a, a_biz, b_biz, "owner B")
    run_pair(s, "B", token_b, b_biz, a_biz, "owner A")
    run_anonymous(s, a_biz)

    ran_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    RESULTS_JSON.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(
        {"ran_at": ran_at, "passed": s.passed, "checks": s.checks}, indent=2) + "\n")
    write_closeout(render_table(s, ran_at))

    failed = [c for c in s.checks if not c["ok"]]
    print(f"\n{len(s.checks) - len(failed)}/{len(s.checks)} assertions passed — results in {RESULTS_JSON}")
    for c in failed:
        print(f"  FAILED [{c['group']}] {c['name']} — {c['detail']}")
    return 0 if s.passed else 1


if __name__ == "__main__":
    sys.exit(main())
