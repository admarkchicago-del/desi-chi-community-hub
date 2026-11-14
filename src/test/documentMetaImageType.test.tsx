import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";

const approved = vi.hoisted(() => ({ url: null as string | null }));
vi.mock("@/lib/media/usePublicMediaAsset", () => ({ usePublicMediaAsset: () => approved.url }));

function Head({ image }: { image?: string }) {
  useDocumentMeta({ title: "Fixture", image, media: { module: "deals", recordId: "fixture", role: "cover" } });
  return null;
}
const typeTag = () => document.head.querySelector('meta[property="og:image:type"]');
afterEach(() => { cleanup(); approved.url = null; document.head.innerHTML = ""; });

describe("chosen sharing image MIME type", () => {
  it("pending media-asset uses the branded JPEG fallback", () => {
    render(<Head image="media-asset:90000000-0000-0000-0000-000000000001" />);
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toContain("/desiherald-share.jpg");
    expect(typeTag()).toHaveAttribute("content", "image/jpeg");
  });
  it.each([
    ["https://example.com/photo.PNG?size=1200#preview.webp", "image/png"],
    ["https://example.com/photo.webp#preview.jpg", "image/webp"],
    ["https://example.com/photo.jpg?size=1200", "image/jpeg"],
    ["https://example.com/photo.JPEG#preview", "image/jpeg"],
  ])("infers the clear legacy extension of %s", (image, expected) => {
    render(<Head image={image} />);
    expect(typeTag()).toHaveAttribute("content", expected);
  });
  it("omits type for an unknown extension despite query/hash image suffixes", () => {
    render(<Head image="https://example.com/photo.avif?format=.png#photo.jpg" />);
    expect(typeTag()).toBeNull();
  });
  it("navigation from a known type to an unknown type removes the stale tag", () => {
    const { rerender } = render(<Head image="https://example.com/photo.png" />);
    expect(typeTag()).toHaveAttribute("content", "image/png");
    rerender(<Head image="https://example.com/image" />);
    expect(typeTag()).toBeNull();
  });
  it("approved extensionless media-delivery social variant is PNG", () => {
    approved.url = "https://example.com/functions/v1/media-delivery?asset=fixture&variant=social_share";
    render(<Head image="https://example.com/legacy.jpg" />);
    expect(document.head.querySelector('meta[property="og:image"]')).toHaveAttribute("content", approved.url);
    expect(typeTag()).toHaveAttribute("content", "image/png");
  });
});