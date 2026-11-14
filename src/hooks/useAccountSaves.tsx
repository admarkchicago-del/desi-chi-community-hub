import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient, useQueries, useInfiniteQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { accountSaveStore } from "@/lib/saves/store";
import { listSavedModule, SAVES_VERSION, type SaveTarget } from "@/lib/saves/service";
import { MODULES } from "@/lib/discovery/types";
import type { HomeModule } from "@/lib/home/discovery";
export function useAccountSavesBoot() {
  const {user} = useAuth(); const client = useQueryClient();
  useEffect(() => {
    accountSaveStore.setUser(user?.id ?? null);
    void client.cancelQueries({predicate: q => q.queryKey[0] === "account-saves"});
    client.removeQueries({predicate: q => q.queryKey[0] === "account-saves" && q.queryKey[2] !== user?.id});
  }, [user?.id, client]);
  useEffect(() => {
    const changed = (event: Event) => {const target = (event as CustomEvent<SaveTarget & {origin?: string}>).detail; if (target && target.origin !== "unified") accountSaveStore.invalidate(target); void client.invalidateQueries({predicate: q => q.queryKey[0] === "account-saves" || /saved|interaction/i.test(String(q.queryKey[0]))});};
    window.addEventListener("account-saves-changed", changed);
    return () => window.removeEventListener("account-saves-changed", changed);
  }, [client]);
}
export function useAccountSave(target: SaveTarget) {
  const {user, loading} = useAuth();
  const state = useSyncExternalStore(accountSaveStore.subscribe, () => accountSaveStore.getForUser(target, user?.id ?? null));
  useEffect(() => {accountSaveStore.setUser(user?.id ?? null); accountSaveStore.prime({module: target.module, id: target.id});}, [target.module, target.id, user?.id]);
  return {...state, signedIn: !!user, authLoading: loading, set: (saved: boolean, known?: boolean) => accountSaveStore.set(target, saved, known), retry: () => accountSaveStore.retry(target)};
}
export function useSavedSummaries() {
  const {user} = useAuth();
  const queries = useQueries({queries: MODULES.map(module => ({queryKey: ["account-saves", SAVES_VERSION, user?.id, module, "summary"], queryFn: ({signal}: {signal: AbortSignal}) => listSavedModule(module, 0, signal), enabled: !!user, retry: false, staleTime: 15_000}))});
  return MODULES.map((module, i) => ({module, query: queries[i]}));
}
export function useSavedPages(module: HomeModule) {
  const {user} = useAuth();
  return useInfiniteQuery({queryKey: ["account-saves", SAVES_VERSION, user?.id, module, "pages"], initialPageParam: 0,
    queryFn: ({signal, pageParam}) => listSavedModule(module, pageParam, signal), enabled: !!user, retry: false, staleTime: 15_000,
    getNextPageParam: (page, pages) => page.hasMore ? pages.reduce((n, p) => n + p.items.length, 0) : undefined});
}
