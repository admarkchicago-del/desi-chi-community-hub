import type { UserLocation } from "@/hooks/useUserLocation";
import { fetchDirectoryResults } from "@/hooks/useDirectorySearch";
import { EMPTY_QUERY, buildDirectoryParams } from "@/lib/directory/searchQuery";
import { searchMarketplace, searchToParams } from "@/lib/marketplace/search";
import { fetchMarketplaceLaunchStatus } from "@/lib/marketplace/launch";
import { searchEvents, eventsSearchToParams } from "@/lib/events/search";
import { searchJobs } from "@/lib/jobs/api";
import { searchDeals, dealSearchHref } from "@/lib/deals/search";
import { newsDiscovery, newsArticlePath } from "@/lib/news/public";
import { reelsApi, reelHref, type PublicReel } from "@/lib/reels/api";
import { videosApi, videoHref } from "@/lib/videos/api";
import { resolveHomeNewsLocation } from "./newsLocation";

export type HomeModule = "directory" | "marketplace" | "news" | "reels" | "tv" | "events" | "jobs" | "deals";
export type HomeItem = { id: string; title: string; href: string; image?: string | null; detail?: string | null; location?: string | null; date?: string | null; badge?: string | null; reel?: PublicReel };
export type HomeResult = { kind: "ready"; items: HomeItem[]; browseHref?: string } | { kind: "gated" | "location"; message: string };
export const HOME_TITLES: Record<HomeModule, string> = { directory: "Business Directory", marketplace: "Marketplace", news: "News from the community", reels: "DH Reels", tv: "DesiHeraldTV", events: "Upcoming events", jobs: "Job openings", deals: "Current deals" };
export const homeGeo = (l: UserLocation) => ({ city: l.city === "all" ? undefined : l.city, state: l.state === "all" ? undefined : l.state });
export const homeScope = (m: HomeModule, l: UserLocation) => m === "tv" ? "Across the community" : (l.city === "all" && l.state === "all" ? "Across the community" : `In ${l.label}`);
const place = (city?: string | null, state?: string | null) => [city, state].filter(Boolean).join(", ");
const link = (path: string, params: URLSearchParams) => params.toString() ? `${path}?${params}` : path;
// News's contract uses a registered city slug, unlike the city-name utility contracts.
export const newsCity = (l: UserLocation) => l.city === "all" ? undefined : l.citySlug;
export function homeBrowseHref(m: HomeModule, l: UserLocation): string {
  const geo = homeGeo(l);
  switch (m) {
    case "directory": return link("/directory", buildDirectoryParams({ ...EMPTY_QUERY, ...geo }));
    case "marketplace": return link("/marketplace", searchToParams(geo));
    case "events": return link("/events", eventsSearchToParams({ ...geo, includeVirtual: !geo.city && !geo.state }));
    case "deals": return dealSearchHref(geo);
    case "jobs": return link("/jobs/search", new URLSearchParams({ ...(geo.city ? { city: geo.city } : {}), ...(geo.state ? { state: geo.state } : {}), discovery: "1" }));
    case "news": return link("/news/search", new URLSearchParams({ ...(newsCity(l) ? { city: newsCity(l) || "" } : {}), ...(geo.state ? { state: geo.state } : {}) }));
    case "reels": return link("/reels", new URLSearchParams({ ...(geo.city ? { city: geo.city } : {}), ...(geo.state ? { state: geo.state } : {}) }));
    case "tv": return "/videos";
  }
}
export const homeQueryKey = (m: HomeModule, l: UserLocation) => ["home-h1", m, m === "tv" ? "national" : { ...homeGeo(l), citySlug: l.citySlug ?? null }];
export const knownDate = (value?: string | null, timezone?: string) => {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", ...(timezone ? { timeZone: timezone } : {}) });
};
export async function fetchHomeModule(m: HomeModule, l: UserLocation): Promise<HomeResult> {
  const geo = homeGeo(l);
  let items: HomeItem[];
  switch (m) {
    case "directory": {
      const rows = await fetchDirectoryResults({ ...EMPTY_QUERY, ...geo, sort: "newest" }, 0, 4);
      items = rows.map(r => ({ id: r.id, title: r.name, href: `/directory/${r.slug || r.id}`, image: r.cover_image || r.logo, detail: r.category, location: place(r.city, r.state), badge: r.verified ? "Verified" : null })); break;
    }
    case "marketplace": {
      const gate = await fetchMarketplaceLaunchStatus({ throwOnError: true });
      // Staff preview privileges must never turn Home into internal test supply.
      if (!gate.public_enabled) return { kind: "gated", message: gate.state === "paused" ? "Marketplace is temporarily unavailable." : "Marketplace is opening soon. Public browsing is not available yet." };
      const { rows } = await searchMarketplace({ ...geo, sort: "newest", pageSize: 4 });
      items = rows.map(r => ({ id: r.id, title: r.title, href: `/marketplace/listing/${r.id}`, image: Array.isArray(r.images) && typeof r.images[0] === "string" ? r.images[0] : null, detail: r.category_name, location: r.location_mode === "remote" ? "Online / remote" : place(r.city, r.state), date: knownDate(r.published_at || r.created_at), badge: r.is_promoted ? "Promoted" : null })); break;
    }
    case "events": {
      const { rows } = await searchEvents({ ...geo, when: "upcoming", includeVirtual: !geo.city && !geo.state, pageSize: 4 });
      items = rows.map(r => ({ id: r.id, title: r.title, href: `/events/${r.slug || r.id}`, image: r.cover_image, detail: r.location, location: r.is_virtual ? "Online" : place(r.city, r.state), date: knownDate(r.starts_at, r.timezone), badge: r.is_sponsored ? "Sponsored" : null })); break;
    }
    case "deals": {
      const { results } = await searchDeals({ ...geo, pageSize: 4 });
      items = results.map(r => ({ id: r.id, title: r.title, href: `/deals/${r.slug || r.id}`, image: r.image, detail: r.business_name, location: place(r.city, r.state), date: r.ends_at ? `Ends ${knownDate(r.ends_at) || ""}` : null, badge: r.discount_label })); break;
    }
    case "jobs": {
      const { jobs } = await searchJobs({ ...geo, publicDiscovery: true, limit: 4 });
      items = jobs.map(r => ({ id: r.id, title: r.title, href: `/jobs/${r.slug || r.id}`, image: r.logo, detail: r.company, location: r.location || place(r.city, r.state), date: knownDate(r.postedAt), badge: r.isSponsored ? "Sponsored" : null })); break;
    }
    case "news": {
      const resolved = await resolveHomeNewsLocation(l);
      if (!resolved) return { kind: "location", message: "We couldn’t match your saved city to a registered News location. Choose your location again." };
      const rows = await newsDiscovery.search({ city: newsCity(resolved), state: geo.state, sort: "latest", limit: 4 });
      items = rows.map(r => ({ id: r.id, title: r.title, href: newsArticlePath(r), image: r.cover_image, detail: r.author_name, location: r.place_label, date: knownDate(r.published_at), badge: r.content_class === "sponsored" ? "Sponsored" : r.content_class === "press_release" ? "Press release" : null }));
      return { kind: "ready", items, browseHref: homeBrowseHref("news", resolved) };
    }
    case "reels": {
      const { reels } = await reelsApi.feed({ ...geo, limit: 6 });
      items = reels.map(r => ({ id: r.id, title: r.title, href: reelHref(r), reel: r })); break;
    }
    case "tv": {
      const rows = await videosApi.page({ limit: 4 });
      items = rows.map(r => ({ id: r.id, title: r.title, href: videoHref(r), image: r.thumbnail, detail: r.channel_name || r.publisher_name, date: knownDate(r.published_at), badge: r.is_sponsored ? "Sponsored" : null })); break;
    }
  }
  return { kind: "ready", items };
}