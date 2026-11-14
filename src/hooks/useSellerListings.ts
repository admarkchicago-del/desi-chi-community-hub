import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { fetchSellerListings, type SellerListing } from "@/lib/marketplace/listings";
import type { MarketplaceStatus } from "@/lib/marketplace/status";

/** Live seller workspace data. Ownership is enforced server-side by RLS. */
export function useSellerListings() {
  const { user, loading: authLoading } = useAuth();
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setListings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setListings(await fetchSellerListings(user.id));
    } catch (e: any) {
      setError(e?.message || "Could not load your listings.");
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: listings.length };
    for (const l of listings) c[l.status] = (c[l.status] || 0) + 1;
    return c;
  }, [listings]);

  const totals = useMemo(
    () =>
      listings.reduce(
        (a, l) => ({
          views: a.views + (l.views_count || 0),
          saves: a.saves + (l.saves_count || 0),
          inquiries: a.inquiries + (l.inquiry_count || 0),
          contacts:
            a.contacts + (l.phone_clicks || 0) + (l.whatsapp_clicks || 0) + (l.email_clicks || 0),
        }),
        { views: 0, saves: 0, inquiries: 0, contacts: 0 },
      ),
    [listings],
  );

  const byStatus = useCallback(
    (status: MarketplaceStatus | "all") =>
      status === "all" ? listings : listings.filter((l) => l.status === status),
    [listings],
  );

  return { user, authLoading, listings, loading, error, reload: load, counts, totals, byStatus };
}
