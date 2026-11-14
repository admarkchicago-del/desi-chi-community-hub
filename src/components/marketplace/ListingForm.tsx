import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Save, Send, Eye, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useOwnerBusinesses } from "@/hooks/useOwnerBusinesses";
import { useMarketplaceTaxonomy } from "@/hooks/useMarketplaceTaxonomy";

import {
  createListing, updateListing, type ListingDraftInput, type SellerListing,
} from "@/lib/marketplace/listings";
import type { MarketplaceStatus } from "@/lib/marketplace/status";
import ListingPreview from "./ListingPreview";
import ListingMediaManager from "./ListingMediaManager";

export const CATEGORIES = ["Jobs", "Rentals", "Vehicles", "Furniture", "Electronics", "Services", "Tuition / Classes", "Other"];
export const TYPES = [
  { v: "sale", l: "For Sale" },
  { v: "wanted", l: "Wanted" },
  { v: "job", l: "Job" },
  { v: "rental", l: "Rental" },
  { v: "service", l: "Service" },
  { v: "free", l: "Free" },
] as const;
export const CONDITIONS = [
  { v: "new", l: "New" },
  { v: "like_new", l: "Like New" },
  { v: "good", l: "Good" },
  { v: "fair", l: "Fair" },
  { v: "used", l: "Used" },
  { v: "for_parts", l: "For Parts" },
] as const;

const NONE = "__none__";

type FormState = {
  title: string; listing_type: string; category: string; subcategory: string;
  category_id: string; subcategory_id: string;
  condition: string; description: string; price: string; is_negotiable: boolean;
  is_urgent: boolean; city: string; neighborhood: string; state: string; zip: string;
  location_mode: "fixed" | "service_area" | "remote";
  contact_phone: string; contact_whatsapp: string; contact_email: string;
  image_url: string; tags: string; business_id: string;
};

function toForm(l?: SellerListing | null): FormState {
  const firstImage = Array.isArray(l?.images)
    ? (typeof l!.images[0] === "string" ? l!.images[0] : l!.images[0]?.url) ?? ""
    : "";
  return {
    title: l?.title ?? "",
    listing_type: l?.listing_type ?? "sale",
    category: l?.category ?? "",
    subcategory: l?.subcategory ?? "",
    category_id: l?.category_id ?? "",
    subcategory_id: l?.subcategory_id ?? "",
    condition: l?.condition ?? "",
    description: l?.description ?? "",
    price: l?.price_cents != null ? String(l.price_cents / 100) : "",
    is_negotiable: l?.is_negotiable ?? false,
    is_urgent: l?.is_urgent ?? false,
    city: l?.city ?? "",
    neighborhood: l?.neighborhood ?? "",
    state: l?.state ?? "",
    zip: l?.zip ?? "",
    location_mode: l?.location_mode ?? "fixed",
    contact_phone: l?.contact_phone ?? "",
    contact_whatsapp: l?.contact_whatsapp ?? "",
    contact_email: l?.contact_email ?? "",
    image_url: firstImage,
    tags: (l?.tags ?? []).join(", "),
    business_id: l?.business_id ?? "",
  };
}


interface Props {
  listing?: SellerListing | null;
  onSaved: (id: string, status: MarketplaceStatus) => void;
  /** Rendered above the sticky footer, e.g. a rejection banner. */
  banner?: React.ReactNode;
}

