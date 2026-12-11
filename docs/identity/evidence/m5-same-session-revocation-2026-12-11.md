# Prompt 5 same-session revocation — 2026-12-11

## Result

PASS for one synthetic business in the isolated Lovable replacement draft. The recipient's active `content_editor` access ended in the same signed-in browser tab after the owner removed the recipient. Professional access was still enabled during the recipient recheck. The test therefore observed `no_grant` while the professional gate was open.

## Browser evidence

| Local time (UTC+05:00) | Observation |
| --- | --- |
| 00:28:55 | Recipient Check access returned `allowed=true`, `reason=allow`. |
| 00:29:30 | Recipient My Access reported `content_editor`, `effective=true`, and `status=active`. |
| 00:32:08 | Owner reported `Remove recipient: ok` in the test page log. |
| 00:32:39 | The owner roster showed one member (the owner) and zero pending invitations. |
| 00:37:43 | Recheck access in the original recipient tab returned `allowed=false`, `reason=no_grant`, and `P5 business roles: none`. The tab retained both earlier results. No reload or sign-in occurred during the recheck. |

Baseline and removal timestamps came from the browser logs. The assistant directly ran the final owner roster check and the recheck in the recipient tab.

## Draft closeout

Lovable verified the isolated backend before the closeout write, then restored `professional_workspaces=false` in that draft. Lovable read back zero enabled launch switches, unchanged business ownership, revoked recipient membership, and zero pending invitations. It also confirmed that the separate ownership claim remains pending. The draft stays open and unmerged.

## Temporary helper retirement

Lovable retired the draft-only invitation acceptance helper and its two shortcut buttons in draft commit `47c36fd`. Catalog read-back confirmed that the temporary function is absent and that the native invitation acceptance function remains available to authenticated callers. Lovable reported 50/50 focused permission and draft-isolation tests passing and a successful build. The draft roster, revoked membership, pending invitation count, and professional flag were rechecked after the change and matched the closeout above.

This result covers the two-account revocation scenario. Invitation replay, delegation, governed transfer, broader Prompt 5 acceptance, and production readiness were outside this run.
