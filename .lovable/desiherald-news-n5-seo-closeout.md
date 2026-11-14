# DesiHerald News — N5 SEO, Crawlability & Distribution — Closeout

## One consistent truth
Index eligibility lives in exactly one module: `src/lib/seo/newsSeo.ts`.
Page robots tags and sitemap membership both read it, so a URL can never be
`noindex` on the page yet advertised in `sitemap.xml` (or vice versa).

Thresholds (published inventory): section ≥ 3, topic ≥ 5, place ≥ 5.
Keyword search (`/news/search`) is never indexable.

## Canonical URLs
- Article: `/news/:category/:slug` — canonical + `og:url` self-reference.
- A slug published under another section 301-equivalents (client `Navigate replace`) to its canonical path.
- New: `news_url_redirects` records the previous address whenever a *already
  published* story changes slug or section; `news_public_redirect()` resolves
  an outdated URL to the current one. Chains are collapsed at write time.

## Structured data
- `NewsArticle` for editorial, `Article` for sponsored/press-release content
  (never claiming newsroom provenance for paid content).
- Shared `NEWS_PUBLISHER` (`NewsMediaOrganization`) across every News schema.
- `BreadcrumbList` on articles and indexable section/topic/place pages.
- `CollectionPage` on `/news`.

## Distribution
- `public/sitemap.xml` — News hub, every published article (with authoritative
  `lastmod` from the story's own update time), plus eligible sections/topics/places.
- `public/news-sitemap.xml` — Google News feed, strictly the last 48 hours.
- `public/robots.txt` — adds a `Googlebot-News` block, disallows `/news/search`
  and filter params, advertises both sitemaps.

## Server feeds (all published-only, SECURITY DEFINER, anon-executable)
`news_public_sitemap_articles`, `news_public_sitemap_taxonomy`,
`news_public_recent_for_news_sitemap`, `news_public_redirect`.

## Known limit
The app is a client-rendered SPA: Googlebot executes JS and sees per-page
metadata, but social-preview crawlers only read static `index.html`. Accurate
per-article social cards require SSR.

## Verification
- Type-check clean; sitemap generator runs in predev/prebuild (32 URLs today).
- Browser check: `/news` indexable with CollectionPage JSON-LD; `/news/search?q=`
  and a below-threshold topic both emit `noindex,follow` with self-canonicals.
- Published article inventory is currently 0, so the News sitemap is empty by
  design and fills automatically as stories publish.
