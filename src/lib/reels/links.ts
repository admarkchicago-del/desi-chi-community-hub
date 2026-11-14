/**
 * DesiHerald Reels — cross-module entity links (R7).
 *
 * Reels act as a distribution layer for the rest of the ecosystem, but they
 * never widen a boundary:
 *
 *  - **Authorization is server-side.** A creator may only link a business they
 *    manage, a deal or event they control, or a story they authored. The
 *    `reels_guard_privileged` trigger and `reels_save_draft` both enforce it;
 *    the browser only renders what `reels_linkable_entities` returns.
 *  - **Publish-safety is server-side.** `reels_public_links` resolves a link
 *    only when the target entity is *currently* live (published business,
 *    active deal, approved+published event, published story). A withdrawn
 *    entity silently drops out of the reel UI — no broken CTA, no leak.
 *  - **Reverse surfaces reuse the public read model.** `reels_for_entity`
 *    returns approved reels only, with the same columns as the public feed.
 */
import { supabase } from "@/integrations/supabase/client";
import type { PublicReel } from "./api";

export type ReelEntityKind = "business" | "deal" | "event" | "news";

export interface ReelEntityLink {
  reel_id: string;
  kind: ReelEntityKind;
  entity_id: string;
  label: string;
  slug: string | null;
  subtitle: string | null;
}

/** Canonical public path for a linked entity. */
export const entityHref = (link: Pick<ReelEntityLink, "kind" | "slug" | "entity_id" | "subtitle">): string => {
  const key = link.slug ?? link.entity_id;
  switch (link.kind) {
    case "business": return `/directory/${key}`;
    case "deal": return `/deals/${key}`;
    case "event": return `/events/${key}`;
    case "news": return `/news/${link.subtitle || "community"}/${key}`;
  }
};

export const ENTITY_LABELS: Record<ReelEntityKind, string> = {
  business: "Business",
  deal: "Deal",
  event: "Event",
  news: "Story",
};

/* --------------------------------------------------------------- batching */

const cache = new Map<string, ReelEntityLink[]>();
const listeners = new Set<() => void>();
let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

const emit = () => listeners.forEach((l) => l());

export const subscribeReelLinks = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** Stable identity for "no links" — a fresh [] would loop useSyncExternalStore. */
const NO_LINKS: ReelEntityLink[] = [];
export const getReelLinks = (reelId: string): ReelEntityLink[] => cache.get(reelId) ?? NO_LINKS;

const flush = async () => {
  timer = null;
  const ids = Array.from(pending);
  pending = new Set();
  if (ids.length === 0) return;
  try {
    const { data, error } = await supabase.rpc("reels_public_links", { _reel_ids: ids } as never);
    if (error) throw error;
    const next = new Map<string, ReelEntityLink[]>();
    for (const row of ((data as any[]) ?? [])) {
      const link: ReelEntityLink = {
        reel_id: row.reel_id,
        kind: row.kind,
        entity_id: row.entity_id,
        label: row.label ?? "",
        slug: row.slug ?? null,
        subtitle: row.subtitle ?? null,
      };
      next.set(link.reel_id, [...(next.get(link.reel_id) ?? []), link]);
    }
    // ids with no live link resolve to an empty list so we never re-request.
    for (const id of ids) cache.set(id, next.get(id) ?? []);
    emit();
  } catch {
    /* links are contextual sugar — playback must never depend on them */
  }
};

/** Resolve live links for these reels in a single debounced request. */
export const primeReelLinks = (reelIds: string[]): void => {
  const missing = reelIds.filter((id) => id && !cache.has(id) && !pending.has(id));
  if (missing.length === 0) return;
  missing.forEach((id) => pending.add(id));
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 60);
};

/* ------------------------------------------------------- reverse surfaces */

/** Approved reels attached to a business / deal / event / story. */
export const fetchEntityReels = async (
  kind: ReelEntityKind,
  entityId: string,
  limit = 8,
): Promise<PublicReel[]> => {
  const { data, error } = await supabase.rpc("reels_for_entity", {
    _kind: kind,
    _entity_id: entityId,
    _limit: limit,
  } as never);
  if (error) throw error;
  return ((data as any[]) ?? []).map((row) => ({
    ...row,
    hashtags: row.hashtags ?? [],
    source_type: row.source_type === "youtube" ? "youtube" : "upload",
  })) as PublicReel[];
};

/* -------------------------------------------------------- creator pickers */

export interface LinkableEntity {
  id: string;
  label: string;
  slug: string | null;
  subtitle: string | null;
}

export interface LinkableEntities {
  businesses: LinkableEntity[];
  deals: LinkableEntity[];
  events: LinkableEntity[];
  news: LinkableEntity[];
}

const EMPTY_LINKABLE: LinkableEntities = { businesses: [], deals: [], events: [], news: [] };

/**
 * Entities the signed-in user is actually authorized to link. The server is the
 * only source of this list — an id that is not returned here will also be
 * rejected on save.
 */
export const fetchLinkableEntities = async (): Promise<LinkableEntities> => {
  const { data, error } = await supabase.rpc("reels_linkable_entities", {} as never);
  if (error) throw error;
  const raw = (data ?? {}) as any;
  return {
    businesses: raw.businesses ?? [],
    deals: raw.deals ?? [],
    events: raw.events ?? [],
    news: raw.news ?? [],
  };
};

export { EMPTY_LINKABLE };
