/**
 * Desi Herald sitemap generator.
 *
 * Runs before `vite dev` and `vite build` (predev/prebuild) and writes
 * public/sitemap.xml. Only URLs that pass the D5 index-eligibility rules are
 * emitted: published businesses, categories and cities that clear the minimum
 * inventory threshold, plus a small set of static public hubs.
 *
 * Private surfaces (dashboard, admin, claims, owner portal), search/filter
 * URLs and unpublished listings are never included.
 */

import { writeFileSync } from "fs";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";
import { tvCategoryIndexable, tvVideoIndexable } from "../src/lib/seo/videoSeo";
import {
  newsPlaceIndexable,
  newsSectionIndexable,
  newsTopicIndexable,
} from "../src/lib/seo/newsSeo";


const BASE_URL = "https://desiherald.lovable.app";
const MIN_CATEGORY_LISTINGS = 2;
const MIN_CITY_LISTINGS = 2;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

interface Entry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly";
  priority?: string;
  /** Only ever an authoritative, page-specific content timestamp. */
  lastmod?: string;
}


const staticEntries: Entry[] = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/directory", changefreq: "daily", priority: "0.9" },
  { path: "/events", changefreq: "daily", priority: "0.8" },
  { path: "/deals", changefreq: "daily", priority: "0.8" },
  { path: "/jobs", changefreq: "daily", priority: "0.8" },
  { path: "/news", changefreq: "daily", priority: "0.8" },
  { path: "/videos", changefreq: "weekly", priority: "0.7" },
];

async function directoryEntries(): Promise<Entry[]> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.warn("sitemap: backend env missing — writing static entries only");
    return [];
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const { data, error } = await supabase
    .from("businesses")
    .select("slug,category,city,state")
    .in("status", ["approved", "published"]);

  if (error || !data) {
    console.warn("sitemap: business query failed —", error?.message);
    return [];
  }

  const entries: Entry[] = data
    .filter((b) => b.slug)
    .map((b) => ({ path: `/directory/${b.slug}`, changefreq: "weekly" as const, priority: "0.7" }));

  const tally = (key: "category" | "city") => {
    const m = new Map<string, number>();
    data.forEach((b) => {
      const v = (b as Record<string, string | null>)[key];
      if (v) m.set(v, (m.get(v) ?? 0) + 1);
    });
    return m;
  };

  tally("category").forEach((count, name) => {
    if (count >= MIN_CATEGORY_LISTINGS)
      entries.push({ path: `/directory/category/${slugify(name)}`, changefreq: "weekly", priority: "0.6" });
  });

  tally("city").forEach((count, name) => {
    if (count >= MIN_CITY_LISTINGS)
      entries.push({ path: `/directory/city/${slugify(name)}`, changefreq: "weekly", priority: "0.6" });
  });

  return entries;
}

/**
 * Marketplace (M8).
 *
 * Mirrors src/lib/seo/marketplaceSeo.ts exactly: only live, complete,
 * unexpired listings and taxonomy/geo pages that clear their inventory
 * threshold are advertised. Filter URLs and private surfaces never appear.
 */
const MIN_CATEGORY = 1;
const MIN_SUBCATEGORY = 3;
const MIN_GEO = 5;

const listingSlug = (title: string) =>
  title.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);

async function marketplaceEntries(): Promise<Entry[]> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return [];
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const [{ data: cats }, { data: listings }, { data: cities }] = await Promise.all([
    supabase.from("marketplace_categories").select("id,slug,parent_id,is_active").eq("is_active", true),
    // Gated public feed: returns nothing while Marketplace is closed, and never
    // includes test inventory or out-of-pilot-scope listings.
    supabase.rpc("marketplace_public_sitemap_listings"),
    supabase.from("cities").select("slug,name,state,is_active").eq("is_active", true),
  ]);


  if (!cats || !listings) {
    console.warn("sitemap: marketplace query failed — skipping marketplace URLs");
    return [];
  }

  const now = Date.now();
  const live = listings.filter(
    (l) =>
      (!l.expires_at || new Date(l.expires_at).getTime() > now) &&
      (l.title ?? "").trim().length >= 8 &&
      (l.description ?? "").trim().length >= 40,
  );

  const entries: Entry[] = [{ path: "/marketplace", changefreq: "daily", priority: "0.9" }];

  for (const l of live) {
    const s = listingSlug(l.title ?? "");
    entries.push({
      path: s ? `/marketplace/listing/${l.id}/${s}` : `/marketplace/listing/${l.id}`,
      changefreq: "daily",
      priority: "0.6",
    });
  }

  const catById = new Map(cats.map((c) => [c.id, c]));
  const count = (pick: (l: (typeof live)[number]) => string | null | undefined) => {
    const m = new Map<string, number>();
    live.forEach((l) => {
      const k = pick(l);
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    });
    return m;
  };

  count((l) => catById.get(l.category_id ?? "")?.slug).forEach((n, slug) => {
    if (n >= MIN_CATEGORY) entries.push({ path: `/marketplace/c/${slug}`, changefreq: "daily", priority: "0.7" });
  });

  count((l) => {
    const sub = catById.get(l.subcategory_id ?? "");
    const parent = sub ? catById.get(sub.parent_id ?? "") : undefined;
    return sub && parent ? `${parent.slug}/${sub.slug}` : null;
  }).forEach((n, pair) => {
    if (n >= MIN_SUBCATEGORY) entries.push({ path: `/marketplace/c/${pair}`, changefreq: "weekly", priority: "0.6" });
  });

  // Geo pages exist only for canonical, active cities with real inventory.
  const cityBySlug = new Map((cities ?? []).map((c) => [`${c.name}|${c.state}`.toLowerCase(), c.slug]));
  count((l) => {
    const cat = catById.get(l.category_id ?? "");
    const citySlug = l.city ? cityBySlug.get(`${l.city}|${l.state}`.toLowerCase()) : undefined;
    return cat && citySlug ? `${cat.slug}/in/${citySlug}` : null;
  }).forEach((n, pair) => {
    if (n >= MIN_GEO) entries.push({ path: `/marketplace/c/${pair}`, changefreq: "weekly", priority: "0.5" });
  });

  return entries;
}