export default function ListingForm({ listing, onSaved, banner }: Props) {
  const { user } = useAuth();
  const { businesses } = useOwnerBusinesses();
  const { tree, childrenOf, bySlug } = useMarketplaceTaxonomy();
  const [form, setForm] = useState<FormState>(() => toForm(listing));
  const [saving, setSaving] = useState<null | "draft" | "submit">(null);
  const [preview, setPreview] = useState(false);

  const isEdit = !!listing;
  const isLive = listing?.status === "active" || listing?.status === "sold";
  const eligibleBusinesses = useMemo(
    () => businesses.filter((b) => b.status === "approved" || b.status === "published" || b.status === "active"),
    [businesses],
  );

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const selectedCategory = tree.find((c) => c.id === form.category_id);
  const subOptions = childrenOf(selectedCategory?.slug);

  const build = (): ListingDraftInput | null => {
    if (!form.title.trim()) { toast.error("Add a title"); return null; }
    if (!form.category_id) { toast.error("Pick a category"); return null; }
    const needsPlace = form.location_mode !== "remote";
    if (needsPlace && !form.city.trim() && !form.zip.trim()) {
      toast.error("Add a city or ZIP, or mark this listing as remote/online");
      return null;
    }
    const priceCents = form.price ? Math.round(parseFloat(form.price) * 100) : null;
    if (form.price && (priceCents == null || isNaN(priceCents))) { toast.error("Enter a valid price"); return null; }
    const sub = subOptions.find((s) => s.id === form.subcategory_id);
    const isRemote = form.location_mode === "remote";
    return {
      title: form.title.trim().slice(0, 140),
      description: form.description.trim() || null,
      category: selectedCategory?.name ?? form.category,
      subcategory: sub?.name ?? null,
      category_id: form.category_id,
      subcategory_id: form.subcategory_id || null,
      listing_type: form.listing_type,
      condition: form.condition || null,
      price_cents: priceCents,
      is_negotiable: form.is_negotiable,
      is_urgent: form.is_urgent,
      city: isRemote ? null : form.city.trim() || null,
      neighborhood: isRemote ? null : form.neighborhood.trim() || null,
      state: isRemote ? null : form.state.trim() || null,
      zip: isRemote ? null : form.zip.trim() || null,
      location_mode: form.location_mode,
      contact_phone: form.contact_phone.trim() || null,
      contact_whatsapp: form.contact_whatsapp.trim() || null,
      contact_email: form.contact_email.trim() || user?.email || null,
      // Photos are never written from the form: `classifieds_listings.images` is a
      // derived mirror of `marketplace_listing_media`, maintained by the DB trigger.
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      business_id: form.business_id || null,
    };
  };


  const save = async (mode: "draft" | "submit") => {
    const input = build();
    if (!input) return;
    setSaving(mode);
    try {
      if (isEdit) {
        const res = await updateListing(listing!.id, input, {
          status: mode === "submit" && listing!.status !== "active" && listing!.status !== "sold"
            ? "pending"
            : undefined,
        });
        toast.success(
          res.status === "pending" && listing!.status !== "pending"
            ? "Sent to our review team."
            : "Changes saved.",
        );
        onSaved(res.id, res.status);
      } else {
        const res = await createListing(input, { submit: mode === "submit", sellerId: user!.id });
        toast.success(mode === "submit" ? "Submitted for review — we'll publish it shortly." : "Draft saved.");
        onSaved(res.id, res.status);
      }
    } catch (e: any) {
      toast.error(e?.message || "Could not save this listing.");
    }
    setSaving(null);
  };

  if (preview) {
    return (
      <ListingPreview
        data={{ ...form, price_cents: form.price ? Math.round(parseFloat(form.price) * 100) : null }}
        onBack={() => setPreview(false)}
      />
    );
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); save("submit"); }}
      className="space-y-6 pb-24"
    >
      {banner}

      {isLive && (
        <div className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            This listing is public. Changing the title, description, category, photos, business link
            or contact details sends it back for a quick review before it goes live again.
          </span>
        </div>
      )}

      <section className="bg-card border border-border/60 rounded-2xl p-5 grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Label htmlFor="title">Title *</Label>
          <Input id="title" maxLength={140} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Brand new IKEA sofa — barely used" />
        </div>
        <div>
          <Label>Listing type *</Label>
          <Select value={form.listing_type} onValueChange={(v) => set("listing_type", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{TYPES.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Category *</Label>
          <Select
            value={form.category_id || undefined}
            onValueChange={(v) => setForm((f) => ({ ...f, category_id: v, subcategory_id: "" }))}
          >
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>{tree.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Subcategory</Label>
          <Select
            value={form.subcategory_id || NONE}
            onValueChange={(v) => set("subcategory_id", v === NONE ? "" : v)}
            disabled={subOptions.length === 0}
          >
            <SelectTrigger><SelectValue placeholder={subOptions.length ? "Optional" : "Pick a category first"} /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Not specified</SelectItem>
              {subOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Condition</Label>
          <Select value={form.condition || NONE} onValueChange={(v) => set("condition", v === NONE ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Not specified</SelectItem>
              {CONDITIONS.map((c) => <SelectItem key={c.v} value={c.v}>{c.l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="price">Price (USD)</Label>
          <Input id="price" type="number" min={0} step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="450" />
        </div>
        <div className="flex items-center gap-6 sm:col-span-2 pt-1">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={form.is_negotiable} onCheckedChange={(v) => set("is_negotiable", !!v)} /> Negotiable
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={form.is_urgent} onCheckedChange={(v) => set("is_urgent", !!v)} /> Mark as urgent
          </label>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe condition, dimensions, pickup details…" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="tags">Tags (comma-separated)</Label>
          <Input id="tags" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="sofa, ikea, furniture" />
        </div>
      </section>

      {isEdit ? (
        <ListingMediaManager listingId={listing!.id} />
      ) : (
        <section className="bg-card border border-border/60 rounded-2xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">Photos</h2>
          <p className="text-sm text-muted-foreground">
            Save this listing as a draft first — then you can add up to 8 photos, reorder them and pick a cover.
          </p>
        </section>
      )}

      <section className="bg-card border border-border/60 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Post as</h2>
        {eligibleBusinesses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Posting as an individual. Once you own a verified business in the directory you can post on its behalf.
          </p>
        ) : (
          <Select value={form.business_id || NONE} onValueChange={(v) => set("business_id", v === NONE ? "" : v)}>
            <SelectTrigger className="max-w-md"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Myself (individual seller)</SelectItem>
              {eligibleBusinesses.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </section>

      <section className="bg-card border border-border/60 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Location</h2>
        <div className="max-w-sm">
          <Label>Where is this available?</Label>
          <Select value={form.location_mode} onValueChange={(v) => set("location_mode", v as FormState["location_mode"])}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed">At a specific place</SelectItem>
              <SelectItem value="service_area">Across a service area</SelectItem>
              <SelectItem value="remote">Remote / online only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {form.location_mode !== "remote" && (
          <div className="grid sm:grid-cols-4 gap-4">
            <div><Label htmlFor="city">City</Label><Input id="city" value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
            <div><Label htmlFor="neighborhood">Neighborhood</Label><Input id="neighborhood" value={form.neighborhood} onChange={(e) => set("neighborhood", e.target.value)} /></div>
            <div><Label htmlFor="state">State</Label><Input id="state" maxLength={2} value={form.state} onChange={(e) => set("state", e.target.value.toUpperCase())} /></div>
            <div><Label htmlFor="zip">ZIP</Label><Input id="zip" maxLength={10} value={form.zip} onChange={(e) => set("zip", e.target.value)} /></div>
          </div>
        )}
      </section>


      <section className="bg-card border border-border/60 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Contact</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div><Label htmlFor="contact_phone">Phone</Label><Input id="contact_phone" value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} /></div>
          <div><Label htmlFor="contact_whatsapp">WhatsApp</Label><Input id="contact_whatsapp" value={form.contact_whatsapp} onChange={(e) => set("contact_whatsapp", e.target.value)} /></div>
          <div><Label htmlFor="contact_email">Email</Label><Input id="contact_email" type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} placeholder={user?.email || ""} /></div>
        </div>
      </section>

      <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 z-30 border-t border-border/60 bg-background/95 backdrop-blur">
        <div className="container flex items-center justify-end gap-2 py-3">
          <Button type="button" variant="ghost" onClick={() => setPreview(true)}>
            <Eye className="h-4 w-4 mr-1.5" /> Preview
          </Button>
          <Button type="button" variant="outline" disabled={!!saving} onClick={() => save("draft")}>
            {saving === "draft" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
            {isEdit ? "Save changes" : "Save draft"}
          </Button>
          {(!isEdit || !isLive) && (
            <Button type="submit" disabled={!!saving}>
              {saving === "submit" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}
              Submit for review
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
