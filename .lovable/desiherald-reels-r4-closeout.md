# DesiHerald Reels — R4 Editorial Moderation & Operations (closeout)

## What shipped

### Tiered authorization (server-enforced)
- `reels_can_view` — open the queue / review screen (staff, moderators, editors, sales admins).
- `reels_can_review` — approve, reject, archive, note, correct metadata, resolve reports.
- `reels_can_commercial` — featured / sponsored placement only.
- All admin RPCs are `authenticated`-only; `anon` has no execute grant on any of them.

### Operational backend
- `admin_reels_queue` — server-side status/category/city/state/creator filtering + full-text search,
  FIFO ordering for pending, waiting time, resubmission signal, open-report count, total for paging.
- `admin_reels_counts` — real queue counters (pending / rejected / approved / draft / archived / open reports).
- `admin_reels_detail` — reel + creator history + linked business/deal/event + duplicate signals.
- `admin_reels_timeline` — immutable audit trail from `admin_audit_log`.
- `reel_moderation_notes` + `admin_reels_notes` / `admin_reels_add_note` — append-only staff-only discussion.
- `reel_reports` lifecycle (`open` → `dismissed` / `actioned`) with dedupe, rate limit, count sync trigger,
  surfaced through `admin_reels_reports` / `admin_reels_resolve_report`.
- Optimistic concurrency: `admin_reels_approve|reject|archive` take `_expected_status` so two reviewers
  can't silently overwrite each other.
- Storage: added a staff-only read policy on the `reels` bucket so moderators can preview pending media.
  Public/anon reads remain limited to approved reels.

### Frontend
- `/admin/reels` — moderation workspace: live counters, queue tabs, search + filters, paging,
  duplicate/resubmission/report badges, and a separate Reports queue with resolution dialog.
- `/admin/reels/:id` — review screen: media playback, creator history, duplicate warnings, decision panel
  (approve / reject with creator-visible reason / archive), internal notes, audit timeline,
  editorial metadata corrections, and commercial-gated placement controls.
- `ReportReelButton` — viewer reporting on every reel surface, routed through `reels_report_submit`.
- Read-only staff see context but no action controls; unauthorized accounts get an explicit denial state.

## Notes
- No fabricated metrics, no client-side authorization, no persisted signed URLs.
- Rejection reasons are creator-visible; notes and resolution notes are staff-only.
