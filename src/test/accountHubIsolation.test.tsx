import { it, expect, vi } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAccountSummary } from "@/hooks/useAccountSummary";
import { ACCOUNT_MODULES, type AccountModule } from "@/lib/account/summary";
const current = vi.hoisted(() => ({ id: "fixture-A" }));
const requests = vi.hoisted(() => [] as { module: string; signal?: AbortSignal; resolve: (v: unknown) => void }[]);
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: current.id } }) }));
vi.mock("@/lib/account/summary", async (original) => ({
  ...await original<typeof import("@/lib/account/summary")>(),
  fetchAccountModuleSummary: (module: string, signal?: AbortSignal) => new Promise(resolve => requests.push({ module, signal, resolve })),
}));
function Probe() {
  const q = useAccountSummary();
  return <div>{ACCOUNT_MODULES.map(m => <span key={m}>{m}:{q[m].isSuccess ? JSON.stringify(q[m].data.counts) : "unknown"}</span>)}</div>;
}
it("switching accounts never flashes prior counts; stale pending reads receive abort signals", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = () => <QueryClientProvider client={client}><Probe /></QueryClientProvider>;
  const view = render(wrap());
  await waitFor(() => expect(requests).toHaveLength(9));
  const completed = requests.find(r => r.module === "directory");
  completed?.resolve({ version: "account-hub-module-v1", module: "directory", counts: { published: 27 }, capabilities: {} });
  await screen.findByText('directory:{"published":27}');
  current.id = "fixture-B";
  view.rerender(wrap());
  expect(screen.queryByText('directory:{"published":27}')).toBeNull();
  await waitFor(() => expect(requests).toHaveLength(18));
  expect(requests.slice(0,9).filter(r => r.module !== "directory").every(r => r.signal?.aborted)).toBe(true);
  for (const r of requests.slice(0,9)) r.resolve({ version: "account-hub-module-v1", module: r.module as AccountModule, counts: { draft: 99 }, capabilities: {} });
  expect(screen.queryByText(/99/)).toBeNull();
  for (const r of requests.slice(9)) r.resolve({ version: "account-hub-module-v1", module: r.module as AccountModule, counts: {}, capabilities: {} });
  await screen.findByText('directory:{}');
  expect(client.getQueryData(["account-hub-module","fixture-B","directory"])).toMatchObject({ counts: {} });
  cleanup(); client.clear();
});
