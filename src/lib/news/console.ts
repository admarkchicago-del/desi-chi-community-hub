import { supabase } from "@/integrations/supabase/client";
import { SITE_ORIGIN } from "@/lib/seo/newsSeo";
import { newsArticlePath, newsCategoryPath, newsTopicPath, newsPlacePath } from "@/lib/news/public";
import { newsErrorMessage, type NewsEditorialState, type NewsContentClass } from "@/lib/news/lifecycle";

/**
 * DesiHerald News — publishing console contract.
 *
 * This module is presentation logic only. It never mutates lifecycle state; it
 * mirrors the *server* rules (news_require_publishable, N5 index eligibility,
 * N8 newsletter eligibility) so an editor can see, before they click, what the
 * backend will accept. The server remains the only authority.
 */

/* ------------------------------------------------------------------ */
/* Viewer capabilities                                                 */
/* ------------------------------------------------------------------ */

export type NewsCaps = {
  userId: string | null;
  isAdmin: boolean;
  isEditor: boolean;
  isContributor: boolean;
};

export const NO_CAPS: NewsCaps = { userId: null, isAdmin: false, isEditor: false, isContributor: false };

export async function loadNewsCaps(): Promise<NewsCaps> {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id ?? null;
  if (!uid) return NO_CAPS;
  const ask = async (fn: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: v } = await (supabase as any).rpc(fn, { _uid: uid });
    return !!v;
  };
  const [isAdmin, isEditor, isContributor] = await Promise.all([
    ask("news_is_admin"),
    ask("news_is_editor"),
    ask("news_is_contributor"),
  ]);
  return { userId: uid, isAdmin, isEditor, isContributor };
}

export const roleLabel = (c: NewsCaps) =>
  c.isAdmin ? "Admin" : c.isEditor ? "Editor" : c.isContributor ? "Contributor" : "Read only";

/* ------------------------------------------------------------------ */
/* Article shape used by the console                                   */
/* ------------------------------------------------------------------ */

export type ConsoleArticle = {
  id?: string;
  title?: string | null;
  slug?: string | null;
  body?: string | null;
  excerpt?: string | null;
  cover_image?: string | null;
  author?: string | null;
  author_id?: string | null;
  category?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  content_class?: NewsContentClass | null;
  is_featured?: boolean | null;
  is_breaking?: boolean | null;
  editorial_state?: NewsEditorialState;
  scheduled_at?: string | null;
  published_at?: string | null;
  created_by?: string | null;
};

export type ArticleTaxonomy = {
  topic_slugs: string[];
  geo_scope: string | null;
  primary_city_id: string | null;
  primary_city_name: string | null;
  primary_city_slug?: string | null;
  primary_state_code: string | null;
  primary_country: string | null;
  extra_city_ids: string[];
  extra_state_codes: string[];
};

export const EMPTY_TAXONOMY: ArticleTaxonomy = {
  topic_slugs: [], geo_scope: null, primary_city_id: null, primary_city_name: null, primary_city_slug: null,
  primary_state_code: null, primary_country: null, extra_city_ids: [], extra_state_codes: [],
};

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(newsErrorMessage(error));
  return data as T;
}

/**
 * The slug used by /news/place/:slug. The public locator resolves a city slug
 * first and falls back to the lowercased state code, so the console mirrors it.
 */
export const placeSlug = (t: ArticleTaxonomy): string | null =>
  t.primary_city_slug || (t.primary_state_code ? t.primary_state_code.toLowerCase() : null);

export const newsTaxonomy = {
  load: async (articleId: string): Promise<ArticleTaxonomy> => {
    const rows = await rpc<ArticleTaxonomy[]>("news_article_taxonomy", { _article_id: articleId });
    const r = rows?.[0];
    if (!r) return EMPTY_TAXONOMY;
    let citySlug: string | null = null;
    if (r.primary_city_id) {
      const { data } = await supabase.from("cities").select("slug").eq("id", r.primary_city_id).maybeSingle();
      citySlug = (data as { slug?: string } | null)?.slug ?? null;
    }
    return { ...EMPTY_TAXONOMY, ...r, topic_slugs: r.topic_slugs || [], primary_city_slug: citySlug };
  },
  setTopics: (articleId: string, slugs: string[]) =>
    rpc("news_set_article_topics", { _article_id: articleId, _topic_slugs: slugs }),
  setGeography: (
    articleId: string,
    o: { scope?: string | null; cityId?: string | null; stateCode?: string | null; country?: string | null },
  ) =>
    rpc("news_set_geography", {
      _article_id: articleId,
      _scope: o.scope ?? null,
      _city_id: o.cityId ?? null,
      _state_code: o.stateCode ?? null,
      _country: o.country ?? null,
      _extra_city_ids: null,
      _extra_state_codes: null,
    }),
};


