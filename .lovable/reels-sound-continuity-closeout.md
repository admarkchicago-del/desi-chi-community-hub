# Reels native sound continuity — 2026-11-09

Starting HEAD: `86f5e873595952b5bfc2e6ba70d917d9ee86e4e6`. Preserved unrelated Discovery work, disabled live collection and permanently retired canaries. No backend/schema/function/provider changes, connected mutations, paid activation or publication.

## Correction
- Feed owns one unkeyed ReelCard in a stable absolute scroll-layer parent. Its native video is always mounted, including signing gaps, transient <60% visibility, filter loading and YouTube transitions. No portal target changes. Scroll shells preserve existing cursor pagination and identifier-only ninth-reel restoration. Only the active native source is loaded; no near-player downloads.
- Sound gestures synchronously apply mute/defaultMute/volume and call play on the current element when intended. A manual pause is respected; it resets only for a different source. Persisted audio preference is intent, never authorization. Audible rejection falls back muted and shows an accurate Unmute/Tap for sound state. Only an actual DOM AbortError on already-playing media can retain the old spurious-abort shortcut; NotAllowedError cannot.
- Layout effects pause on deactivation/source changes before paint; hidden visibility pauses synchronously. Pending play checks reject hidden, source-less, detached and user-paused ownership. Obsolete completion cannot stop a newer allowed start. Signed source results remain path-keyed and generation guarded.
- Keyed telemetry child flushes the old reel cycle under the old identity; native playing/time/ended callbacks require the selected source to match current media. Buffering/background accounting remains event-driven, with no new analytics contract.
- YouTube remains a separate active/foreground/muted iframe governed by provider policy; native element survives but has no source and is paused. Native sound authorization cannot be promised for YouTube; provider controls may require a separate gesture. Returning to native reuses the authorized native node.

## Evidence
- Full credential-stripped isolated suite: **44 files / 476 tests passed**, including **10 new continuity tests** and the prior 28 Reels regressions. The existing runner excludes direct-client tests even if Vite loads environment files. No connected account/data tests.
- New deterministic element-scoped authorization model refuses a different media node even after the gesture, while the same node plays several different sources without another prompt. Covers explicit mute propagation, manual-pause gesture, source signing race, same-node stale play rejection, source-less late completion, background/foreground/offscreen, failed audible fallback, native/YouTube/native continuity. Prior feed pagination/filter/ninth restoration tests passed.
- Intercepted localhost Chromium browser matrix **4/4**: 360×800, 390×844, 430×932, 1280×1800. Fixture verified by ffprobe as H264 **plus AAC sine audio**, not silent video. Nine distinct source URLs retain the exact same node and unmuted/playing state after one sound gesture, no repeated prompt. Explicit mute continues to tenth source. Pause/sound remains paused, ninth detail/Explore restoration index 8, Explore 24→28, max **1 loaded / 1 playing**, no horizontal overflow, page errors or Stripe requests. All external traffic intercepted; no autoplay-policy-disabling flags.
- Mobile screenshots inspected for readable heading/caption, aligned player and 44px sound/pause controls. Synthetic video image is not representative editorial content. Browser evidence is actual media state, **not physical audio output certification**.
- Focused lint: **0 errors / 2 retained generation-ref cleanup warnings**. Final harness compilation/typecheck signal **build OK**. Manual build/typecheck prohibited by environment policy; no separate production-bundle result claimed.
- Browser run retained **128 development console warnings**, not hidden or represented as errors. Test suite also retains Router future warnings and an existing isolated SDK multiple-client warning.
- First validation exposed an incorrect catch binding and test selector option; both corrected, full suite and harness compilation rerun successfully. Initial browser synthetic poster response was [] rather than null; fixture corrected without changing production poster behavior.

## Readiness / rollback
Safe to review this preview and physically test the user's iPhone Safari and Chrome: unmute once, swipe through native reels, pause/toggle audio, background/return, revisit ninth reel and compare YouTube transitions. Physical devices, hardware audio and iOS autoplay decisions remain unverified; desktop Chromium is not iPhone evidence. Browser fallback remains honest if the browser revokes permission.

No release/collection activation is authorized. Further work is physical-device confirmation, not Cloudflare/encoding, poster backfill, provider integration, telemetry expansion or canary work. Rollout requires explicit publication authorization and successful iPhone acceptance; rollback would revert only these Reels client changes, never measurement gates/audits. Latest platform revision can be read after documentation completion; intermediate SHA is not presented as the final commit.

## Exact changed files
- `src/pages/Reels.tsx`
- `src/components/reels/ReelCard.tsx`
- `src/lib/reels/playback.ts`
- `src/lib/reels/audioGesture.ts`
- `src/test/reelsSoundContinuity.test.tsx` (new)
- `scripts/reels/verify.py`
- `AGENTS.md`
- `roadmap.md`
- `.lovable/reels-sound-continuity-closeout.md` (new)

## Retained-layer visibility correction — 2026-11-09
Starting revision: `a5443cbdf602e1e9b67c2d67f1ebaac6481337f5`.

- `src/pages/Reels.tsx`: current canonical player selection excludes loading/error; retained parent stays mounted but uses hidden/display-none/pointer-events-none and aria-hidden with top reset while no eligible current reel exists. No stale scroll shells or end-of-feed message during loading/error. Existing layout-effect deactivation pauses before paint. Valid threshold gaps retain the canonical frame and node, paused; returning results restore positioning without keys, portals or player replacement.
- `src/test/reelsSoundContinuity.test.tsx`: three real-feed integration regressions exercise nonempty → empty/error/loading → nonempty, including stale third position, threshold gap, accessible empty/retry, hidden stale title/audio controls, immediate pause and same authorized native node playing the new source without another sound prompt. Dependencies are isolated mocks, not connected calls.
- `scripts/reels/verify.py`: intercepted empty/error/delayed-category fixtures now extend the prior audio-containing browser matrix. Four widths passed (360×800, 390×844, 430×932, 1280×1800); all three blocked states have player height **0**, scrollHeight equal to clientHeight, no stale shells, accessible status/retry, and exact same node returning with readyState **4**, unmuted and playing. Ninth restoration, pagination and prior sound checks still pass; max one loaded/playing, no page errors or Stripe requests. 390px empty/retry/loading screenshots inspected. 136 development console warnings retained, including expected isolated 503 responses.
- Credential-stripped full suite: **479 tests / 44 files passed**. Focused lint on the two changed TSX files: clean. Automatic preview compilation: **build OK**. No manual build/typecheck, connected writes, backend/provider changes, canary actions, delegation or publication.
- Initial integration assertion selected an aria-hidden attribute intentionally omitted while visible; corrected the test selector, then reran focused/full gates. No product defect remained in these checks.

Readiness: safe for preview acceptance of this narrow correction; physical iPhone Safari/Chrome and hardware audio remain unverified by this agent. User-provided independent 390×844 review is separate evidence, not physical-device certification. Next scope is device acceptance only, excluding providers, measurement, activation and backend changes. Release requires explicit publication approval plus native swipe/empty/error/loading/audio acceptance; rollback only this retained-layer client/harness correction if stale content, node replacement or audio continuity regresses. Existing release gates/audits remain unchanged.