import { supabase } from "@/integrations/supabase/client";
import type { MarketplaceStatus } from "./status";

/**
 * Seller workspace data access (M2).
 *
 * Every write here goes through the seller-owned column set only. Status,
 * featured placement, moderation and counter columns are owned by the
 * database (M1 authority layer) — attempting to write them is either ignored
 * by `classifieds_guard_protected` or rejected outright.
 */
export const SELLER_LISTING_COLUMNS =
  "id,seller_id,title,description,price_cents,currency,category,subcategory,category_id,subcategory_id,condition,listing_type,state,city,neighborhood,zip,location_mode,images,tags,is_featured,is_urgent,is_negotiable,status,views_count,contact_phone,contact_whatsapp,contact_email,created_at,updated_at,featured_tier,business_id,phone_clicks,whatsapp_clicks,email_clicks,inquiry_count,saves_count,expires_at,expired_at,renewed_at,renewal_count,submitted_at,published_at,moderated_at,moderation_reason";


export interface SellerListing {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  price_cents: number | null;
  currency: string;
  category: string;
  subcategory: string | null;
  /** Canonical M3 taxonomy references — authoritative for search and browse. */
  category_id: string | null;
  subcategory_id: string | null;
  condition: string | null;
  listing_type: string;
  state: string | null;
  city: string | null;
  neighborhood: string | null;
  zip: string | null;
  location_mode: "fixed" | "service_area" | "remote";

  images: any;
  tags: string[] | null;
  is_featured: boolean;
  is_urgent: boolean;
  is_negotiable: boolean;
  status: MarketplaceStatus;
  views_count: number;
  contact_phone: string | null;
  contact_whatsapp: string | null;
  contact_email: string | null;
  created_at: string;
  updated_at: string;
  featured_tier: string;
  business_id: string | null;
  phone_clicks: number;
  whatsapp_clicks: number;
  email_clicks: number;
  inquiry_count: number;
  saves_count: number;
  expires_at: string | null;
  /** M6 lifecycle: system-owned, seller cannot write these. */
  expired_at: string | null;
  renewed_at: string | null;
  renewal_count: number;
  submitted_at: string | null;
  published_at: string | null;
  moderated_at: string | null;
  moderation_reason: string | null;
}

/** Fields the database treats as material — editing them on a live listing re-opens moderation. */
export const MATERIAL_FIELDS = [
  "title",
  "description",
  "category",
  "subcategory",
  "category_id",
  "subcategory_id",
  "listing_type",
  "condition",
  "images",
  "business_id",
  "contact_phone",
  "contact_whatsapp",
  "contact_email",
] as const;

export type ListingDraftInput = {
  title: string;
  description: string | null;
  category: string;
  subcategory: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  listing_type: string;
  condition: string | null;
  price_cents: number | null;
  is_negotiable: boolean;
  is_urgent: boolean;
  city: string | null;
  neighborhood: string | null;
  state: string | null;
  zip: string | null;
  location_mode: "fixed" | "service_area" | "remote";
  contact_phone: string | null;
  contact_whatsapp: string | null;
  contact_email: string | null;
  /** Legacy mirror only. Canonical photos live in `marketplace_listing_media` (M6). */
  images?: { url: string }[];
  tags: string[];
  business_id: string | null;
};


export async function fetchSellerListings(userId: string) {
  const { data, error } = await supabase
    .from("classifieds_listings")
    .select(SELLER_LISTING_COLUMNS)
    .eq("seller_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data || []) as unknown as SellerListing[];
}

export async function fetchSellerListing(id: string) {
  const { data, error } = await supabase
    .from("classifieds_listings")
    .select(SELLER_LISTING_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as SellerListing) || null;
}

export async function createListing(
  input: ListingDraftInput,
  opts: { submit: boolean; sellerId: string },
) {
  const { data, error } = await supabase
    .from("classifieds_listings")
    // seller_id satisfies the RLS WITH CHECK; the DB trigger re-asserts it server-side.
    .insert({ ...input, seller_id: opts.sellerId, status: opts.submit ? "pending" : "draft" } as any)
    .select("id,status")
    .single();
  if (error) throw error;
  return data as { id: string; status: MarketplaceStatus };
}


export async function updateListing(
  id: string,
  input: Partial<ListingDraftInput>,
  opts?: { status?: MarketplaceStatus },
) {
  const patch: Record<string, any> = { ...input, updated_at: new Date().toISOString() };
  if (opts?.status) patch.status = opts.status;
  const { data, error } = await supabase
    .from("classifieds_listings")
    .update(patch as any)
    .eq("id", id)
    .select("id,status")
    .single();
  if (error) throw error;
  return data as { id: string; status: MarketplaceStatus };
}

/** Seller-driven status change. Allowed transitions are enforced by the DB trigger. */
export async function setListingStatus(id: string, status: MarketplaceStatus) {
  const { data, error } = await supabase
    .from("classifieds_listings")
    .update({ status, updated_at: new Date().toISOString() } as any)
    .eq("id", id)
    .select("id,status")
    .single();
  if (error) throw error;
  return data as { id: string; status: MarketplaceStatus };
}

/** Hard delete — the DB only permits this for drafts. */
export async function deleteDraft(id: string) {
  const { error } = await supabase.from("classifieds_listings").delete().eq("id", id);
  if (error) throw error;
}