/* ------------------------------------------------------------------ */
/* Canonical URLs                                                      */
/* ------------------------------------------------------------------ */

export const newsPublicPath = (a: ConsoleArticle) =>
  a.slug ? newsArticlePath({ category: a.category, slug: a.slug }) : null;

/** The one place the console builds a public News URL. */
export const newsPublicUrl = (a: ConsoleArticle) => {
  const p = newsPublicPath(a);
  return p ? `${SITE_ORIGIN}${p}` : null;
};

export const newsCategoryUrl = (slug: string) => `${SITE_ORIGIN}${newsCategoryPath(slug)}`;
export const newsTopicUrl = (slug: string) => `${SITE_ORIGIN}${newsTopicPath(slug)}`;
export const newsPlaceUrl = (slug: string) => `${SITE_ORIGIN}${newsPlacePath(slug)}`;

export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Publishing readiness — mirrors news_require_publishable()           */
/* ------------------------------------------------------------------ */

export type ReadinessCheck = { key: string; label: string; ok: boolean; hint?: string };

export const wordCount = (body: string | null | undefined) =>
  (body || "").trim().split(/\s+/).filter(Boolean).length;

/** Blocking rules. These are the exact conditions the server enforces. */
export function requiredChecks(a: ConsoleArticle): ReadinessCheck[] {
  const t = (a.title || "").trim();
  const b = (a.body || "").trim();
  return [
    { key: "title", label: "Headline", ok: t.length >= 5, hint: "At least 5 characters." },
    { key: "slug", label: "URL slug", ok: !!(a.slug || "").trim(), hint: "Generated from the headline." },
    { key: "body", label: "Body", ok: b.length >= 50, hint: "At least 50 characters." },
    { key: "category", label: "Category", ok: !!(a.category || "").trim(), hint: "Pick a canonical News section." },
    {
      key: "author",
      label: "Author byline",
      ok: !!a.author_id || !!(a.author || "").trim(),
      hint: "The public byline, not the assigned editor.",
    },
    {
      key: "class",
      label: "Content classification",
      ok: !!a.content_class,
      hint: "Editorial, Sponsored or Press Release.",
    },
  ];
}

/** Non-blocking quality guidance. */
export function recommendedChecks(a: ConsoleArticle, tax: ArticleTaxonomy, coverAlt?: string | null): ReadinessCheck[] {
  return [
    { key: "excerpt", label: "Excerpt", ok: !!(a.excerpt || "").trim(), hint: "Used on cards and in search results." },
    { key: "cover", label: "Cover image", ok: !!(a.cover_image || "").trim(), hint: "Choose one from the Media Library." },
    { key: "alt", label: "Cover alt text", ok: !!(coverAlt || "").trim(), hint: "Accessibility and image search." },
    {
      key: "seo_description",
      label: "SEO description",
      ok: !!(a.seo_description || "").trim(),
      hint: "Falls back to the excerpt when empty.",
    },
    { key: "topic", label: "Topic", ok: (tax.topic_slugs || []).length > 0, hint: "Powers topic discovery pages." },
    {
      key: "geo",
      label: "Location",
      ok: !!(tax.primary_city_id || tax.primary_state_code) || tax.geo_scope === "national" || tax.geo_scope === "international",
      hint: "Local stories should carry a city; national stories can set scope instead.",
    },
  ];
}

export const blockingIssues = (a: ConsoleArticle) => requiredChecks(a).filter((c) => !c.ok);

/* ------------------------------------------------------------------ */
/* Workflow actions — affordances only, the server still decides       */
/* ------------------------------------------------------------------ */

