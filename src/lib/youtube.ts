// Pure helpers for parsing public YouTube URLs.
// Future YouTube Data API / oEmbed lookups should live alongside this file
// (e.g. `fetchYouTubeMetadata`) so callers have a single import surface.

export type YouTubeKind = "video" | "shorts" | "embed";

export interface YouTubeRef {
  id: string;
  kind: YouTubeKind;
  originalUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

const isValidId = (v: string | null | undefined): v is string =>
  !!v && ID_RE.test(v);

export const buildEmbedUrl = (id: string) => `https://www.youtube.com/embed/${id}`;
export const buildThumbnailUrl = (id: string) =>
  `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/**
 * Parses a public YouTube/Shorts URL into a normalized reference.
 * Returns `null` for anything we can't confidently identify.
 */
export const parseYouTubeUrl = (raw: string): YouTubeRef | null => {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;

  let id: string | null = null;
  let kind: YouTubeKind = "video";

  if (host === "youtu.be") {
    id = url.pathname.slice(1).split("/")[0] || null;
    kind = "video";
  } else {
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "shorts" && parts[1]) {
      id = parts[1];
      kind = "shorts";
    } else if (parts[0] === "embed" && parts[1]) {
      id = parts[1];
      kind = "embed";
    } else if (parts[0] === "watch" || url.pathname === "/watch") {
      id = url.searchParams.get("v");
      kind = "video";
    } else if (parts[0] === "v" && parts[1]) {
      // legacy /v/{id}
      id = parts[1];
      kind = "video";
    }
  }

  if (!isValidId(id)) return null;

  return {
    id,
    kind,
    originalUrl: trimmed,
    embedUrl: buildEmbedUrl(id),
    thumbnailUrl: buildThumbnailUrl(id),
  };
};
