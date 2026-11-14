import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { eventErrorMessage } from "@/lib/events/workflow";

export interface OrganizerProfile {
  id: string;
  slug: string;
  name: string;
  bio: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  social_links: any;
  avatar_url: string | null;
  verified: boolean;
  is_active: boolean;
  business_id: string | null;
  business_name: string | null;
  source: "personal" | "business";
  event_count: number;
}

export interface EligibleBusiness {
  id: string;
  name: string;
  logo: string | null;
  city: string | null;
  state: string | null;
  already_linked: boolean;
}

export interface OrganizerEvent {
  id: string;
  slug: string;
  title: string;
  category: string;
  starts_at: string;
  ends_at: string | null;
  city: string | null;
  state: string | null;
  location: string | null;
  cover_image: string | null;
  status: string;
  moderation_status: string;
  correction_notes: string | null;
  rejection_reason: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  view_count: number;
  organizer_id: string | null;
  organizer_name: string | null;
  external_url: string | null;
  is_test: boolean;
}

/** Organizer identities the signed-in user controls (personal + business). */
export function useMyOrganizers() {
  const { user } = useAuth();
  const [organizers, setOrganizers] = useState<OrganizerProfile[]>([]);
  const [businesses, setBusinesses] = useState<EligibleBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setOrganizers([]);
      setBusinesses([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [orgRes, bizRes] = await Promise.all([
        supabase.rpc("events_my_organizers"),
        supabase.rpc("events_eligible_businesses"),
      ]);
      if (orgRes.error) throw orgRes.error;
      if (bizRes.error) throw bizRes.error;
      setOrganizers((orgRes.data ?? []) as unknown as OrganizerProfile[]);
      setBusinesses((bizRes.data ?? []) as unknown as EligibleBusiness[]);
    } catch (err) {
      setOrganizers([]);
      setBusinesses([]);
      setError(eventErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  return { organizers, businesses, loading, error, refetch: load, hasOrganizer: organizers.length > 0 };
}

/** Every event the signed-in user can manage, in any state. */
export function useMyEvents() {
  const { user } = useAuth();
  const [events, setEvents] = useState<OrganizerEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: dbError } = await supabase.rpc("events_my_events");
      if (dbError) throw dbError;
      setEvents((data ?? []) as unknown as OrganizerEvent[]);
    } catch (err) {
      setEvents([]);
      setError(eventErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  return { events, loading, error, refetch: load };
}

export async function upsertOrganizer(input: {
  organizer_id?: string | null;
  business_id?: string | null;
  name?: string;
  bio?: string;
  email?: string;
  phone?: string;
  website?: string;
  avatar_url?: string;
  social_links?: Record<string, string>;
}) {
  const { data, error } = await supabase.rpc("events_upsert_organizer", {
    _organizer_id: input.organizer_id ?? null,
    _business_id: input.business_id ?? null,
    _name: input.name ?? null,
    _bio: input.bio ?? null,
    _email: input.email ?? null,
    _phone: input.phone ?? null,
    _website: input.website ?? null,
    _avatar_url: input.avatar_url ?? null,
    _social_links: (input.social_links ?? {}) as any,
  });
  if (error) throw error;
  return data as unknown as string;
}
