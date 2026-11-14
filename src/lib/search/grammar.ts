/**
 * Shared search-URL grammar for the DesiHerald ecosystem.
 *
 * Every section (Directory, Marketplace, News, Events, Jobs, Deals, Videos,
 * Reels) reads the same params so a single query in the header/hero can deep-
 * link into any section with consistent filtering.
 *
 *   ?q=<keyword>&state=<XX>&city=<name>&neighborhood=<name>
 *    &category=<slug>&sort=<relevance|recent|nearby|price>
 *
 * Missing param == "no filter on that dimension" (NOT "all").
 */

export type SearchSort = "relevance" | "recent" | "nearby" | "price";

export interface SearchQuery {
  q: string;
  state: string;        // "" or 2-letter code
  city: string;         // "" or city name
  neighborhood: string; // "" or neighborhood name
  category: string;     // "" or category slug
  sort: SearchSort;
}

export const EMPTY_QUERY: SearchQuery = {
  q: "",
  state: "",
  city: "",
  neighborhood: "",
  category: "",
  sort: "relevance",
};

const norm = (v?: string | null) => (v ?? "").trim();

/** Parse from URLSearchParams. Treats "all" as empty for back-compat. */
export const parseSearchParams = (sp: URLSearchParams): SearchQuery => {
  const get = (k: string) => {
    const v = norm(sp.get(k));
    return v === "all" ? "" : v;
  };
  const sort = (sp.get("sort") as SearchSort) || "relevance";
  return {
    q: norm(sp.get("q")),
    state: get("state"),
    city: get("city"),
    neighborhood: get("neighborhood"),
    category: get("category"),
    sort: ["relevance", "recent", "nearby", "price"].includes(sort) ? sort : "relevance",
  };
};

/** Build URLSearchParams, omitting empty/default fields for clean URLs. */
export const buildSearchParams = (q: Partial<SearchQuery>): URLSearchParams => {
  const p = new URLSearchParams();
  if (q.q && q.q.trim()) p.set("q", q.q.trim());
  if (q.state) p.set("state", q.state);
  if (q.city) p.set("city", q.city);
  if (q.neighborhood) p.set("neighborhood", q.neighborhood);
  if (q.category) p.set("category", q.category);
  if (q.sort && q.sort !== "relevance") p.set("sort", q.sort);
  return p;
};

/** Sections that participate in the unified ecosystem search. */
export const SEARCH_SECTIONS = [
  { value: "all",           label: "All sections", path: "/search"         },
  { value: "directory",     label: "Businesses",   path: "/directory"      },
  { value: "marketplace",   label: "Marketplace",  path: "/marketplace"    },
  { value: "news",          label: "News",         path: "/news"           },
  { value: "events",        label: "Events",       path: "/events"         },
  { value: "jobs",          label: "Jobs",         path: "/jobs/search"    },
  { value: "deals",         label: "Deals",        path: "/deals/search"   },
  { value: "videos",        label: "Videos",       path: "/videos"         },
  { value: "reels",         label: "Reels",        path: "/reels"          },
] as const;

export type SectionValue = (typeof SEARCH_SECTIONS)[number]["value"];

export const sectionPath = (value: SectionValue) =>
  SEARCH_SECTIONS.find((s) => s.value === value)?.path ?? "/search";

/** Build a deep-link to a section, carrying the current query. */
export const buildSectionHref = (section: SectionValue, q: Partial<SearchQuery>) => {
  const p = buildSearchParams(q);
  const path = sectionPath(section);
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
};
