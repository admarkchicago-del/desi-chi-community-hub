import { usePublicMediaAsset } from "@/lib/media/usePublicMediaAsset";
import type { MediaModule, MediaRole } from "@/lib/media/policy";
import { useEffect } from "react";
import { assetId, deliveryUrl } from "@/lib/media/client";
import { SHARE_FALLBACK, safeLegacyUrl } from "@/lib/media/policy";
import { absoluteUrl } from "./indexRules";

type Meta = {
  title: string;
  description?: string;
  canonicalPath?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
  noindex?: boolean;
  /** Absolute or root-relative image used for og:image / twitter:image. */
  image?: string | null;
  /** Open Graph object type, e.g. "article" or "video.other". Defaults to "website". */
  type?: string;
  imageAlt?: string;
  media?: { module: MediaModule; recordId?: string | null; role: MediaRole };
};

const setTag = (selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) => {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
  return el;
};

const meta = (attr: "name" | "property", key: string, content: string) =>
  setTag(`meta[${attr}="${key}"]`, () => {
    const m = document.createElement("meta");
    m.setAttribute(attr, key);
    return m;
  }, (el) => el.setAttribute("content", content));

/**
 * Minimal, dependency-free head manager for public pages.
 * Sets title, description, canonical, robots, Open Graph/Twitter + JSON-LD.
 * Canonical and og:url always point at the page's own clean URL.
 */
export function useDocumentMeta({ title, description, canonicalPath, jsonLd, noindex, image, type, imageAlt, media }: Meta) {
  const approvedImage = usePublicMediaAsset(media?.module, media?.recordId, media?.role, "social_share");
  useEffect(() => {
    document.title = title;

    const url = absoluteUrl(canonicalPath ?? window.location.pathname);

    if (description) {
      meta("name", "description", description);
      meta("property", "og:description", description);
      meta("name", "twitter:description", description);
    }
    meta("property", "og:title", title);
    meta("name", "twitter:title", title);
    meta("property", "og:url", url);
    meta("property", "og:type", type ?? "website");
    meta("name", "twitter:card", "summary_large_image");

    const id = assetId(image);
    const safe = approvedImage || (media ? safeLegacyUrl(image) : id ? deliveryUrl(id,"social_share") : safeLegacyUrl(image));
    const chosen = safe && !safe.includes("/object/sign/") && !safe.includes("token=") ? safe : SHARE_FALLBACK;
    const abs = chosen.startsWith("http") ? chosen : absoluteUrl(chosen);
    meta("property", "og:image", abs);
    meta("name", "twitter:image", abs);
    meta("property", "og:image:width", "1200");
    meta("property", "og:image:height", "630");
    const extension = chosen.split(/[?#]/, 1)[0].match(/\.(png|jpe?g|webp)$/i)?.[1].toLowerCase();
    const imageType = chosen === safe && (approvedImage || (!media && id))
      ? "image/png"
      : extension === "png" ? "image/png"
      : extension === "jpg" || extension === "jpeg" ? "image/jpeg"
      : extension === "webp" ? "image/webp" : null;
    if (imageType) {
      meta("property", "og:image:type", imageType);
    } else {
      document.head.querySelectorAll('meta[property="og:image:type"]').forEach(tag => tag.remove());
    }
    meta("property", "og:image:alt", imageAlt || "DesiHerald — The South Asian Community Network");
    meta("name", "twitter:image:alt", imageAlt || "DesiHerald — The South Asian Community Network");

    setTag('link[rel="canonical"]', () => {
      const l = document.createElement("link");
      l.setAttribute("rel", "canonical");
      return l;
    }, (el) => el.setAttribute("href", url));

    const robots = document.head.querySelector('meta[name="robots"]');
    if (noindex) {
      meta("name", "robots", "noindex,follow");
    } else if (robots) {
      robots.remove();
    }

    const scriptId = "page-json-ld";
    document.getElementById(scriptId)?.remove();
    if (jsonLd) {
      const s = document.createElement("script");
      s.type = "application/ld+json";
      s.id = scriptId;
      s.text = JSON.stringify(jsonLd);
      document.head.appendChild(s);
    }

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [approvedImage, media?.module, media?.recordId, title, description, canonicalPath, noindex, image, type, imageAlt, JSON.stringify(jsonLd ?? null)]);
}

export default useDocumentMeta;
