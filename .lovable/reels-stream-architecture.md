# Reels video delivery — proposed, not integrated

Status: planning only, 2026-11-07. No paid activation, provider credentials, migrations, deployment, real-media changes or backfill in this release. Existing private legacy videos remain playable. Metadata, authorization and editorial moderation remain in Lovable Cloud. No server quota enforcement is claimed today: audited UI cap is 100 MiB; reported bucket overrides are null and require a future authorized read-back.

## Choice and official sources

Prefer Cloudflare Stream for encoding, adaptive HLS/DASH and delivery. R2 is optional later original archival, not mandatory duplicate storage. Official sources checked today by read-only research:
- https://developers.cloudflare.com/stream/
- https://developers.cloudflare.com/stream/pricing/
- https://developers.cloudflare.com/stream/uploading-videos/direct-creator-uploads/
- https://developers.cloudflare.com/stream/uploading-videos/resumable-uploads/
- https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/
- https://developers.cloudflare.com/stream/manage-video-library/using-webhooks/

Storage: $5 per 1,000 stored minutes/month in capacity increments; delivery $1 per 1,000 delivered minutes. Encoding/ingress included. Generated qualities do not multiply stored minutes. Pending upload authorization reserves maxDurationSeconds until completion/expiry/error. Delivery counts HTTP requests for segments/MP4 parts: fetched buffering/prefetch and replays requesting data count, but browser-cache-only replays/loops do not. Uploaded HLS/DASH delivery rounds to four-second segment length, not exact watched seconds; live segment length depends on source GOP/keyframe interval. Reconfirm rates/terms before activation.

## Proposed additive schema (no migration applied)

- `reel_video_assets_v1`: UUID, owner UUID, reel UUID, provider enum (`legacy`,`stream`), unique provider_uid, legacy_path (preserved), source_version, processing_version, processing_state (`reserved`,`uploading`,`processing`,`ready`,`error`,`expired`,`tombstoned`), editorial attachment separate from processing, mime, bytes, duration_ms, codec, dimensions, ready_at, error_code (allowlist), created/updated timestamps. No signed URLs stored.
- `reel_video_reservations_v1`: UUID, owner/reel UUID, idempotency key unique per owner, reserved bytes/minutes, expiry, provider UID, status, accounted actual bytes/duration, finalized_at. Atomic settlement once.
- `reel_video_budgets_v1`: scoped user/global capacity, upload-rate/concurrency limits, used/reserved bytes and duration, delivery budget alert threshold. Locked counters and reconciliation watermark. Service-owned; clients cannot set quotas or counters.
- `reel_video_webhooks_v1`: unique provider event/digest, provider_uid/version, timestamp, verified_received_at, transition/result and retry count. Bounded retention; no full unredacted payload or credentials.
- `reel_video_rollout_v1`: global and module/phase flags default OFF; trusted service/admin mutation only with audited approval. Separate upload, playback, backfill flags.
- Private owner metadata projections, strict GRANT+RLS and auth.uid() scoping; no metadata ownership derived from user-editable claims. Service-only reservations/webhooks/budgets. Canonical reel public predicate remains authority; ready processing never publishes.

Migration order: settings/budgets -> assets/reservations -> least-privilege policies -> transactional reserve/settle RPCs -> webhook state transitions -> eligibility-checked playback/poster adapter. Rollback flags OFF without deleting schema or legacy paths.

## Provider adapter and authorization

Server adapter: reserveUpload(owner,draft,idempotency), inspect(uid), verifyWebhook(rawBody,headers), authorizePlayback(reel,version), poster(reel,version), cleanup(uid,version). Client adapter exposes only one-time resumable upload and approved playback result, not account credentials. Use native HLS where supported; lazy-load a proven HLS player for other browsers in a later implementation.

