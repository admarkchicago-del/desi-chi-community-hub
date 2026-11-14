import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const OWNER_BUSINESS_COLUMNS =
  "id, owner_id, name, slug, category, subcategory, description, address, city, neighborhood, state, zip, phone, website, email, cover_image, logo, gallery, hours, social_links, price_range, plan, plan_expires_at, featured, verified, status, rating, reviews_count, geocode_status, geocoded_at, formatted_address, latitude, longitude, primary_category_id, created_at, updated_at";

export interface OwnerBusiness {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  category: string;
  status: string;
  verified: boolean;
  featured: boolean;
  plan: string;
  rating: number | null;
  reviews_count: number | null;
  [k: string]: any;
}

export interface OwnerClaim {
  id: string;
  business_id: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  business_name?: string | null;
  verification_request_reason?: string | null;
  verification_requested_at?: string | null;
  decision_reason?: string | null;
}

/**
 * Resolves businesses for the *authenticated* user only.
 * Ownership is never taken from the client — RLS ("owners view own") scopes the
 * query server-side; the explicit owner_id filter is just an index hint.
 */
export function useOwnerBusinesses() {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<OwnerBusiness[]>([]);
  const [claims, setClaims] = useState<OwnerClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setBusinesses([]);
      setClaims([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [bRes, cRes] = await Promise.all([
      supabase
        .from("businesses")
        .select(OWNER_BUSINESS_COLUMNS)
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("business_claims")
        .select("id, business_id, status, created_at, reviewed_at, verification_request_reason, verification_requested_at, decision_reason, businesses(name)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    if (bRes.error) setError(bRes.error.message);
    setBusinesses(((bRes.data as any[]) || []) as OwnerBusiness[]);
    setClaims(
      ((cRes.data as any[]) || []).map((c) => ({
        id: c.id,
        business_id: c.business_id,
        status: c.status,
        created_at: c.created_at,
        reviewed_at: c.reviewed_at,
        business_name: c.businesses?.name ?? null,
        verification_request_reason: c.verification_request_reason ?? null,
        verification_requested_at: c.verification_requested_at ?? null,
        decision_reason: c.decision_reason ?? null,
      })),
    );
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const patchLocal = useCallback((id: string, patch: Record<string, any>) => {
    setBusinesses((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  return { user, businesses, claims, loading, error, reload: load, patchLocal };
}
