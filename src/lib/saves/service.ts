import { supabase } from "@/integrations/supabase/client";
import type { HomeModule } from "@/lib/home/discovery";
import { mapDiscoveryItem, type PublicRow } from "@/lib/discovery/service";
export const SAVES_VERSION = "saves-h3.1";
export interface SaveTarget { module: HomeModule; id: string }
export interface UnifiedSavedItem extends SaveTarget {
  savedAt: string; availability: "available" | "unavailable" | "gated";
  href: string | null; title: string | null; summary: string | null; category: string | null;
  city: string | null; state: string | null; scope: "local" | "remote" | "national";
  image: string | null; unavailableReason: string | null; policyVersion: string;
}
export interface SavedModulePage {
  module: HomeModule; items: UnifiedSavedItem[]; total: number; unavailableCount: number;
  gatedCount: number; gated: boolean; hasMore: boolean; policyVersion: string;
}
export const saveKey = (target: SaveTarget) => `${target.module}:${target.id}`;
export function mapSavedItem(module: HomeModule, row: PublicRow): UnifiedSavedItem {
  const availability = row.availability === "available" && row.details && typeof row.details === "object" ? "available" : row.availability === "gated" ? "gated" : "unavailable";
  const item = availability === "available" ? mapDiscoveryItem(module, row.details as PublicRow) : null;
  return {module, id: String(row.id), savedAt: String(row.savedAt), availability,
    href: item?.href ?? null, title: item?.title ?? null, summary: item?.summary ?? null,
    category: item?.category ?? null, city: item?.city ?? null, state: item?.state ?? null,
    scope: item?.scope ?? "national", image: item?.image ?? null,
    unavailableReason: availability === "available" ? null : availability === "gated" ? "Marketplace is not open to public browsing. You can still remove this bookmark." : "This item is no longer publicly available.", policyVersion: SAVES_VERSION};
}
async function rpc<T>(name: "saved_list_v1" | "saved_set_v1" | "saved_state_v1", args: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const client = supabase as unknown as {rpc: (name: string, args: Record<string, unknown>) => import("@/lib/rpcCall").RpcCall};
  let call = client.rpc(name, args);
  if (signal) call = call.abortSignal(signal);
  const {data, error} = await call;
  if (error) throw new Error(error.message);
  return data as T;
}
export async function listSavedModule(module: HomeModule, offset = 0, signal?: AbortSignal): Promise<SavedModulePage> {
  const data = await rpc<{items: PublicRow[]; total: number; unavailableCount: number; gatedCount: number; gated: boolean}>("saved_list_v1", {_module: module, _limit: 24, _offset: offset}, signal);
  return {module, items: data.items.map(row => mapSavedItem(module, row)), total: data.total, unavailableCount: data.unavailableCount, gatedCount: data.gatedCount, gated: data.gated, hasMore: offset + data.items.length < data.total, policyVersion: SAVES_VERSION};
}
export function setAccountSaved(target: SaveTarget, saved: boolean): Promise<boolean> {
  return rpc<boolean>("saved_set_v1", {_module: target.module, _id: target.id, _saved: saved});
}
export async function readSavedState(targets: SaveTarget[], signal?: AbortSignal): Promise<Map<string, boolean>> {
  if (targets.length > 200) throw new Error("At most 200 save targets per batch.");
  const rows = await rpc<{module: HomeModule; entity_id: string; saved: boolean}[]>("saved_state_v1", {_targets: targets.map(t => ({module: t.module, entity_id: t.id}))}, signal);
  return new Map(rows.map(row => [saveKey({module: row.module, id: row.entity_id}), row.saved]));
}
export const newestSavedFirst = (a: UnifiedSavedItem, b: UnifiedSavedItem) => Date.parse(b.savedAt) - Date.parse(a.savedAt) || a.module.localeCompare(b.module) || a.id.localeCompare(b.id);