Authenticated server checks owned draft attachment rights and current version, locks user/global budgets in fixed order, rejects exceeded bytes/duration/rate/concurrency, and reserves quota before asking Stream for a one-time TUS creator authorization. Set requireSignedURLs before upload/processing; limited expiry and maxDurationSeconds. Reserve known byte upper bound plus duration maximum; handle provider success/DB failure via idempotency journal and reconciler. The browser receives only expiring upload credential; never persist/log it. Secret API token, webhook secret and signing key stay server-side, supplied only through secure project settings.

Validate byte cap server-side at reservation and after authoritative inspection; server-observed upload length and processed duration/dimensions need concrete provider contract evidence. Do not assume Stream inspection exposes authoritative original codec/container/MIME: arbitrary creator `meta` is untrusted. Where authoritative fields are absent, a trusted bounded probe of the original via controlled private staging/ingestion is required, or validation remains an explicit release blocker. No public arbitrary-URL probe. Transcoded rendition properties cannot prove original container/codec. Stream's transcoding constraints are not an application quota. Over-limit or unverifiable sources stay private/error and cannot attach/play. Atomic settlement releases unused reserved duration and records actual use once. Expiration worker inspects provider truth before release/delete, version-checks all transitions, and defaults cleanup to dry-run.

## Processing, moderation and access

Upload -> private processing -> verified ready -> editor review -> approved attachment -> public-eligible signed playback/poster. Processing and editorial state remain independent. Pending/rejected replacements preserve previous approved ready asset. Posters generated by pipeline are recommendations and need approved representative selection; logos/text-sensitive art retain contain policy. Never download originals in every Explore tile; backfill posters only via controlled queue.

Webhook endpoint parses `Webhook-Signature: time=<unix>,sig1=<hex>` strictly. Verify hex HMAC-SHA256 using the webhook secret over `UTF8(time + ".") || exact raw request bytes`, including original newlines; never JSON parse/re-serialize before verification. Constant-time equal-length decoded digest comparison. Proposed application freshness: reject older than 300s or over 30s future (not provider-mandated values); retain digest replay protection and test clock skew. Unique UID/event digest makes duplicates harmless. Cloudflare permits only one webhook subscription per account: inspect and preserve the existing destination/dispatcher; extend authenticated routing by known UID ownership instead of overwriting another app's subscription. Require dispatcher-owner approval before any subscription change. Do not trust arrival order: inspect provider truth, enforce generation/version and monotonic terminal-state transitions; old ready event cannot revive removed/replaced/error assets. Unknown UID is quarantined, not assigned to an owner. Retry transient provider errors with bounded exponential backoff/jitter; dead-letter after limit. Reconciler recovers missed notifications and crash windows.

Playback AND posters re-read canonical editorial eligibility, attachment, not-removed, processing readiness and current version before issuance. Private processing never gets public tokens. Short token expiry and no-store responses; revoke newly issued access immediately on unpublish, acknowledge already-issued token lifetime. Crawler posters require an explicitly approved public-eligibility path, never a leaked private processing URL.

At scale, generate short-lived signed playback JWTs server-side using a provisioned Stream signing key (`kid`, video UID `sub`, `exp`/`nbf` per documented contract), not per-view `/token` API calls. Proposed expiry 5 minutes with eligible renewal, signing key server-only/rotation runbook. `/token` is only a low-volume synthetic/testing option (official guidance: less than 1,000 tokens/day). This remains Lovable Cloud server code, not deployment of the app to Workers. Future account API operations use the enabled workspace Cloudflare connector through its server gateway, least privilege and explicit resource-change approval; no linking or account inspection performed here.

Proposed budget policy for approval: alert at 70%, stop new upload reservations/backfill at 80%, stop new playback issuance at 90% of approved monthly delivery budget, using reconciled provider usage plus conservative outstanding-issuance headroom. Proposed poll interval 60s, reject issuance if last successful usage snapshot is over 120s old or observed provider reporting delay over 300s; set clock/lag bounds from pilot evidence, otherwise fail closed. Bound issuance concurrency/cohort and reserve a conservative estimate per token lifetime. These are issuance stops, not an exact hard provider cost cap: already-issued tokens, segment fetching/prefetch, replay, reporting lag and concurrent outstanding usage can still incur charges. Do not claim precise worst-case cost until those bounds are measured; retain budget margin and operator stop runbook. Storage reservation quotas are atomic local limits, distinct from post-paid delivery billing.

