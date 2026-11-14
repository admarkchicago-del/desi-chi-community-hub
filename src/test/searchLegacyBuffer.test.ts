import { describe, it, expect, beforeEach, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn(async (..._a: unknown[]) => ({ error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));

import { trackClick, getStoredSearchEvents } from "@/lib/search/analytics";
import { flush, getClientId, cleanLegacySearchStorage } from "@/lib/search/sync";

const legacy = [{ type: "click", surface: "results_tab", section: "jobs", itemId: "jb-1", title: "Secret title", query: "private query", ts: 1 }];
const setGpc = (v: boolean) => Object.defineProperty(navigator, "globalPrivacyControl", { value: v, configurable: true });

describe("H5.1 legacy search buffers", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); invoke.mockClear(); setGpc(false); });

  it("strips title and query from loaded and pending legacy events before sending", async () => {
    localStorage.setItem("dh:search:events", JSON.stringify(legacy));
    localStorage.setItem("dh:search:events:pending", JSON.stringify(legacy));
    expect(getStoredSearchEvents()[0]).not.toHaveProperty("title");
    cleanLegacySearchStorage();
    expect(localStorage.getItem("dh:search:events:pending")).not.toMatch(/Secret|private/);
    await flush();
    const body = JSON.stringify(invoke.mock.calls);
    expect(invoke).toHaveBeenCalled();
    expect(body).not.toMatch(/Secret title|private query/);
  });

  it("client id is per-tab sessionStorage and the legacy persistent id is removed", () => {
    localStorage.setItem("dh:search:client-id", "old-persistent");
    cleanLegacySearchStorage();
    expect(localStorage.getItem("dh:search:client-id")).toBeNull();
    const id = getClientId();
    expect(sessionStorage.getItem("dh:search:client-id")).toBe(id);
    expect(id).not.toBe("old-persistent");
  });

  it("GPC opt-out: nothing is enqueued, queued data is cleared without sending", async () => {
    localStorage.setItem("dh:search:events:pending", JSON.stringify(legacy));
    setGpc(true);
    trackClick({ surface: "results_tab", section: "jobs", itemId: "jb-2", query: "x" });
    expect(localStorage.getItem("dh:search:events")).toBeNull();
    await flush();
    expect(invoke).not.toHaveBeenCalled();
    expect(localStorage.getItem("dh:search:events:pending")).toBeNull();
    setGpc(false);
  });
});