export type WorkflowActionKey =
  | "preview" | "submit" | "assign"
  | "return" | "approve" | "reject"
  | "schedule" | "reschedule" | "cancel_schedule" | "publish"
  | "view_live" | "copy_url" | "performance" | "newsletter" | "correct" | "archive" | "restore";

export type WorkflowAction = {
  key: WorkflowActionKey;
  label: string;
  hint: string;
  tone: "default" | "outline" | "destructive" | "secondary";
  primary?: boolean;
};

/**
 * The action set for a state, filtered by what this viewer may actually run.
 * Hiding a button is UX, not security: every RPC re-checks the role.
 */
export function workflowActions(state: NewsEditorialState, caps: NewsCaps): WorkflowAction[] {
  const editor = caps.isEditor;
  const out: WorkflowAction[] = [];
  const add = (a: WorkflowAction) => out.push(a);

  const preview: WorkflowAction = {
    key: "preview", label: "Preview article", tone: "outline",
    hint: "Opens the internal staff preview — not the public page.",
  };

  switch (state) {
    case "draft":
    case "rejected":
      add(preview);
      if (caps.isContributor)
        add({ key: "submit", label: "Submit for review", tone: "default", primary: true, hint: "Hands the story to an editor. You cannot edit while it is in review." });
      if (editor) add({ key: "assign", label: "Assign editor", tone: "outline", hint: "Sets who is responsible for reviewing this story." });
      break;

    case "in_review":
      add(preview);
      if (editor) {
        add({ key: "approve", label: "Approve", tone: "default", primary: true, hint: "Clears the story for scheduling or immediate publication." });
        add({ key: "return", label: "Return for changes", tone: "outline", hint: "Sends it back to draft with written feedback for the author." });
        add({ key: "reject", label: "Reject", tone: "destructive", hint: "Declines the story. A reason is required." });
      }
      break;

    case "approved":
      add(preview);
      if (editor) {
        add({ key: "publish", label: "Publish now", tone: "default", primary: true, hint: "Goes live immediately at the canonical public URL." });
        add({ key: "schedule", label: "Schedule…", tone: "outline", hint: "The server publisher releases it automatically at the chosen time." });
        add({ key: "return", label: "Return to draft", tone: "outline", hint: "Reopens the story for editing." });
      }
      break;

    case "scheduled":
      add(preview);
      if (editor) {
        add({ key: "publish", label: "Publish now", tone: "default", primary: true, hint: "Releases the story ahead of its scheduled time." });
        add({ key: "reschedule", label: "Reschedule…", tone: "outline", hint: "Moves the automatic release to a different time." });
        add({ key: "cancel_schedule", label: "Cancel schedule", tone: "outline", hint: "Returns the story to Approved without publishing." });
      }
      break;

    case "published":
      add({ key: "view_live", label: "View live", tone: "default", primary: true, hint: "Opens the public article." });
      add({ key: "copy_url", label: "Copy public URL", tone: "outline", hint: "Copies the canonical link." });
      add({ key: "performance", label: "View performance", tone: "outline", hint: "Opens News analytics for this story." });
      if (editor) {
        add({ key: "correct", label: "Log correction", tone: "outline", hint: "Records a correction note against the published story." });
        add({ key: "newsletter", label: "Add to newsletter", tone: "outline", hint: "Opens campaign selection. Nothing is sent from here." });
        add({ key: "archive", label: "Archive", tone: "outline", hint: "Removes the story from public surfaces. History is kept." });
      }
      break;

    case "archived":
      if (editor) add({ key: "restore", label: "Return to draft", tone: "outline", primary: true, hint: "Restores the story as an editable draft." });
      break;
  }
  return out;
}

/** Compact state-aware row actions for the article list. */
export function rowActions(state: NewsEditorialState, caps: NewsCaps): { primary: WorkflowAction | null; menu: WorkflowAction[] } {
  const all = workflowActions(state, caps);
  const primary = all.find((a) => a.primary) || null;
  return { primary, menu: all.filter((a) => a !== primary) };
}

/* ------------------------------------------------------------------ */
/* Distribution & visibility                                          */
/* ------------------------------------------------------------------ */

export type SurfaceState = "visible" | "eligible" | "not_eligible" | "unknown";

export type DistributionRow = {
  surface: string;
  state: SurfaceState;
  detail: string;
  href?: string | null;
  external?: boolean;
};

