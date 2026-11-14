import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccountSaveStore } from "@/lib/saves/store";
import { mapSavedItem, newestSavedFirst, saveKey, listSavedModule, type SaveTarget } from "@/lib/saves/service";
import { MODULES } from "@/lib/discovery/types";
import { composeHighlights } from "@/lib/discovery/ranking";
import { mapDiscoveryItem } from "@/lib/discovery/service";
import SavedCollection from "@/components/saves/SavedCollection";
import AccountSaveButton from "@/components/saves/AccountSaveButton";
const mock = vi.hoisted(() => ({user: null as {id: string} | null, rpc: vi.fn()}));
vi.mock("@/hooks/useAuth", () => ({useAuth: () => ({user: mock.user, loading: false})}));
vi.mock("@/integrations/supabase/client", () => ({supabase: {rpc: (...args: unknown[]) => ({abortSignal: () => mock.rpc(...args), then: (resolve: (value: unknown) => void) => mock.rpc(...args).then(resolve)})}}));
const target: SaveTarget = {module: "directory", id: "real-id"};
afterEach(() => {cleanup(); vi.useRealTimers();});
beforeEach(() => {mock.user = null; mock.rpc.mockReset();});
function deferred<T>() {let resolve: (value: T) => void = () => {}; const promise = new Promise<T>(r => {resolve = r;}); return {promise, resolve};}
function ui(element: React.ReactNode) {return render(<QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}><MemoryRouter>{element}</MemoryRouter></QueryClientProvider>);}
it("all eight adapters map canonical stable entities without private data", () => {
  for (const module of MODULES) {
    const item = mapSavedItem(module, {id: "id-123", savedAt: "2026-11-01", availability: "available", details: {id: "id-123", slug: "canonical-slug", title: "Title", name: "Business", category: "community", owner_email: "private"}});
    expect(item.module).toBe(module); expect(item.id).toBe("id-123");
    expect(item.href).toBe(mapDiscoveryItem(module, {id: "id-123", slug: "canonical-slug", title: "Title", name: "Business", category: "community"}).href);
    expect(JSON.stringify(item)).not.toContain("owner_email");
  }
});
it("unavailable and gated rows discard even accidentally supplied private title/media/href", () => {
  for (const availability of ["unavailable", "gated"]) {
    const item = mapSavedItem("marketplace", {id: "id", savedAt: "2026-11-01", availability, details: {title: "PRIVATE", image: "secret", href: "/private"}});
    expect(item.title).toBeNull(); expect(item.href).toBeNull(); expect(item.image).toBeNull(); expect(item.summary).toBeNull();
  }
});
it("exact saved totals are not page lengths", async () => {
  mock.rpc.mockResolvedValue({data: {total: 90, unavailableCount: 4, gatedCount: 0, gated: false, items: [{id: "id", savedAt: "2026-11-01", availability: "unavailable"}]}, error: null});
  const page = await listSavedModule("jobs"); expect(page.total).toBe(90); expect(page.items).toHaveLength(1); expect(page.hasMore).toBe(true);
});
it("batched visible state has no per-card requests and chunks hard cap", async () => {
  vi.useFakeTimers(); const read = vi.fn(async (_targets: SaveTarget[]) => new Map<string, boolean>()); const store = new AccountSaveStore(read); store.setUser("user");
  for (let i = 0; i < 205; i++) store.prime({module: "jobs", id: String(i)});
  await vi.advanceTimersByTimeAsync(40); expect(read).toHaveBeenCalledTimes(2); expect(read.mock.calls[0]?.[0]).toHaveLength(200); expect(read.mock.calls[1]?.[0]).toHaveLength(5);
});
it("optimistic explicit set prevents double-click inversion and reconciles success", async () => {
  const pending = deferred<boolean>(); const write = vi.fn(() => pending.promise); const store = new AccountSaveStore(undefined, write); store.setUser("user");
  const request = store.set(target, true, false); expect(store.get(target).saved).toBe(true); expect(store.get(target).pending).toBe(true);
  await store.set(target, false); expect(write).toHaveBeenCalledTimes(1);
  pending.resolve(true); await request; expect(store.get(target)).toMatchObject({saved: true, pending: false});
});
it("failed optimistic writes roll back exactly", async () => {
  const store = new AccountSaveStore(undefined, async () => {throw new Error("denied");}); store.setUser("user");
  await expect(store.set(target, false, true)).rejects.toThrow(); expect(store.get(target)).toMatchObject({saved: true, pending: false});
});
it("auth change clears private state and isolates a slow previous-user mutation", async () => {
  const pending = deferred<boolean>(); const store = new AccountSaveStore(undefined, () => pending.promise); store.setUser("old");
  const request = store.set(target, true, false); store.setUser("new"); pending.resolve(true); await request;
  expect(store.get(target).saved).toBeUndefined(); expect(store.getForUser(target, "old").saved).toBeUndefined();
});
it("slow state read cannot overwrite a completed mutation", async () => {
  const pending = deferred<Map<string, boolean>>(); const store = new AccountSaveStore(() => pending.promise, async () => true); store.setUser("user"); store.prime(target);
  const request = store.flush(); await store.set(target, true, false); pending.resolve(new Map([[saveKey(target), false]])); await request;
  expect(store.get(target).saved).toBe(true);
});
it("failed batch can be retried without losing other known targets", async () => {
  vi.useFakeTimers(); const read = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValue(new Map([[saveKey(target), true]])); const store = new AccountSaveStore(read); store.setUser("user"); store.prime(target);
  await vi.advanceTimersByTimeAsync(40); expect(store.get(target).saved).toBeUndefined(); expect(store.get(target).error).toBeTruthy();
  store.retry(target); await vi.advanceTimersByTimeAsync(40); expect(store.get(target).saved).toBe(true);
});
it("signed-out controls require sign-in and never fake a save", () => {
  ui(<AccountSaveButton target={target} title="Real business"/>);
  expect(screen.getByRole("link", {name: "Sign in to save Real business"})).toHaveAttribute("href", "/auth?redirect=%2Fdashboard%2Fsaved"); expect(mock.rpc).not.toHaveBeenCalled();
});
it("signed-out saved collection makes no private reads", () => {
  ui(<SavedCollection/>); expect(screen.getByText("Sign in to view your private saved items.")).toBeInTheDocument(); expect(mock.rpc).not.toHaveBeenCalled();
});
it("all nine real tabs, exact counts and partial error retry preserve successful rows", async () => {
  mock.user = {id: "viewer"}; let fail = true;
  mock.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name === "saved_state_v1") return {data: [], error: null};
    if (args._module === "news" && fail) return {data: null, error: {message: "network"}};
    return {data: {total: args._module === "directory" ? 1 : 0, unavailableCount: 0, gatedCount: 0, gated: args._module === "marketplace", items: args._module === "directory" ? [{id: "real", savedAt: "2026-11-01", availability: "available", details: {id: "real", slug: "real-business", name: "Real saved business"}}] : []}, error: null};
  });
  ui(<SavedCollection/>);
  expect(await screen.findByText("Real saved business")).toBeInTheDocument(); expect(screen.getAllByRole("tab")).toHaveLength(9);
  expect(screen.getByRole("link", {name: "Open"})).toHaveAttribute("href", "/directory/real-business");
  expect(screen.getByRole("tab", {name: "Directory (1)"})).toBeInTheDocument();
  fail = false; fireEvent.click(screen.getByRole("button", {name: "Retry News"}));
  await waitFor(() => expect(screen.queryByRole("button", {name: "Retry News"})).not.toBeInTheDocument());
  expect(screen.getByText("Real saved business")).toBeInTheDocument();
});
it("newest ordering is stable across module/id ties", () => {
  const rows = [mapSavedItem("jobs", {id: "b", savedAt: "2026-01-01"}), mapSavedItem("directory", {id: "a", savedAt: "2026-01-01"}), mapSavedItem("tv", {id: "c", savedAt: "2026-11-01"})];
  expect(rows.sort(newestSavedFirst).map(saveKey)).toEqual(["tv:c", "directory:a", "jobs:b"]);
});
it("ranking is identical regardless of attached private save state", () => {
  const items = MODULES.map(module => mapDiscoveryItem(module, {id: module, title: "Public", name: "Public"}));
  expect(composeHighlights(items).map(x => x.href)).toEqual(composeHighlights(items.map(x => ({...x, saved: true}))).map(x => x.href));
});
