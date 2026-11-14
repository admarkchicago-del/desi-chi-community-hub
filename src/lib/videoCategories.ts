/**
 * DesiHeraldTV canonical category contract.
 *
 * This list is the single source of truth shared by the database
 * (`videos_category_tv_contract` check constraint), the lifecycle RPCs,
 * the admin editor, the public submission form and public filtering.
 *
 * Short-form vertical video is NOT part of DesiHeraldTV — it belongs to
 * DesiHerald Reels. "Sponsored" is a commercial flag (`is_sponsored`,
 * staff-controlled), not a category.
 */
export type VideoCategory =
  | "community_events"
  | "food_restaurants"
  | "business_professionals"
  | "lifestyle_culture"
  | "travel_back_home"
  | "interviews_podcasts";

export interface VideoCategoryMeta {
  slug: VideoCategory;
  label: string;
  subtitle: string;
}

export const VIDEO_CATEGORIES: VideoCategoryMeta[] = [
  { slug: "community_events", label: "Community & Events", subtitle: "Festivals, gatherings & cultural moments" },
  { slug: "food_restaurants", label: "Desi Food & Restaurants", subtitle: "Restaurants, recipes & everyday culture" },
  { slug: "business_professionals", label: "Business & Professionals", subtitle: "Founders, careers & immigration" },
  { slug: "lifestyle_culture", label: "Lifestyle & Culture", subtitle: "Fashion, music, weddings & art" },
  { slug: "travel_back_home", label: "Travel Back Home", subtitle: "Cinematic journeys across South Asia" },
  { slug: "interviews_podcasts", label: "Interviews & Podcasts", subtitle: "Long-form conversations" },
];

export const VIDEO_CATEGORY_SLUGS: VideoCategory[] = VIDEO_CATEGORIES.map((c) => c.slug);

export const isVideoCategory = (v: string): v is VideoCategory =>
  (VIDEO_CATEGORY_SLUGS as string[]).includes(v);

export const labelForCategory = (slug: string): string =>
  VIDEO_CATEGORIES.find((c) => c.slug === slug)?.label ?? "Videos";

/**
 * Duration is rendered only when it is provider-verified. Unknown duration
 * returns an empty string so callers omit the element entirely — DesiHeraldTV
 * never shows a fabricated 0:00.
 */
export const formatDuration = (sec: number | null | undefined): string => {
  if (sec == null || sec <= 0) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const timeAgo = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86_400) return `${Math.floor(diff / 3600)}h ago`;
  const days = Math.floor(diff / 86_400);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
};
