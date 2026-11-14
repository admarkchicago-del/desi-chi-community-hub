# DesiHerald Reels — R9 Supply Activation & Pilot Readiness (closeout)

## 1. Verdict

**NO-GO.**

Reels is technically complete and operationally safe. It is not a product yet, because
there is essentially no supply. R1–R8 built a media platform; R9 measured what is
actually inside it, and the answer is one Reel from one creator.

This is not a defect list. Nothing needs to be rebuilt. What is missing is content,
creators and a market — and none of that can be shipped by writing code.

## 2. The real baseline (server-computed, production, post-cleanup)

| Signal | Value |
|---|---|
| Approved (public) Reels | 1 |
| Approved Reels passing the internal quality gate | 0 |
| Approved in the last 7 days | 1 |
| Creators who published in the last 30 days | 1 |
| Repeat creators (2+ approved) | 0 |
| External (non-staff) creators | 0 |
| Top-creator share of all approved Reels | 100% |
| Categories with 2+ approved Reels | 0 |
| Selected pilot market | none |
| Open reports | 0 |
| Pending review queue | 0 |
| Paid placements sold | 0 |

Read plainly: the feed is one video, published by the platform itself, in no
particular market, in no particular category. Every downstream number — watch
telemetry, engagement, cross-module strips, commercial inventory — is measuring
an empty room.

## 3. What R9 added

R9 added no new consumer social features. It added the machinery required to
run an activation program and to decide, honestly, when a pilot may start.

**Data model**
- `reel_creator_prospects` — the creator pipeline (stage, market, category, owner, next action).
- `reel_creator_outreach` — every contact attempt, channel and outcome, append-only in practice.
- `reel_creator_invitations` — single-use, expiring invitation tokens tied to a prospect.
- `reels_pilot_settings` — one row holding pilot market, window, targets and named owners.
- `reels.rights_attested_at` — when the creator confirmed they have publishing rights.

**Server authority**
- `reels_pilot_readiness()` — the single readiness authority. Computes supply, quality,
  creator diversity, concentration, market density, category coverage, cross-module
  coverage, operations and commercial load, compares each against the configured
  target, and returns per-criterion status plus one verdict. The browser renders it
  and never recomputes it.
- `admin_reels_supply_gaps()` — upcoming events, active deals, verified businesses and
  recent stories that have no Reel: the concrete "what to film next" list.
- `admin_reels_prospects` / `_upsert_prospect` / `_delete_prospect` / `_prospect_outreach` /
  `_log_outreach` / `_invitations` / `_create_invitation` / `_revoke_invitation` /
  `_pilot_settings` / `_set_pilot_settings` — all gated on `reels_can_review`.
- `reels_accept_invitation(token)` — requires a signed-in account, consumes the token
  once, links the account to the prospect. It grants no staff rights, no ownership of
  any business, deal, event or story, and no review bypass.
- `reels_sync_prospect_publishing()` — on approval, advances a prospect to
  `published` / `repeat_publisher` automatically, so the funnel reflects reality
  instead of what an operator remembered to click.

**Creator obligation**
- `reels_submit` now requires `_rights_attested`. Submission without an explicit
  confirmation is refused by the database, and the timestamp is stored. The client
  cannot default it to true.

**Surfaces**
- `/admin/reels?view=activation` — the activation center: verdict, gate criteria,
  funnel, prospects, outreach logging, invitations, supply gaps, coverage, operations.
- `/reels/guidelines` — the two-minute creator brief (format, quality, review, rights).
- `/reels/invite/:token` — invitation acceptance, sign-in required.
- Reel editor — a mandatory rights checkbox, linked to the guidelines, gating submit.

## 4. Why the verdict is NO-GO and not "conditional"

A conditional go would mean the gaps are narrow and closable during the pilot. They
are not:

- **No external creators.** 100% of supply is first-party. A pilot of a creator
  platform with zero creators tests nothing about the creator platform.
- **No market.** Density is what makes a short-video feed feel alive. Spreading a
  handful of Reels across cities guarantees every city looks empty.
- **Nothing passes the quality gate.** The one public Reel fails the internal
  completeness checks, so even the single data point is not representative.
- **No category depth.** A feed needs at least a few recognisable lanes (food,
  events, community, business) before "the feed" is a meaningful concept.

Opening a pilot now would burn the exact audience most likely to become creators.

## 5. What has to be true before re-running the gate

Configure targets in the activation center, then hit them:

1. One named pilot market (recommended: Chicago metro, IL).
2. 30 approved Reels, 15 of them in the pilot market.
3. 8 creators publishing in a 30-day window, 5 of them external, 4 repeat.
4. Top-creator share under 40%.
5. 3+ categories with real depth.
6. 8 approved Reels per week, sustained, not a batch upload.
7. Review turnaround inside 24h with a named moderation owner.
8. Named commercial and escalation owners recorded in pilot settings.

`reels_pilot_readiness()` flips the verdict on its own once these hold. No one has to
argue about it.

## 6. Deliberately not built

- No comments, no follows, no public vanity counts. Adding social surface to an empty
  feed manufactures the appearance of a community that does not exist.
- No paid placement push. Selling inventory in a one-Reel feed is selling nothing.
- No seeded or synthetic Reels to make the numbers look better. The readiness engine
  would have counted them, and the pilot would have been decided on a lie.

## 7. Runbook

See `.lovable/desiherald-reels-pilot-activation-runbook.md`.
