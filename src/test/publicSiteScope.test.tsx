import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PublicSiteScale from "@/components/layout/PublicSiteScale";

afterEach(cleanup);
describe("public scale isolation", () => {
  it.each(["/", "/directory", "/marketplace/listing/fixture", "/news/community/fixture", "/reels/fixture", "/videos/fixture", "/events/fixture", "/jobs/fixture", "/deals/fixture"])("scopes discovery at %s", (path) => {
    const { container } = render(<MemoryRouter initialEntries={[path]}><PublicSiteScale><main /></PublicSiteScale></MemoryRouter>);
    expect(container.querySelector(".public-site")).not.toBeNull();
  });
  it.each(["/admin/media", "/dashboard", "/auth", "/directory/new", "/marketplace/new", "/news/submit", "/videos/submit", "/events/submit", "/jobs/post", "/deals/submit"])("excludes tools at %s", (path) => {
    const { container } = render(<MemoryRouter initialEntries={[path]}><PublicSiteScale><main /></PublicSiteScale></MemoryRouter>);
    expect(container.querySelector(".public-site")).toBeNull();
  });
});