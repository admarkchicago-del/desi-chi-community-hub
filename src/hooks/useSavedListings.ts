import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { setAccountSaved } from "@/lib/saves/service";
import { toast } from "sonner";
export function useSavedListings() {
  const {user} = useAuth(); const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false); const pending = useRef(new Set<string>()); const generation = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    if (!user) {setSavedIds(new Set()); setLoading(false); return;}
    setLoading(true);
    const {data, error} = await supabase.from("saved_listings").select("listing_id").eq("user_id", user.id);
    if (request !== generation.current) return;
    if (!error && data) setSavedIds(new Set(data.map(row => row.listing_id)));
    setLoading(false);
  }, [user]);
  useEffect(() => {const currentGeneration = generation; setSavedIds(new Set()); pending.current.clear(); void refresh(); const changed = () => void refresh(); window.addEventListener("account-saves-changed", changed); return () => {currentGeneration.current++; window.removeEventListener("account-saves-changed", changed);};}, [refresh]);
  const toggle = useCallback(async (listingId: string) => {
    if (!user) {toast.error("Sign in to save listings"); return;}
    if (loading || pending.current.has(listingId)) return;
    pending.current.add(listingId); const request = generation.current; const before = savedIds.has(listingId); const desired = !before;
    setSavedIds(prev => {const next = new Set(prev); if (desired) next.add(listingId); else next.delete(listingId); return next;});
    try {
      const truth = await setAccountSaved({module: "marketplace", id: listingId}, desired);
      if (request !== generation.current) return;
      setSavedIds(prev => {const next = new Set(prev); if (truth) next.add(listingId); else next.delete(listingId); return next;});
      window.dispatchEvent(new CustomEvent("account-saves-changed", {detail: {module: "marketplace", id: listingId}}));
    } catch {
      if (request === generation.current) {setSavedIds(prev => {const next = new Set(prev); if (before) next.add(listingId); else next.delete(listingId); return next;}); toast.error("Couldn’t update your bookmark.");}
    } finally {pending.current.delete(listingId);}
  }, [user, savedIds, loading]);
  return {savedIds, toggle, loading, refresh, isSaved: (id: string) => savedIds.has(id)};
}
