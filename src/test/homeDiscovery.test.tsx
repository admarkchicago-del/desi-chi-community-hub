import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UserLocationProvider, useUserLocation, ALL_LOCATIONS } from "@/hooks/useUserLocation";
import { fetchHomeModule, homeBrowseHref, homeScope, homeQueryKey, knownDate } from "@/lib/home/discovery";
import { useHomeDiscovery } from "@/hooks/useHomeDiscovery";
import { toJobModel } from "@/lib/jobs/api";
import { timeSince } from "@/lib/jobsFormat";

const api = vi.hoisted(() => ({ directory: vi.fn(), marketplace: vi.fn(), gate: vi.fn(), events: vi.fn(), jobs: vi.fn(), deals: vi.fn(), news: vi.fn(), reels: vi.fn(), tv: vi.fn(), rpc: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), ilike: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc, from: api.from } }));
vi.mock("@/hooks/useDirectorySearch", () => ({ fetchDirectoryResults: api.directory }));
vi.mock("@/lib/marketplace/search", () => ({ searchMarketplace: api.marketplace, searchToParams: (p: Record<string,string>) => new URLSearchParams(Object.entries(p).filter(([,v]) => Boolean(v))) }));
vi.mock("@/lib/marketplace/launch", () => ({ fetchMarketplaceLaunchStatus: api.gate }));
vi.mock("@/lib/events/search", () => ({ searchEvents: api.events, eventsSearchToParams: (p: Record<string,string>) => new URLSearchParams(Object.entries(p).filter(([k,v]) => ["city", "state"].includes(k) && Boolean(v))) }));
vi.mock("@/lib/jobs/api", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/jobs/api")>(), searchJobs: api.jobs }));
vi.mock("@/lib/deals/search", () => ({ searchDeals: api.deals, dealSearchHref: (p: Record<string,string>) => `/deals/search?${new URLSearchParams(Object.entries(p).filter(([,v]) => Boolean(v)))}` }));
vi.mock("@/lib/news/public", () => ({ newsDiscovery: { search: api.news }, newsArticlePath: (r: {category:string;slug:string}) => `/news/${r.category}/${r.slug}` }));
vi.mock("@/lib/reels/api", () => ({ reelsApi: { feed: api.reels }, reelHref: (r: {id:string;slug?:string}) => `/reels/${r.slug || r.id}` }));
vi.mock("@/lib/videos/api", () => ({ videosApi: { page: api.tv }, videoHref: (r: {id:string;slug?:string}) => `/videos/${r.slug || r.id}` }));
const chicago = { city: "Chicago", state: "IL", citySlug: "chicago", label: "Chicago, IL" };
const la = { city: "Los Angeles", state: "CA", citySlug: "los-angeles", label: "Los Angeles, CA" };
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  api.from.mockReturnValue({ select: api.select }); api.select.mockReturnValue({ eq: api.eq }); api.eq.mockReturnValue({ ilike: api.ilike });
});

