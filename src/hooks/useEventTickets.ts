import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { buildMockTiersForEvent, TicketTier } from "@/data/eventTicketTiersMock";

export function useEventTiers(eventId?: string, isFreeFallback = true) {
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("event_ticket_tiers")
          .select("*")
          .eq("event_id", eventId)
          .eq("is_active", true)
          .order("sort_order", { ascending: true });
        if (error) throw error;
        if (!active) return;
        if (data && data.length > 0) {
          setTiers(data as unknown as TicketTier[]);
          setUsingMock(false);
        } else {
          setTiers(buildMockTiersForEvent(eventId, isFreeFallback));
          setUsingMock(true);
        }
      } catch {
        if (active) {
          setTiers(buildMockTiersForEvent(eventId, isFreeFallback));
          setUsingMock(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [eventId, isFreeFallback]);

  return { tiers, loading, usingMock };
}

export const generateTicketCode = () => {
  const part = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `DH-${part()}-${part()}-${part()}`;
};
