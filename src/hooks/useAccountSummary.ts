import { useQueries } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { ACCOUNT_MODULES, fetchAccountModuleSummary } from "@/lib/account/summary";

/** Independent owner-only reads. No previous-user placeholders or aggregate failure. */
export function useAccountSummary() {
  const { user } = useAuth();
  const queries = useQueries({
    queries: ACCOUNT_MODULES.map((module) => ({
      queryKey: ["account-hub-module", user?.id ?? "signed-out", module],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchAccountModuleSummary(module, signal),
      enabled: !!user,
      staleTime: 60_000,
      retry: 1,
    })),
  });
  return Object.fromEntries(ACCOUNT_MODULES.map((module, i) => [module, queries[i]])) as Record<(typeof ACCOUNT_MODULES)[number], (typeof queries)[number]>;
}
export type AccountModuleQuery = ReturnType<typeof useAccountSummary>["events"];
