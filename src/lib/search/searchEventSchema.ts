/**
 * Versioned schema for the search-events analytics payload.
 *
 * Lives in `src/lib/search/` because TS/Vite can import it directly. The
 * edge function imports the same constants/types via a parallel copy
 * (`supabase/functions/_shared/searchEventSchema.ts`) — keep both in sync
 * when bumping the version.
 *
 * Versioning rules:
 *   - Bump CURRENT_SEARCH_EVENT_SCHEMA_VERSION whenever the wire shape
 *     changes (add/remove/rename a field, change a type).
 *   - Add the new shape to `SUPPORTED_SCHEMA_VERSIONS`. The server should
 *     accept any supported version, the client always sends the current
 *     one. Drop versions only after the buffered events older than X days
 *     have drained.
 */

import { z } from "zod";

export const CURRENT_SEARCH_EVENT_SCHEMA_VERSION = 2 as const;
export const SUPPORTED_SCHEMA_VERSIONS = [1, 2] as const;

const SURFACE_VALUES = [
  "header_suggest",
  "hero_suggest",
  "results_strip",
  "results_tab",
  "recent_search",
  "home_highlights",
] as const;

const TYPE_VALUES = ["impression", "click"] as const;

/** A single event in the wire format. */
export const searchEventV1Schema = z.object({
  type: z.enum(TYPE_VALUES),
  surface: z.enum(SURFACE_VALUES),
  section: z.string().min(1).max(64),
  itemId: z.string().min(1).max(128),
  title: z.string().max(500).optional().nullable(),
  position: z.number().int().min(0).max(10_000).optional().nullable(),
  query: z.string().max(256).default(""),
  state: z.string().max(8).optional().nullable(),
  city: z.string().max(128).optional().nullable(),
  requestId: z.string().max(64).optional().nullable(),
  policyVersion: z.string().max(64).optional().nullable(),
  ts: z.number().int().positive().optional(),
});

export type SearchEventV1 = z.infer<typeof searchEventV1Schema>;

/** The envelope POSTed to the edge function. */
export const searchEventsEnvelopeSchema = z.object({
  schemaVersion: z
    .number()
    .int()
    .refine(
      (v) => (SUPPORTED_SCHEMA_VERSIONS as readonly number[]).includes(v),
      { message: "unsupported schemaVersion" },
    ),
  clientId: z.string().min(1).max(64).optional(),
  events: z.array(searchEventV1Schema).min(1).max(200),
});

export type SearchEventsEnvelope = z.infer<typeof searchEventsEnvelopeSchema>;
