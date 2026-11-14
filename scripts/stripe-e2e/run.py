#!/usr/bin/env python3
"""
Desi Herald — Stripe test-mode E2E runner (D8B).

Executes the four purchasable directory plans end to end against the REAL
server surfaces — `create-checkout`, provider-hosted embedded checkout, the
`payments-webhook` provisioning path and the D7 entitlement engine — then
writes a PASS/FAIL table into the D8 closeout document.

    Premium monthly · Premium annual · Featured monthly · Featured annual

Nothing here bypasses server authority: the runner only sends
business + plan + interval, pays with a Stripe test card on the provider's own
form, and then re-reads server state. A case only passes if the entitlement
engine reports the expected state.

Usage:
    E2E_EMAIL=owner@example.com \
    E2E_PASSWORD=... \
    E2E_BUSINESS_ID=<uuid> \
    python scripts/stripe-e2e/run.py

Optional:
    E2E_BASE_URL   default http://localhost:8080
    E2E_CARD       default 4242424242424242
    E2E_CASES      comma list, e.g. premium:monthly,featured:annual
    E2E_TIMEOUT    webhook provisioning poll seconds, default 90
    E2E_NO_WRITE   set to 1 to skip updating the closeout document
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
CLOSEOUT = ROOT / ".lovable" / "desiherald-directory-d8-billing-activation-closeout.md"
RESULTS_JSON = ROOT / ".lovable" / "stripe-e2e-results.json"
SCREENSHOTS = Path("/tmp/stripe-e2e")
START = "<!-- STRIPE-E2E:START -->"
END = "<!-- STRIPE-E2E:END -->"

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:8080").rstrip("/")
CARD = os.environ.get("E2E_CARD", "4242424242424242")
POLL_TIMEOUT = int(os.environ.get("E2E_TIMEOUT", "90"))

ALL_CASES = [
    ("premium", "monthly"),
    ("premium", "annual"),
    ("featured", "monthly"),
    ("featured", "annual"),
]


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


def selected_cases() -> list[tuple[str, str]]:
    raw = os.environ.get("E2E_CASES")
    if not raw:
        return ALL_CASES
    picked = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        plan, _, interval = part.partition(":")
        if (plan, interval) not in ALL_CASES:
            fail(f"unknown case '{part}'")
        picked.append((plan, interval))
    return picked


# ---------------------------------------------------------------- server side

def sign_in(email: str, password: str) -> str:
    r = requests.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": ANON_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=30,
    )
    if r.status_code != 200:
        fail(f"sign-in failed ({r.status_code}): {r.text[:200]}")
    return r.json()["access_token"]


def create_checkout(token: str, business_id: str, plan: str, interval: str) -> dict:
    r = requests.post(
        f"{SUPABASE_URL}/functions/v1/create-checkout",
        headers={
            "apikey": ANON_KEY,
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        json={
            "businessId": business_id,
            "planCode": plan,
            "interval": interval,
            "environment": "sandbox",
            "returnUrl": f"{BASE_URL}/dashboard/businesses?checkout=return&session_id={{CHECKOUT_SESSION_ID}}",
        },
        timeout=60,
    )
    try:
        body = r.json()
    except Exception:
        body = {"error": r.text[:300]}
    return {"status": r.status_code, **body}


def read_state(token: str, business_id: str) -> dict:
    """Server-side truth: the commercial resolver + the verified subscription row."""
    headers = {"apikey": ANON_KEY, "Authorization": f"Bearer {token}"}
    commercial = requests.post(
        f"{SUPABASE_URL}/rest/v1/rpc/owner_business_commercial",
        headers={**headers, "Content-Type": "application/json"},
        json={"_business_id": business_id},
        timeout=30,
    )
    subs = requests.get(
        f"{SUPABASE_URL}/rest/v1/directory_subscriptions",
        headers=headers,
        params={
            "business_id": f"eq.{business_id}",
            "environment": "eq.test",
            "select": "plan_code,billing_interval,billing_status,current_period_end,cancel_at_period_end,updated_at",
            "order": "updated_at.desc",
            "limit": "5",
        },
        timeout=30,
    )
    return {
        "commercial": commercial.json() if commercial.ok else {"error": commercial.text[:200]},
        "subscriptions": subs.json() if subs.ok else [],
    }


def provisioned(state: dict, plan: str, interval: str) -> bool:
    rows = state.get("subscriptions") or []
    row = next(
        (r for r in rows if r.get("plan_code") == plan and r.get("billing_interval") == interval),
        None,
    )
    if not row or row.get("billing_status") not in ("active", "trialing"):
        return False
    c = state.get("commercial")
    c = c[0] if isinstance(c, list) and c else c
    if not isinstance(c, dict) or "error" in c:
        return False
    if plan == "premium":
        # Premium is a plan upgrade resolved by the entitlement engine.
        return str(c.get("effective_plan") or "") not in ("", "free")
    # Featured is a placement add-on, not a plan change.
    return bool(c.get("featured"))



def poll_provisioning(token: str, business_id: str, plan: str, interval: str) -> tuple[bool, dict]:
    deadline = time.time() + POLL_TIMEOUT
    state: dict = {}
    while time.time() < deadline:
        state = read_state(token, business_id)
        if provisioned(state, plan, interval):
            return True, state
        time.sleep(3)
    return False, state


# ---------------------------------------------------------------- browser side

MOUNT_JS = """
async ([pk, clientSecret]) => {
  document.body.innerHTML = '<div id="checkout"></div>';
  if (!window.Stripe) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://js.stripe.com/basil/stripe.js';
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  const stripe = window.Stripe(pk);
  // Stripe removed initEmbeddedCheckout in the dahlia release; embedded_page
  // sessions mount through createEmbeddedCheckoutPage. Keep the legacy call as
  // a fallback for older pinned stripe.js builds.
  const checkout = typeof stripe.createEmbeddedCheckoutPage === 'function'
    ? await stripe.createEmbeddedCheckoutPage({ clientSecret })
    : await stripe.initEmbeddedCheckout({ clientSecret });
  checkout.mount('#checkout');
  return true;
}
"""



async def pay(page, client_secret: str, label: str) -> tuple[bool, str]:
    """Drives the provider-hosted embedded checkout with a test card."""
    await page.goto(BASE_URL, wait_until="domcontentloaded")
    await page.evaluate(MOUNT_JS, [PK_TOKEN, client_secret])

    frame = page.frame_locator("iframe[name^='__privateStripeFrame'], iframe[title*='Checkout' i]").first
    try:
        await frame.locator("#cardNumber, input[name='cardNumber']").first.wait_for(timeout=45000)
    except Exception:
        await page.screenshot(path=str(SCREENSHOTS / f"{label}-no-form.png"))
        return False, "checkout form did not render"

    await frame.locator("#cardNumber, input[name='cardNumber']").first.fill(CARD)
    await frame.locator("#cardExpiry, input[name='cardExpiry']").first.fill("12" + str(datetime.now().year + 3)[-2:])
    await frame.locator("#cardCvc, input[name='cardCvc']").first.fill("123")
    name = frame.locator("#billingName, input[name='billingName']").first
    if await name.count():
        await name.fill("Desi Herald QA")
    country = frame.locator("#billingCountry, select[name='billingCountry']").first
    if await country.count():
        try:
            await country.select_option("US")
        except Exception:
            pass
    # Stripe's dahlia embedded page collects a full billing address; leaving
    # line 1 / city empty silently blocks submission.
    for sel, value in (
        ("#billingAddressLine1, input[name='billingAddressLine1']", "500 W Madison St"),
        ("#billingLocality, input[name='billingLocality']", "Chicago"),
        ("#billingPostalCode, input[name='billingPostalCode']", "60601"),
    ):
        node = frame.locator(sel).first
        if await node.count():
            await node.fill(value)
    state_sel = frame.locator("#billingAdministrativeArea, select[name='billingAdministrativeArea']").first
    if await state_sel.count():
        try:
            await state_sel.select_option("IL")
        except Exception:
            pass

    submit = frame.locator(
        ".SubmitButton, button[type='submit'], button:has-text('Pay and subscribe'), button:has-text('Pay')"
    ).first
    await submit.scroll_into_view_if_needed()
    await page.wait_for_timeout(1500)
    # The dahlia/Link form re-validates on blur; a single synthetic click can
    # land before the button is armed, so click, verify the form left its idle
    # state, and retry a couple of times.
    for attempt in range(3):
        try:
            await submit.click(timeout=10000)
        except Exception:
            try:
                await submit.click(force=True, timeout=5000)
            except Exception:
                pass
        await page.wait_for_timeout(5000)
        if any("checkout=return" in f.url for f in page.frames):
            break
        try:
            if not await submit.is_visible():
                break
        except Exception:
            break
        await page.screenshot(path=str(SCREENSHOTS / f"{label}-attempt{attempt}.png"))
    await page.screenshot(path=str(SCREENSHOTS / f"{label}-submitted.png"))


    # Return-URL navigation is the provider's completion signal. The embedded
    # page navigates the checkout iframe (not the top window), so scan every
    # frame rather than only page.url.
    def returned() -> bool:
        return any("checkout=return" in f.url or "checkout%3Dreturn" in f.url for f in page.frames)

    deadline = time.time() + 120
    while time.time() < deadline:
        if returned():
            return True, "payment completed"
        await page.wait_for_timeout(2000)

    await page.screenshot(path=str(SCREENSHOTS / f"{label}-no-return.png"))
    try:
        body = await frame.locator("body").first.inner_text()
    except Exception:
        body = ""
    note = " | ".join(
        l.strip() for l in body.splitlines()
        if l.strip() and any(k in l.lower() for k in ("error", "declin", "invalid", "required", "try again"))
    )
    return False, f"payment did not complete on the provider form (url={page.url}){' :: ' + note if note else ''}"



# ---------------------------------------------------------------- reporting

def render_table(results: list[dict], ran_at: str) -> str:
    lines = [
        START,
        "",
        f"_Automated Stripe test-mode E2E run — {ran_at}. Generated by "
        "`scripts/stripe-e2e/run.py`; do not edit by hand._",
        "",
        "| Case | Checkout created | Payment | Webhook provisioning | Result |",
        "| --- | --- | --- | --- | --- |",
    ]
    for r in results:
        lines.append(
            f"| {r['plan'].capitalize()} {r['interval']} | {r['checkout']} | {r['payment']} | "
            f"{r['provisioning']} | **{r['result']}** |"
        )
    passed = sum(1 for r in results if r["result"] == "PASS")
    lines += [
        "",
        f"**{passed}/{len(results)} passed.** Failures include the reason inline in "
        "`.lovable/stripe-e2e-results.json`; screenshots are written to `/tmp/stripe-e2e/`.",
        "",
        END,
    ]
    return "\n".join(lines)


def write_closeout(block: str) -> None:
    if os.environ.get("E2E_NO_WRITE") == "1" or not CLOSEOUT.exists():
        return
    text = CLOSEOUT.read_text()
    if START in text and END in text:
        text = re.sub(
            re.escape(START) + r".*?" + re.escape(END), lambda _m: block, text, flags=re.S
        )
    else:
        text = text.rstrip() + "\n\n## 7. Automated test-mode E2E run\n\n" + block + "\n"
    CLOSEOUT.write_text(text)


# ---------------------------------------------------------------- main

async def main() -> int:
    email = os.environ.get("E2E_EMAIL")
    password = os.environ.get("E2E_PASSWORD")
    business_id = os.environ.get("E2E_BUSINESS_ID")
    if not (email and password and business_id):
        fail("E2E_EMAIL, E2E_PASSWORD and E2E_BUSINESS_ID are required")
    if not SUPABASE_URL or not ANON_KEY:
        fail("backend URL / key missing from .env")
    if not PK_TOKEN.startswith("pk_test_"):
        fail("VITE_PAYMENTS_CLIENT_TOKEN is not a test-mode key — refusing to run against live")

    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    token = sign_in(email, password)
    cases = selected_cases()
    results: list[dict] = []

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})

        for plan, interval in cases:
            label = f"{plan}-{interval}"
            row = {
                "plan": plan,
                "interval": interval,
                "checkout": "—",
                "payment": "—",
                "provisioning": "—",
                "result": "FAIL",
                "reason": "",
            }
            print(f"\n=== {label} ===")

            session = create_checkout(token, business_id, plan, interval)
            if session.get("status") != 200 or not session.get("clientSecret"):
                row["checkout"] = "FAIL"
                row["reason"] = f"create-checkout {session.get('status')}: {session.get('error')}"
                print("  checkout FAIL:", row["reason"])
                results.append(row)
                continue
            row["checkout"] = "PASS" + (" (reused)" if session.get("reused") else "")
            print("  checkout PASS")

            page = await context.new_page()
            try:
                ok, detail = await pay(page, session["clientSecret"], label)
            finally:
                await page.close()
            row["payment"] = "PASS" if ok else "FAIL"
            if not ok:
                row["reason"] = detail
                print("  payment FAIL:", detail)
                results.append(row)
                continue
            print("  payment PASS")

            ok, state = poll_provisioning(token, business_id, plan, interval)
            row["provisioning"] = "PASS" if ok else "FAIL"
            row["state"] = state
            if ok:
                row["result"] = "PASS"
                print("  provisioning PASS")
            else:
                row["reason"] = f"entitlements did not reflect {plan} within {POLL_TIMEOUT}s"
                print("  provisioning FAIL")
            results.append(row)

        await browser.close()

    ran_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    RESULTS_JSON.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps({"ran_at": ran_at, "results": results}, indent=2, default=str))
    write_closeout(render_table(results, ran_at))

    passed = sum(1 for r in results if r["result"] == "PASS")
    print(f"\n{passed}/{len(results)} passed — results written to {RESULTS_JSON}")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
