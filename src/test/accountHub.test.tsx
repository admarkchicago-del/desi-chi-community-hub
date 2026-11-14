import { describe, it, expect, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { parseModuleSummary, totalOf, pendingOf, ACCOUNT_MODULES } from "@/lib/account/summary";
import { MY_POSTS_MODULES } from "@/lib/account/postModules";
import MyPosts from "@/pages/dashboard/MyPosts";

const state = vi.hoisted(() => ({ queries: {} as Record<string, unknown> }));
vi.mock("@/hooks/useAccountSummary", () => ({ useAccountSummary: () => state.queries }));
const valid = { version: "account-hub-module-v1", module: "reels", counts: { approved: 2, pending_review: 1 }, capabilities: {} };
describe("strict module account contract", () => {
  it("retains exact counts", () => {
    const s = parseModuleSummary(valid, "reels");
    expect(totalOf(s.counts)).toBe(3);
    expect(pendingOf(s.counts)).toBe(1);
  });
  it.each([null, {}, { ...valid, version: "account-hub-v1" }, { ...valid, module: "jobs" },
    { ...valid, counts: undefined }, { ...valid, counts: null }, { ...valid, counts: [] }, { ...valid, counts: 1 },
    ...[-1, 0.5, NaN, Infinity, "2"].map((n) => ({ ...valid, counts: { draft: n } })),
    { ...valid, capabilities: null }, { ...valid, capabilities: { unknown: true } }, { ...valid, extra: 1 },
  ])("rejects invalid payload %# rather than zero", (raw) => expect(() => parseModuleSummary(raw, "reels")).toThrow());
  it.each([
    ["events", {}], ["events", { isOrganizer: "false" }], ["jobs", { isEmployer: false }],
    ["jobs", { isEmployer: 0, jobApplications: 0 }], ["jobs", { isEmployer: false, jobApplications: -1 }],
    ["marketplace", {}], ["marketplace", { unreadInquiries: "0" }],
  ] as const)("rejects malformed %s capabilities", (module, capabilities) => {
    expect(() => parseModuleSummary({ ...valid, module, capabilities }, module)).toThrow();
  });
  it("accepts actual empty counts with required typed capabilities", () => {
    expect(parseModuleSummary({ ...valid, module: "events", counts: {}, capabilities: { isOrganizer: false } }, "events").counts).toEqual({});
  });
});

it("a failed Events card cannot suppress neighboring cards or invent setup state; Retry is local", () => {
  const retry = vi.fn();
  state.queries = Object.fromEntries(ACCOUNT_MODULES.map((module) => [module, {
    isSuccess: module !== "events", isPending: false, isError: module === "events",
    data: { ...valid, module }, refetch: retry,
  }]));
  render(<MemoryRouter><MyPosts /></MemoryRouter>);
  expect(screen.getAllByText("3 total")).toHaveLength(8);
  expect(screen.getAllByRole("link", { name: "Manage" })).toHaveLength(8);
  expect(screen.queryByText("Set up organizer profile")).toBeNull();
  expect(screen.getByText("Unavailable")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledOnce();
  cleanup();
});

it("My Posts preserves exact canonical handoffs", () => {
  expect(MY_POSTS_MODULES.map((m) => m.manage)).toEqual([
    "/dashboard/businesses", "/dashboard/marketplace", "/dashboard/news", "/dashboard/news", "/dashboard/reels",
    "/dashboard/videos", "/dashboard/events", "/dashboard/jobs", "/dashboard/deals",
  ]);
  expect(MY_POSTS_MODULES.some((m) => m.create.includes("#"))).toBe(false);
});
it("no mocks, inert search, aggregate RPC, or unscoped query keys remain", () => {
  expect(existsSync("src/data/dashboardMock.ts")).toBe(false);
  expect(execSync("rg -l 'data/dashboardMock\"' src || true").toString().trim()).toBe("");
  const h = readFileSync("src/components/layout/Header.tsx", "utf8");
  expect(h).not.toContain('"/dashboard/posts"');
  expect(h.match(/\/dashboard\/my-posts/g)?.length).toBe(2);
  expect(h).toContain('<SheetDescription className="sr-only">');
  expect(h).not.toContain("as any");
  expect(readFileSync("src/components/dashboard/DashboardLayout.tsx", "utf8")).not.toContain("Search your dashboard");
  const hook = readFileSync("src/hooks/useAccountSummary.ts", "utf8");
  expect(hook).toContain("useQueries");
  expect(hook).toContain('user?.id ?? "signed-out", module');
  expect(hook).not.toContain("placeholderData");
  expect(readFileSync("src/lib/account/summary.ts", "utf8")).not.toContain('rpc("account_hub_summary_v1"');
  const home = readFileSync("src/pages/dashboard/DashboardHome.tsx", "utf8");
  expect(home).toContain("q.isError");
  expect(home).toContain("ACCOUNT_MODULES.every((m) => summary[m].isSuccess)");
  expect(home).toContain("Partial availability — view My Posts");
});
