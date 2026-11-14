# DesiHerald Reels — Pilot Activation Runbook

One page. Follow it in order. The gate at `/admin/reels?view=activation` decides when
the pilot opens — not opinion, not a deadline.

## 0. Set the frame (once, day 1)

In the activation center → pilot settings:
- Pilot market: **one** city + state (recommended Chicago, IL).
- Pilot window: 6 weeks.
- Owners: moderation, commercial, escalation. Named people, not "the team".
- Targets: 30 approved / 15 in market / 8 creators / 5 external / 4 repeat /
  8 per week / max 40% top-creator share / max 24h review.

## 1. Build the prospect list (week 1, target 40 names)

Work the **Supply gaps** tab first — these are people who already have a reason to film:
- verified businesses with no Reel
- active deals with no Reel
- upcoming events with no Reel
- stories published in the last 30 days with no Reel

Add each as a prospect with market, category and a next action. Prioritise
restaurants and event organizers: they have footage already.

## 2. Outreach (week 1–3)

Per prospect: contact → log it (channel, outcome, next action) → invite.

The pitch, in one breath: *"Post a 30-second vertical video of your place or your
event. We review it, publish it to DesiHerald Reels, and link it to your listing.
It's free."*

Rules:
- Send the invitation link only after a human has said yes. Cold links get ignored
  and burn the token.
- Log every attempt. An unlogged conversation did not happen.
- Two follow-ups maximum, then mark declined and move on.

## 3. Onboarding

Invitation link → sign in → creator workspace. Point them at `/reels/guidelines`
before they film, not after. Ask for their first Reel within 72 hours of accepting —
the drop-off after that is brutal.

## 4. Moderation SLA (throughout)

- Review every submission within 24 hours. Same day is better.
- Reject with a reason a person can act on. "Low quality" is not a reason;
  "the audio is inaudible past 0:10, please re-record" is.
- Open reports: acknowledge within 24 hours, resolve within 48.

## 5. Weekly review (every Monday, 20 minutes)

Open the activation center and read four numbers:
1. Approved last 7 days vs target 8.
2. External creators vs target 5.
3. Top-creator share vs max 40%.
4. Pilot-market count vs target 15.

If approvals are short, the problem is outreach volume. If creators are short, the
problem is the pitch. If top-creator share is high, one person is carrying the feed —
recruit sideways, do not ask them for more.

## 6. Opening the pilot

When `reels_pilot_readiness()` returns **PILOT GO**:
1. Record the pilot start in settings.
2. Announce Reels on the homepage and in the newsletter — to the pilot market only.
3. Keep paid placements off for the first two weeks. Prove the feed holds attention
   before selling attention.

## 7. Stop conditions

Pause the pilot and fix before continuing if any of these hit:
- Review turnaround slips past 48 hours.
- An open report sits unactioned for more than 48 hours.
- Weekly approvals fall below 4 for two consecutive weeks.
- One creator exceeds 60% of the feed.

## 8. Never

- Never seed fake or scraped Reels to hit a target. The gate counts them and the
  verdict becomes worthless.
- Never publish a Reel a creator did not attest rights for. The database refuses it;
  do not look for a way around it.
- Never sell a placement that is not labelled in the player.