Backfill accepts only internal legacy storage paths from canonical owned records, never arbitrary user-supplied URL. Any provider URL ingestion needs exact HTTPS hostname allowlist, IP/DNS/private-network denial, redirect prohibition, bounded size/time and version ownership checks to prevent SSRF. Preserve originals; verify ready copy, checksum/identity where possible, duration and playback before switching. No blind bulk URL import.

## Quality measurement (future, not new events today)

Existing enum retained. Future additive quality contract: startup latency, buffer count/duration, playback failures (allowlisted code), chosen rendition and transfer estimates only when truly observable. Separate browser environment label from trusted ingestion provenance; opt-outs and canonical eligibility before collection. No URL/path/token, title/query, raw UA, face recognition or sensitive inference. Bounded sampling/batches, dedupe, retention and admin-only reports; analytics never gates playback/ranking. Measure slow-network startup, buffering and delivery minutes before declaring improvements. Current release has no fabricated quality backend events.

## Independently gated rollout and rollback

1. Isolated adapter/reservation/webhook/player fixtures and load tests; flags OFF.
2. Authorized small synthetic pilot, approved budget/issuance-stop margins and account confirmed; no real-media backfill or claim of exact provider billing ceiling.
3. Authorized new uploads for small cohort with byte/duration/quota enforcement and support runbook.
4. Measured gradual legacy backfill, low concurrency, dry-run inventory and per-copy verification; editorial approval unchanged.
5. Optional retention cleanup only after explicit approval and verified copies, recoverability window and retention decision. R2 only if original retention business case requires it.

Rollback: stop issuance/new reservations and queue work, disable Stream playback selection to safe legacy fallback; keep approved originals and metadata, reconcile in-flight reservations. No auto-deletion or republishing. Stream-only assets show honest temporary unavailability if provider fails; do not invent legacy fallback. Already-issued credentials/tokens expire within configured window. Kill-switch operations need trusted server authorization, not browser privileges.

## Acceptance matrix

Owned draft accepted; anonymous/cross-owner denied; duplicate concurrent reservation one debit; user/global race quotas; expiry/failure settlement once; spoofed/old/duplicate/out-of-order webhooks; source/codec/duration mismatch; stale version; ready but unapproved private; archived playback/poster denied; replacement pending/rejected preserves predecessor; signing failure fallback; pilot upload-resume-process-review-approve-card/detail/poster-share; iOS/Android/desktop HLS adaptation and hide/pause behavior; background/prefetch delivery cost; provider outage/reconciliation; flags OFF; no secrets in logs/browser/storage. Mock tests first; live end-to-end only with explicit synthetic pilot authorization.

## Illustrative monthly costs and unknowns

| Stored minutes | Delivered minutes | Storage capacity charge | Delivery | Total |
| ---: | ---: | ---: | ---: | ---: |
| 500 | 10,000 | $5 | $10 | $15 |
| 2,500 | 100,000 | $15 | $100 | $115 |
| 10,000 | 1,000,000 | $50 | $1,000 | $1,050 |

Illustrations only, exclude taxes/other services. Delivered minutes mean fetched segment-rounded usage, not watch-time totals or cache-only replays. Upload reservations need capacity headroom beyond actual stored minutes. Workspace account API connector is available/enabled per review; this does not establish linked project credentials, Stream account access, billing or readiness. Unknown: account/plan readiness, credential scope/expiry, existing account webhook dispatcher, signing-key ownership, billing currency/tax, available capacity, current stored minutes, usage reporting lag, actual fetched replay/prefetch/cache behavior, desired retention/quota/cohort and approved monthly budget.

Setup later: authorized Stream account/billing, least-privilege scoped server token, webhook endpoint/signing secret and playback signing configuration, approved budget/quota/retention, rollout owner and pilot records, domains/player compatibility review. Do not provide credentials in chat or activate now.