/**
 * News (N5).
 *
 * Index eligibility comes from src/lib/seo/newsSeo.ts — the same module the
 * page components use for their robots tag — so sitemap membership and robots
 * state can never disagree. Only published stories with a canonical slug are
 * advertised; drafts, scheduled, archived and thin taxonomy pages never appear.
 */
async function newsEntries(): Promise<{ entries: Entry[]; recent: NewsRecent[] }> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return { entries: [], recent: [] };
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  const [{ data: articles }, { data: taxonomy }, { data: recent }] = await Promise.all([
    supabase.rpc("news_public_sitemap_articles"),
    supabase.rpc("news_public_sitemap_taxonomy"),
    supabase.rpc("news_public_recent_for_news_sitemap", { _hours: 48 }),
  ]);

  const entries: Entry[] = [
    { path: "/news", changefreq: "hourly", priority: "0.9" },
  ];

  for (const a of (articles ?? []) as Array<{ category: string; slug: string; lastmod: string }>) {
    entries.push({
      path: `/news/${a.category}/${a.slug}`,
      changefreq: "daily",
      priority: "0.8",
      lastmod: a.lastmod ? new Date(a.lastmod).toISOString() : undefined,
    });
  }

  for (const t of (taxonomy ?? []) as Array<{
    kind: "category" | "topic" | "place";
    slug: string;
    article_count: number;
    lastmod: string | null;
  }>) {
    const ok =
      t.kind === "category"
        ? newsSectionIndexable({ known: true, articleCount: t.article_count })
        : t.kind === "topic"
          ? newsTopicIndexable({ known: true, articleCount: t.article_count, filtered: false })
          : newsPlaceIndexable({ known: true, articleCount: t.article_count, filtered: false });
    if (!ok) continue;

    const path =
      t.kind === "category" ? `/news/${t.slug}` : t.kind === "topic" ? `/news/topic/${t.slug}` : `/news/place/${t.slug}`;
    entries.push({
      path,
      changefreq: "daily",
      priority: t.kind === "category" ? "0.7" : "0.6",
      lastmod: t.lastmod ? new Date(t.lastmod).toISOString() : undefined,
    });
  }

  return { entries, recent: (recent ?? []) as NewsRecent[] };
}

interface NewsRecent {
  category: string;
  slug: string;
  title: string;
  published_at: string;
}

/** Google News sitemap: strictly the last 48 hours of published stories. */
function renderNewsSitemap(recent: NewsRecent[]) {
  const urls = recent.map((r) =>
    [
      "  <url>",
      `    <loc>${BASE_URL}/news/${r.category}/${r.slug}</loc>`,
      "    <news:news>",
      "      <news:publication>",
      "        <news:name>DesiHerald</news:name>",
      "        <news:language>en</news:language>",
      "      </news:publication>",
      `      <news:publication_date>${new Date(r.published_at).toISOString()}</news:publication_date>`,
      `      <news:title>${escapeXml(r.title)}</news:title>`,
      "    </news:news>",
      "  </url>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    ...urls,
    "</urlset>",
  ].join("\n");
}

/**
 * DesiHeraldTV: watch pages that carry real playable metadata, plus category
 * hubs that clear the minimum published inventory. Drafts, pending, rejected
 * and archived videos are excluded by `videos_public_v` itself.
 */
async function videoEntries(): Promise<Entry[]> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return [];
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const { data, error } = await supabase
    .from("videos_public_v")
    .select("slug,title,category,embed_url,thumbnail,published_at")
    .order("published_at", { ascending: false })
    .limit(5000);
  if (error) {
    console.warn(`sitemap: videos query failed — ${error.message}`);
    return [];
  }
  const rows = (data ?? []).filter((r: any) => tvVideoIndexable(r));

  const counts = new Map<string, number>();
  rows.forEach((r: any) => counts.set(r.category, (counts.get(r.category) ?? 0) + 1));

  const categoryHubs: Entry[] = [...counts.entries()]
    .filter(([, n]) => tvCategoryIndexable({ known: true, videoCount: n, filtered: false }))
    .map(([slug]) => ({ path: `/videos/c/${slug}`, changefreq: "weekly" as const, priority: "0.6" }));

  const watchPages: Entry[] = rows.map((r: any) => ({
    path: `/videos/${r.slug}`,
    changefreq: "monthly" as const,
    priority: "0.6",
    lastmod: new Date(r.published_at).toISOString(),
  }));

  return [...categoryHubs, ...watchPages];
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function render(entries: Entry[]) {
  const urls = entries.map((e) =>
    [
      "  <url>",
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      "  </url>",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
  ].join("\n");
}

const news = await newsEntries();
const entries = [
  ...staticEntries,
  ...(await directoryEntries()),
  ...(await marketplaceEntries()),
  ...(await videoEntries()),
  ...news.entries,
];
// De-duplicate: /news appears in both the static hub list and the News feed.
const seen = new Set<string>();
const unique = entries.filter((e) => (seen.has(e.path) ? false : (seen.add(e.path), true)));

writeFileSync(resolve("public/sitemap.xml"), render(unique));
writeFileSync(resolve("public/news-sitemap.xml"), renderNewsSitemap(news.recent));
console.log(`sitemap.xml written (${unique.length} entries); news-sitemap.xml (${news.recent.length} recent stories)`);


