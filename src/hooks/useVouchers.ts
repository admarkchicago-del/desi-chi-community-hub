import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Voucher } from "@/lib/vouchers";

export type VoucherWithDeal = Voucher & {
  deal?: {
    id: string;
    title: string;
    slug: string;
    image: string | null;
    business_id: string | null;
    ends_at: string | null;
    discount_label: string | null;
  } | null;
};

export const useUserVouchers = () => {
  const { user } = useAuth();
  const [vouchers, setVouchers] = useState<VoucherWithDeal[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setVouchers([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("deal_vouchers")
      .select("*, deal:deals(id,title,slug,image,business_id,ends_at,discount_label)")
      .eq("user_id", user.id)
      .order("issued_at", { ascending: false });
    setVouchers((data as unknown as VoucherWithDeal[]) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  return { vouchers, loading, refresh };
};

export type MerchantDealRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  image: string | null;
  ends_at: string | null;
  view_count: number;
  click_count: number;
  claim_count: number;
  quantity_total: number | null;
  quantity_claimed: number;
  is_featured: boolean;
  is_sponsored: boolean;
};

export const useMerchantDeals = () => {
  const { user } = useAuth();
  const [deals, setDeals] = useState<MerchantDealRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setDeals([]); return; }
    setLoading(true);
    // Ownership is enforced server-side by RLS (canonical Directory business
    // ownership or approved claim); no client-side owner filter is trusted.
    const { data } = await supabase
      .from("deals")
      .select("id,title,slug,status,image,ends_at,view_count,click_count,claim_count,quantity_total,quantity_claimed,is_featured,is_sponsored,business_id,rejection_reason,submitted_at,starts_at,category_slug,discount_label")
      .order("created_at", { ascending: false });
    setDeals((data as unknown as MerchantDealRow[]) || []);
    setLoading(false);
  }, [user]);


  useEffect(() => { refresh(); }, [refresh]);

  return { deals, loading, refresh };
};

export const useDealVouchers = (dealId: string | null) => {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!dealId) { setVouchers([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from("deal_vouchers")
      .select("*")
      .eq("deal_id", dealId)
      .order("issued_at", { ascending: false });
    setVouchers((data as unknown as Voucher[]) || []);
    setLoading(false);
  }, [dealId]);

  useEffect(() => { refresh(); }, [refresh]);

  return { vouchers, loading, refresh };
};
