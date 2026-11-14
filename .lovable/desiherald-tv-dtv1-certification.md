# DesiHeraldTV — DTV1 Certification Gate

**Verdict: PASS** (33/33 canary assertions, 0 residue)

## Gates proven

| Gate | Result | Evidence |
|---|---|---|
| Server-enforced lifecycle | PASS | draft → pending → rejected → pending → published → archived only via `video_save_draft`, `video_submit`, `admin_video_approve`, `admin_video_reject`, `video_archive`. Completeness checks (title ≥ 8, description ≥ 20, parsed source, canonical category) block premature submission. |
| Direct-write protection | PASS | `videos_guard_privileged` reverts `status`, `published_at`, `is_featured`, `is_sponsored`, `view_count`, `reviewed_*`, `archived_at`, `editor_id`, `slug` on owner writes; owner writes rejected outside `draft`/`rejected`. |
| RLS | PASS | Public policy = `status='published' AND archived_at IS NULL AND published_at <= now()`. Owner policies scoped to `submitter_id = auth.uid()` or managed business. Staff via `video_is_staff()`. Anon insert denied. |
| Editorial authorization | PASS | Non-staff calls to approve / reject / feature all raise `Staff access required`. Empty rejection reason blocked. |
| Audit logging | PASS | 7 lifecycle actions written to `admin_audit_log` (module `videos`) with actor, from/to status, reason and metadata. |
| Category & slug contracts | PASS | Table CHECK pins the six canonical categories; enum cast rejects `shorts`. Unique partial indexes on `slug` and `(provider, external_video_id)`; duplicate source submission rejected. |
| Archive propagation | PASS | Archive clears featuring and removes the row from `videos_public_v` and `video_public_detail` for both slug and UUID refs. |
| Reels regression | PASS | `reels` table untouched (row count unchanged); `is_short` removed from videos; no shared code path. |
| Fixture purge | PASS | No `MOCK_VIDEOS` / `videosMockData` references remain; hub, watch page, homepage row, global search and autocomplete are database-only. |
| Build & tests | PASS | Typecheck clean; 33 vitest tests pass. |

## Defects found and fixed during certification

1. **Privileged-write flag leaked across the transaction.** `set_config('app.videos_privileged','on',true)` stayed on for the remainder of the request, so any later write in the same transaction bypassed the guard. The guard now consumes the flag on first use (single-use grant). Caught by assertion A11.
2. **Anonymous guard bypass.** The guard returned early when `auth.uid()` was NULL. Signed-out writes now raise.
3. **`video_audit` callable by any authenticated user** — audit rows could be forged. `EXECUTE` revoked from `anon`/`authenticated` (still callable internally by the definer RPCs).
4. **Unnecessary write grants** — `INSERT/UPDATE/DELETE` revoked from `anon` on `public.videos` and from both roles on `videos_public_v`.
5. **Three duplicate `updated_at` triggers** on `videos` reduced to one.

## Residue

`videos`: 0 rows. `admin_audit_log` (module `videos`): 0 rows. `reels`: unchanged. No canary artefacts remain.

## Known non-blocking notes

- Project-wide linter warnings (extensions in `public`, other modules' definer functions) predate DTV1 and are out of scope for this gate.
- `duration_seconds` and `view_count` are not yet populated (no provider sync / view telemetry) — DTV2 scope.