export const SURFACE_LABEL: Record<SurfaceState, string> = {
  visible: "Currently visible",
  eligible: "Eligible",
  not_eligible: "Not eligible",
  unknown: "Unknown",
};

/**
 * Truthful reporting only. "Currently visible" is used solely where the real
 * public query would return the story right now; everything else is
 * "Eligible", meaning it can appear when the surface's own rules select it.
 */
export function distribution(a: ConsoleArticle, tax: ArticleTaxonomy): DistributionRow[] {
  const published = a.editorial_state === "published";
  const url = newsPublicUrl(a);
  const rows: DistributionRow[] = [];

  rows.push({
    surface: "Public article",
    state: published ? "visible" : "not_eligible",
    detail: published ? (url || "—") : "The public page exists only after publication.",
    href: published ? newsPublicPath(a) : null,
  });

  rows.push({
    surface: "News hub (/news)",
    state: published ? "eligible" : "not_eligible",
    detail: published
      ? a.is_featured
        ? "Every published story is queried by the hub. Featured also makes it a candidate for the hub lead slot (newest Featured story wins)."
        : "Every published story is queried by the hub's latest rails; the lead slot is reserved for Featured stories."
      : "Unpublished stories are never queried by the hub.",
    href: published ? "/news" : null,
  });

  rows.push({
    surface: "Section / category page",
    state: a.category ? (published ? "visible" : "not_eligible") : "not_eligible",
    detail: a.category ? `Canonical News section: ${a.category}` : "No section assigned.",
    href: a.category && published ? newsCategoryPath(a.category) : null,
  });

  const topics = tax.topic_slugs || [];
  rows.push({
    surface: "Topic discovery",
    state: topics.length === 0 ? "not_eligible" : published ? "visible" : "not_eligible",
    detail: topics.length ? topics.join(", ") : "No topics assigned.",
    href: topics.length && published ? newsTopicPath(topics[0]) : null,
  });

  const place = tax.primary_city_name || tax.primary_state_code;
  const pslug = placeSlug(tax);
  rows.push({
    surface: "Location discovery",
    state: !place ? "not_eligible" : published ? "visible" : "not_eligible",
    detail: place ? `${place}${tax.geo_scope ? ` · ${tax.geo_scope}` : ""}` : "No geography assigned.",
    href: pslug && published ? newsPlacePath(pslug) : null,
  });


  rows.push({
    surface: "News search",
    state: published ? "eligible" : "not_eligible",
    detail: published ? "Indexed in the News search document." : "Only published stories enter the search index.",
    href: published ? "/news/search" : null,
  });

  rows.push({
    surface: "Global site search",
    state: published ? "eligible" : "not_eligible",
    detail: published ? "Returned by cross-module search." : "Not searchable while unpublished.",
  });

  rows.push({
    surface: "Homepage News rail",
    state: published ? "eligible" : "not_eligible",
    detail: published
      ? "The homepage rail lists the four most recent published stories. Nothing here is pinned — Featured does not promote a story onto the homepage."
      : "Not shown until published.",
    href: published ? "/" : null,
  });


  rows.push({
    surface: "Sitemap",
    state: published ? "eligible" : "not_eligible",
    detail: published ? "Included in the News sitemap while indexable (N5 rules)." : "Unpublished URLs are never emitted.",
  });

  rows.push({
    surface: "Google News sitemap",
    state: published ? (isFreshForGoogleNews(a) ? "eligible" : "not_eligible") : "not_eligible",
    detail: published
      ? isFreshForGoogleNews(a)
        ? "Within the 48-hour Google News window."
        : "Older than the 48-hour Google News window."
      : "Requires publication.",
  });

  rows.push({
    surface: "Newsletter",
    state: published ? "eligible" : "not_eligible",
    detail: published
      ? "Can be attached to a News campaign. Attaching never sends anything."
      : "Campaigns can only include published stories.",
    href: published ? "/admin/news-audience" : null,
  });

  return rows;
}

export const isFreshForGoogleNews = (a: ConsoleArticle) =>
  !!a.published_at && Date.now() - new Date(a.published_at).getTime() < 48 * 3600 * 1000;

/* ------------------------------------------------------------------ */
/* Placement summary — "where will this story live?"                   */
/* ------------------------------------------------------------------ */

