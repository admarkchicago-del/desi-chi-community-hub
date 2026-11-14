import { supabase } from "@/integrations/supabase/client";

export type InquiryStatus = "new" | "read" | "replied" | "closed" | "spam";
export type InquiryType = "general" | "availability" | "quote" | "service";

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  general: "General question",
  availability: "Is it still available?",
  quote: "Request a price / quote",
  service: "Service request",
};

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: "New",
  read: "Read",
  replied: "Replied",
  closed: "Closed",
  spam: "Spam",
};

export interface SellerInquiry {
  id: string;
  listing_id: string;
  listing_title_snapshot: string | null;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  message: string;
  inquiry_type: InquiryType;
  status: InquiryStatus;
  source: string;
  business_id: string | null;
  seller_read_at: string | null;
  seller_replied_at: string | null;
  created_at: string;
}

export interface CreateInquiryInput {
  listingId: string;
  name: string;
  email: string;
  message: string;
  phone?: string;
  inquiryType?: InquiryType;
  source?: string;
}

/** Server-authoritative inquiry submission. The seller, business and listing
 *  attribution are derived in the database — never sent by the client. */
export async function createInquiry(input: CreateInquiryInput): Promise<{ ok: boolean; error?: string; inquiryId?: string }> {
  const { data, error } = await supabase.rpc("marketplace_create_inquiry", {
    _listing_id: input.listingId,
    _name: input.name,
    _email: input.email,
    _message: input.message,
    _phone: input.phone || null,
    _inquiry_type: input.inquiryType || "general",
    _source: input.source || "listing_detail",
  });
  if (error) return { ok: false, error: error.message };
  const res = (data ?? {}) as { ok?: boolean; error?: string; inquiry_id?: string };
  return res.ok
    ? { ok: true, inquiryId: res.inquiry_id }
    : { ok: false, error: res.error || "We could not send your message. Please try again." };
}

export async function setInquiryStatus(inquiryId: string, status: InquiryStatus) {
  const { error } = await supabase.rpc("marketplace_set_inquiry_status", {
    _inquiry_id: inquiryId,
    _status: status,
  });
  if (error) throw new Error(error.message);
}

export async function reportListing(listingId: string, reason: string, details?: string, reporterEmail?: string) {
  const { data, error } = await supabase.rpc("marketplace_report_listing", {
    _listing_id: listingId,
    _reason: reason,
    _details: details || null,
    _reporter_email: reporterEmail || null,
  });
  if (error) return { ok: false, error: error.message };
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  return res.ok ? { ok: true } : { ok: false, error: res.error || "Could not submit the report." };
}
