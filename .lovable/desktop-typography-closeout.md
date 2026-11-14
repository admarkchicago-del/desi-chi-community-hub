# Public desktop typography — closeout (written retroactively in M2 P0)

Evidence below is taken from the typography pass (official Lovable edit commit `f6564d7c3fad6e1a1b734370339601df2782c924`), **not re-measured** in this P0 pass.

## Before (observed in the typography brief)
- 1440/1920/2560px: primary header links 12px / 16px line-height, 32px link height; wide screens left large unused margins.

## After (as reported in the typography pass)
- Header nav 14–16px with 40px link targets; hamburger kept below 1440px.
- Wide containers bounded at 1560px / 1760px via `PublicSiteScale`; root sizing, reading measures, media and workspace forms untouched.
- Home and Directory headlines unchanged; mobile typography and tap targets unchanged.

## Independently observed measurements supplied in the review
These measurements were independently observed in the preview and supplied by the reviewer; they were **not re-measured by this P0 correction**.

| Width / page | Independent measurement |
|---|---|
| 1440 / Home | Nav 14px; link target 40px; H1 60px; zero visible text under 12px; no overflow |
| 1920 / News | Container 1560px; nav 15px; H1 48px; metadata 14px; no overflow |
| 2560 / Directory | Container 1760px; nav 16px; H1 60px; section H2 40px; labels 14px; no overflow |
| 390 / Directory | Body 16px; H1 36px; primary nav hidden; menu visible; no overflow |

The P0 intercepted browser matrix separately passed 80/80 Search-to-detail cases at 1280/390 with no overflow/page errors; it does not measure all typography widths. Console warnings remain recorded in media-m2a-certification.md.

## Changed surfaces
Header, PublicSiteScale, index.css semantic utilities, App, HeroSearchBar, LocationPicker, HomeInventorySection, SectionHeader, Hero, Directory, `publicSiteScope.test.tsx`.

## Validation (as reported then)
- 277 tests passed; TypeScript and focused lint clean; preview build clean.
- No overflow or page errors in browser checks. Some detail-page checks captured loading states, so the final per-detail confirmation was **not** completed.

## Remaining limitation
- Measurements above are attributed independent evidence, not a new complete width audit. Detail-page typography confirmation at every requested width remains open.
- Frontend unpublished.