export type PlacementRow = {
  key: string;
  label: string;
  value: string;
  ok: boolean;
  href?: string | null;
  note?: string;
};

/**
 * The answer an editor needs *before* publishing: which section holds this
 * story, which discovery pages will contain it, and whether it is promoted.
 *
 * Every line is derived from the same canonical model the public queries use —
 * news_articles.category (the News section), news_article_topics, the article's
 * geography columns, and the is_featured / is_breaking placement flags.
 */
export function placementSummary(
  a: ConsoleArticle,
  tax: ArticleTaxonomy,
  categoryLabel?: string | null,
): PlacementRow[] {
  const published = a.editorial_state === "published";
  const topics = tax.topic_slugs || [];
  const place = tax.primary_city_name
    ? `${tax.primary_city_name}${tax.primary_state_code ? `, ${tax.primary_state_code}` : ""}`
    : tax.primary_state_code || null;
  const pslug = placeSlug(tax);
  const scope = tax.geo_scope || "local";
  const nationalScope = scope === "national" || scope === "international";

  return [
    {
      key: "section",
      label: "News section / category",
      value: a.category ? (categoryLabel || a.category) : "Not selected",
      ok: !!a.category,
      href: a.category && published ? newsCategoryPath(a.category) : null,
      note: "The one canonical grouping. It sets the article URL and the section page that lists it.",
    },
    {
      key: "topics",
      label: "Topics",
      value: topics.length ? topics.join(", ") : "None",
      ok: topics.length > 0,
      href: topics.length && published ? newsTopicPath(topics[0]) : null,
      note: "Optional, additive discovery. Topics never replace the section.",
    },
    {
      key: "location",
      label: "Location",
      value: place ? `${place} · ${scope}` : nationalScope ? `${scope} (no place)` : "None",
      ok: !!place || nationalScope,
      href: pslug && published ? newsPlacePath(pslug) : null,
      note: "Regional discovery only. Never encode geography into the section.",
    },
    {
      key: "hub",
      label: "News hub (/news)",
      value: published ? "Currently visible" : "Eligible after publication",
      ok: true,
      href: published ? "/news" : null,
      note: "Every published story is queried by the hub. The lead slot goes to the newest Featured story.",
    },
    {
      key: "homepage",
      label: "Homepage",
      value: published ? "Latest rail (not pinned)" : "After publication",
      ok: true,
      href: published ? "/" : null,
      note: "The homepage rail is the four newest published stories. Publishing alone never promotes a story.",
    },
    {
      key: "promotion",
      label: "Portal promotion",
      value: a.is_breaking ? (a.is_featured ? "Featured + Breaking" : "Breaking") : a.is_featured ? "Featured" : "Not promoted",
      ok: true,
      note: "Featured competes for the News hub lead slot; Breaking marks urgency on News rails.",
    },
    {
      key: "search",
      label: "News search",
      value: published ? "Eligible" : "Eligible after publication",
      ok: true,
      href: published ? "/news/search" : null,
    },
    {
      key: "sitemap",
      label: "Sitemap",
      value: published ? "Eligible (N5 index rules)" : "Eligible after publication",
      ok: true,
    },
    {
      key: "newsletter",
      label: "Newsletter",
      value: published ? "Can be attached to a campaign" : "Eligible after publication",
      ok: true,
      href: published ? "/admin/news-audience" : null,
    },
  ];
}


/* ------------------------------------------------------------------ */
/* Human error copy                                                    */
/* ------------------------------------------------------------------ */

export function consoleErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e || "");
  const m = raw.toLowerCase();
  if (m.includes("permission") || m.includes("only editors")) return raw;
  if (m.includes("already published")) return "This story is already published.";
  if (m.includes("already scheduled")) return "This story is already scheduled.";
  if (m.includes("changed state")) return "The article changed while you were editing it. Reload and try again.";
  if (m.includes("category is required")) return "This article is missing a category.";
  if (m.includes("byline")) return "This article needs an author byline before it can move forward.";
  if (m.includes("at least 50")) return "The body is too short to publish (50 characters minimum).";
  if (m.includes("approved or scheduled")) return "This story must be approved before publication.";
  if (m.includes("in state")) return "This story is no longer in that state. Reload the list.";
  return raw || "Something went wrong.";
}
