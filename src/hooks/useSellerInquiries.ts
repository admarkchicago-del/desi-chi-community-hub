import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { SellerInquiry, InquiryStatus } from "@/lib/marketplace/inquiries";

export function useSellerInquiries() {
  const { user } = useAuth();
  const [inquiries, setInquiries] = useState<SellerInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setInquiries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("marketplace_inquiries")
      .select(
        "id,listing_id,listing_title_snapshot,buyer_name,buyer_email,buyer_phone,message,inquiry_type,status,source,business_id,seller_read_at,seller_replied_at,created_at",
      )
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) setError(error.message);
    else {
      setError(null);
      setInquiries((data || []) as SellerInquiry[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: inquiries.length };
    for (const i of inquiries) c[i.status] = (c[i.status] || 0) + 1;
    return c as Record<InquiryStatus | "all", number>;
  }, [inquiries]);

  return { inquiries, loading, error, reload: load, counts };
}
