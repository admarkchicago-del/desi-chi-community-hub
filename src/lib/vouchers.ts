import { supabase } from "@/integrations/supabase/client";
import QRCode from "qrcode";

export type Voucher = {
  id: string;
  deal_id: string;
  user_id: string;
  code: string;
  status: "issued" | "redeemed" | "expired" | "void";
  issued_at: string;
  expires_at: string | null;
  redeemed_at: string | null;
  redeemed_by: string | null;
  redemption_location: string | null;
  notes: string | null;
};

export const issueVoucher = async (dealId: string): Promise<Voucher> => {
  const { data, error } = await supabase.rpc("issue_deal_voucher", { _deal_id: dealId });
  if (error) throw error;
  return data as unknown as Voucher;
};

export const redeemVoucher = async (
  code: string,
  location?: string,
  notes?: string,
): Promise<Voucher> => {
  const { data, error } = await supabase.rpc("redeem_voucher", {
    _code: code,
    _location: location ?? null,
    _notes: notes ?? null,
  });
  if (error) throw error;
  return data as unknown as Voucher;
};

export const qrDataUrl = async (payload: string, size = 256): Promise<string> => {
  return QRCode.toDataURL(payload, {
    width: size,
    margin: 1,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
};

export const effectiveStatus = (v: Voucher): Voucher["status"] => {
  if (v.status === "issued" && v.expires_at && new Date(v.expires_at) < new Date()) return "expired";
  return v.status;
};

export const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