describe("Home public adapters", () => {
  it("sends geography before Directory limiting and preserves stable entity destination", async () => {
    api.directory.mockResolvedValue([{ id: "biz-1", slug: "real-biz", name: "Real business" }]);
    const r = await fetchHomeModule("directory", chicago);
    expect(api.directory).toHaveBeenCalledWith(expect.objectContaining({ city: "Chicago", state: "IL" }), 0, 4);
    expect(r).toMatchObject({ kind: "ready", items: [{ id: "biz-1", href: "/directory/real-biz" }] });
  });
  it("requests upcoming eligible Events without silent virtual fallback for a city", async () => {
    api.events.mockResolvedValue({ rows: [] });
    expect(await fetchHomeModule("events", la)).toEqual({ kind: "ready", items: [] });
    expect(api.events).toHaveBeenCalledWith({ city: "Los Angeles", state: "CA", when: "upcoming", includeVirtual: false, pageSize: 4 });
  });
  it("uses live Deals search and never substitutes a slug for stable id", async () => {
    api.deals.mockResolvedValue({ results: [{ id: "deal-uuid", slug: "offer", title: "Offer" }] });
    expect(await fetchHomeModule("deals", chicago)).toMatchObject({ items: [{ id: "deal-uuid", href: "/deals/offer" }] });
    expect(api.deals).toHaveBeenCalledWith({ city: "Chicago", state: "IL", pageSize: 4 });
  });
  it("does not reveal internal Marketplace supply even to a staff viewer", async () => {
    api.gate.mockResolvedValue({ state: "internal_testing", public_enabled: false, viewer_is_staff: true });
    expect(await fetchHomeModule("marketplace", chicago)).toMatchObject({ kind: "gated" });
    expect(api.marketplace).not.toHaveBeenCalled();
    expect(api.gate).toHaveBeenCalledWith({ throwOnError: true });
  });
  it("propagates gate failures instead of reporting opening soon", async () => {
    api.gate.mockRejectedValueOnce(new Error("Network failure"));
    await expect(fetchHomeModule("marketplace", chicago)).rejects.toThrow("Network failure");
  });
  it("uses public Marketplace id destinations only when enabled", async () => {
    api.gate.mockResolvedValue({ public_enabled: true });
    api.marketplace.mockResolvedValue({ rows: [{ id: "listing-uuid", title: "Listing", location_mode: "remote" }] });
    expect(await fetchHomeModule("marketplace", la)).toMatchObject({ items: [{ id: "listing-uuid", href: "/marketplace/listing/listing-uuid", location: "Online / remote" }] });
  });
  it("queries News by registered city slug and preserves article category", async () => {
    api.news.mockResolvedValue([{ id: "news-1", slug: "story", category: "culture", title: "Story" }]);
    expect(await fetchHomeModule("news", la)).toMatchObject({ items: [{ id: "news-1", href: "/news/culture/story" }] });
    expect(api.news).toHaveBeenCalledWith({ city: "los-angeles", state: "CA", sort: "latest", limit: 4 });
  });
  it("uses Reel record identity and filters its public feed on the server", async () => {
    api.reels.mockResolvedValue({ reels: [{ id: "reel-uuid", slug: "reel-story", title: "Reel" }] });
    expect(await fetchHomeModule("reels", chicago)).toMatchObject({ items: [{ id: "reel-uuid", href: "/reels/reel-story" }] });
    expect(api.reels).toHaveBeenCalledWith({ city: "Chicago", state: "IL", limit: 6 });
  });
  it("TV uses record id, never provider id, and is explicitly nonlocal", async () => {
    api.tv.mockResolvedValue([{ id: "video-uuid", title: "Video", external_video_id: "youtube-id" }]);
    expect(await fetchHomeModule("tv", chicago)).toMatchObject({ items: [{ id: "video-uuid", href: "/videos/video-uuid" }] });
    expect(homeScope("tv", chicago)).toBe("Across the community");
    expect(homeBrowseHref("tv", chicago)).toBe("/videos");
  });
  it("Jobs uses supported location search and unknown posted dates remain unknown", async () => {
    api.jobs.mockResolvedValue({ jobs: [{ id: "job-uuid", slug: "chef", title: "Chef", postedAt: "" }] });
    expect(await fetchHomeModule("jobs", chicago)).toMatchObject({ items: [{ id: "job-uuid", href: "/jobs/chef", date: null }] });
    expect(api.jobs).toHaveBeenCalledWith({ city: "Chicago", state: "IL", publicDiscovery: true, limit: 4 });
    expect(toJobModel({ id: "j", title: "Chef" }).postedAt).toBe("");
    expect(knownDate(null)).toBeNull();
    expect(timeSince("")).toBe("");
  });
  it("preserves actual supported browse grammar, not undefined params", () => {
    expect(homeBrowseHref("reels", ALL_LOCATIONS)).toBe("/reels");
    expect(homeBrowseHref("reels", chicago)).toBe("/reels?city=Chicago&state=IL");
    expect(homeBrowseHref("jobs", chicago)).toBe("/jobs/search?city=Chicago&state=IL&discovery=1");
    expect(homeBrowseHref("news", la)).toBe("/news/search?city=los-angeles&state=CA");
    expect(homeBrowseHref("directory", chicago)).toBe("/directory?state=IL&city=Chicago");
    expect(homeQueryKey("directory", chicago)).not.toEqual(homeQueryKey("directory", la));
  });
});
describe("Home locality hardening", () => {
  it("state-only California sends exact CA, never a Chicago-matching text predicate", async () => {
    api.jobs.mockResolvedValue({ jobs: [] });
    const california = { city: "all", state: "CA", label: "California" };
    await fetchHomeModule("jobs", california);
    expect(api.jobs).toHaveBeenCalledWith({ city: undefined, state: "CA", publicDiscovery: true, limit: 4 });
    expect(homeBrowseHref("jobs", california)).toBe("/jobs/search?state=CA&discovery=1");
  });
  it("distinguishes same-name cities in different states in reads and destinations", async () => {
    api.jobs.mockResolvedValue({ jobs: [] });
    const il = { city: "Springfield", state: "IL", label: "Springfield, IL" };
    const ma = { ...il, state: "MA", label: "Springfield, MA" };
    await fetchHomeModule("jobs", il); await fetchHomeModule("jobs", ma);
    expect(api.jobs).toHaveBeenNthCalledWith(1, { city: "Springfield", state: "IL", publicDiscovery: true, limit: 4 });
    expect(api.jobs).toHaveBeenNthCalledWith(2, { city: "Springfield", state: "MA", publicDiscovery: true, limit: 4 });
    expect(homeBrowseHref("jobs", ma)).toBe("/jobs/search?city=Springfield&state=MA&discovery=1");
  });
  it("resolves persisted Chicago/IL without citySlug and uses one registered identity for read and browse", async () => {
    localStorage.setItem("desiherald.location.v1", JSON.stringify({ city: "Chicago", state: "IL", label: "Chicago, IL" }));
    api.ilike.mockResolvedValue({ data: [{ name: "Chicago", state: "IL", slug: "registered-chicago-il" }], error: null });
    api.news.mockResolvedValue([]);
    const client = new QueryClient();
    const { result } = renderHook(() => useHomeDiscovery("news"), { wrapper: ({ children }) => <QueryClientProvider client={client}><UserLocationProvider>{children}</UserLocationProvider></QueryClientProvider> });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.eq).toHaveBeenCalledWith("state", "IL");
    expect(api.ilike).toHaveBeenCalledWith("name", "Chicago");
    expect(api.news).toHaveBeenCalledWith({ city: "registered-chicago-il", state: "IL", sort: "latest", limit: 4 });
    expect(result.current.data).toEqual({ kind: "ready", items: [], browseHref: "/news/search?city=registered-chicago-il&state=IL" });
  });
  it("unresolved saved city is a recoverable location state, not request error or broad fallback", async () => {
    api.ilike.mockResolvedValue({ data: [], error: null });
    expect(await fetchHomeModule("news", { city: "Unknown", state: "IL", label: "Unknown, IL" })).toMatchObject({ kind: "location" });
    expect(api.news).not.toHaveBeenCalled();
  });
});
function setupHook(module: "directory" | "events") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}><UserLocationProvider>{children}</UserLocationProvider></QueryClientProvider>;
  return renderHook(() => ({ query: useHomeDiscovery(module), location: useUserLocation() }), { wrapper });
}
describe("Home state and response isolation", () => {
  it("a rejected request differs from successful empty and Retry recovers", async () => {
    api.events.mockRejectedValueOnce(new Error("Rejected request")).mockResolvedValue({ rows: [] });
    const { result } = setupHook("events");
    await waitFor(() => expect(result.current.query.isError).toBe(true));
    expect(result.current.query.data).toBeUndefined();
    await act(async () => { await result.current.query.refetch(); });
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.query.data).toEqual({ kind: "ready", items: [] });
  });
  it("slow previous-city responses never appear under the newly selected city", async () => {
    let chicagoResolve: (value: unknown[]) => void = () => {};
    let laResolve: (value: unknown[]) => void = () => {};
    api.directory.mockImplementation((q: {city:string}) => q.city === "Chicago" ? new Promise(resolve => { chicagoResolve = resolve; }) : q.city === "Los Angeles" ? new Promise(resolve => { laResolve = resolve; }) : Promise.resolve([]));
    const { result } = setupHook("directory");
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    act(() => result.current.location.setLocation(chicago));
    await waitFor(() => expect(api.directory).toHaveBeenCalledWith(expect.objectContaining({ city: "Chicago" }), 0, 4));
    act(() => result.current.location.setLocation(la));
    expect(result.current.query.data).toBeUndefined();
    await act(async () => { chicagoResolve([{ id: "old", name: "Chicago record", slug: "old" }]); });
    expect(result.current.location.location.city).toBe("Los Angeles");
    expect(result.current.query.data).toBeUndefined();
    await act(async () => { laResolve([{ id: "new", name: "LA record", slug: "new" }]); });
    await waitFor(() => expect(result.current.query.data).toMatchObject({ items: [{ id: "new" }] }));
    act(() => result.current.location.clearLocation());
    await waitFor(() => expect(result.current.query.data).toEqual({ kind: "ready", items: [] }));
  });
});
