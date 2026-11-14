/**
 * DesiHeraldTV — DTV2 SEO contract.
 *
 * One module owns every "what does this TV URL claim?" decision so page
 * metadata, structured data and the sitemap generator can never disagree.
 *
 * Truthfulness rules baked in here:
 *  - no interaction/view statistics are ever emitted (no legitimate telemetry
 *    exists yet — see DTV5)
 *  - `duration` is emitted only when provider-verified
 *  - `uploadDate` is the canonical DesiHerald publication timestamp
 *  - a property with no real value is omitted, never invented
 */
import { SITE_ORIGIN } from "./indexRules";
import { labelForCategory } from "@/lib/videoCategories";

export const TV_BRAND = "DesiHeraldTV";
export { SITE_ORIGIN };

/** Minimum published inventory before a TV category page earns an index slot. */
export const MIN_TV_CATEGORY_VIDEOS = 3;

/** Query params that must never mint a separate indexable TV URL. */
export const TV_NON_CANONICAL_PARAMS = [
  "q", "category", "page", "sort",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "gclid", "fbclid", "ref",
];

export const tvHasFilterParams = (sp: URLSearchParams): boolean =>
  TV_NON_CANONICAL_PARAMS.some((k) => {
    const v = sp.get(k);
    return v != null && v !== "" && v !== "all";
  });

export const tvCategoryIndexable = (o: { known: boolean; videoCount: number; filtered: boolean }) =>
  o.known && !o.filtered && o.videoCount >= MIN_TV_CATEGORY_VIDEOS;

const clamp = (s: string, max = 158) =>
  s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;

export interface SeoVideo {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  category: string;
  thumbnail: string | null;
  duration_seconds: number | null;
  channel_name: string | null;
  publisher_name: string | null;
  canonical_url: string | null;
  embed_url: string | null;
  published_at: string;
}

export const tvWatchPath = (v: { slug: string | null; id: string }) => `/videos/${v.slug || v.id}`;

export const tvVideoTitle = (v: { title: string }) => `${v.title.trim()} — ${TV_BRAND}`;

export const tvVideoDescription = (v: { description: string | null; title: string; category: string }): string => {
  const body = (v.description ?? "").trim();
  if (body.length >= 40) return clamp(body.replace(/\s+/g, " "));
  return clamp(`Watch “${v.title.trim()}” on ${TV_BRAND} — ${labelForCategory(v.category)} video coverage for the South Asian community.`);
};

/** Seconds → ISO-8601 duration. Returns null when duration is unknown. */
export const isoDuration = (sec: number | null | undefined): string | null => {
  if (sec == null || sec <= 0) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s || (!h && !m) ? `${s}S` : ""}`;
};

/**
 * schema.org VideoObject built strictly from persisted canonical metadata.
 * Optional properties are omitted whenever the real value is unknown, and
 * interaction statistics are never emitted.
 */
export const tvVideoJsonLd = (v: SeoVideo): Record<string, unknown> => {
  const url = `${SITE_ORIGIN}${tvWatchPath(v)}`;
  const duration = isoDuration(v.duration_seconds);
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: tvVideoDescription(v),
    uploadDate: v.published_at,
    url,
    "@id": url,
    publisher: {
      "@type": "Organization",
      name: "DesiHerald",
      url: SITE_ORIGIN,
    },
  };
  if (v.thumbnail) jsonLd.thumbnailUrl = [v.thumbnail];
  if (duration) jsonLd.duration = duration;
  if (v.embed_url) jsonLd.embedUrl = v.embed_url;
  if (v.channel_name || v.publisher_name) {
    jsonLd.creator = { "@type": "Organization", name: v.publisher_name || v.channel_name };
  }
  if (v.canonical_url) jsonLd.sameAs = v.canonical_url;
  jsonLd.isFamilyFriendly = true;
  return jsonLd;
};

/**
 * A watch page is only advertised (indexable + sitemap) when it carries enough
 * real metadata to be a useful search result.
 */
export const tvVideoIndexable = (v: { slug: string | null; title: string; embed_url: string | null; thumbnail: string | null }) =>
  Boolean(v.slug) && v.title.trim().length >= 8 && Boolean(v.embed_url) && Boolean(v.thumbnail);
