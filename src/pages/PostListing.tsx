import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Store, ArrowLeft } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import MediaUploadField from "@/components/media/MediaUploadField";
import { attachMedia } from "@/lib/media/client";
import { useAuth } from "@/hooks/useAuth";

const CATEGORIES = [
  "Restaurants",
  "Clothing & Fashion",
  "Groceries & Halal Meat",
  "Beauty & Salons",
  "Services",
  "Event Venues",
  "Health & Wellness",
  "Education",
  "Religious",
  "Other",
];

const PLANS = ["free", "featured", "premium"] as const;

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

const SAVED_LISTING_COLUMNS = "id,slug,cover_image,logo";
type SavedListing = { id: string; slug: string; cover_image: string | null; logo: string | null };

const PostListing = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [savedRecord, setSavedRecord] = useState<SavedListing | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    category: "",
    subcategory: "",
    description: "",
    address: "",
    city: "",
    neighborhood: "",
    state: "IL",
    zip: "",
    phone: "",
    email: "",
    website: "",
    cover_image: "",
    logo: "",
    plan: "free" as (typeof PLANS)[number],
    tags: "",
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth?redirect=/directory/new", { replace: true });
    }
  }, [user, authLoading, navigate]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    if (!form.name || !form.category) {
      return toast.error("Business name and category are required");
    }
    const slug = form.slug ? slugify(form.slug) : slugify(form.name);
    if (!slug) return toast.error("Please enter a valid name or slug");

    setSaving(true);
    try {
      const media = { cover_image: form.cover_image || null, logo: form.logo || null };
      let listing = savedRecord;
      if (!listing) {
        const { data, error } = await supabase.from("businesses").insert({
          owner_id: user.id,
          name: form.name,
          slug,
          category: form.category,
          subcategory: form.subcategory || null,
          description: form.description || null,
          address: form.address || null,
          city: form.city || null,
          neighborhood: form.neighborhood || null,
          state: form.state || null,
          zip: form.zip || null,
          phone: form.phone || null,
          email: form.email || null,
          website: form.website || null,
          ...media,
          plan: form.plan,
          tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
          status: "pending_review",
        }).select(SAVED_LISTING_COLUMNS).single();
        if (error) {
          toast.error(error.code === "23505" ? "That slug is already taken — try a different one." : error.message);
          return;
        }
        if (!data) return;
        listing = data;
        setSavedRecord(data);
      }

      await Promise.all([attachMedia(form.cover_image, listing.id), attachMedia(form.logo, listing.id)]);

      // Persist cleared or replaced references on the existing listing after attachment succeeds.
      const patch: Partial<typeof media> = {};
      const changedSlots = (["cover_image", "logo"] as const).filter(slot => media[slot] !== listing[slot]);
      if (changedSlots.length) {
        for (const slot of changedSlots) patch[slot] = media[slot];
        let update = supabase.from("businesses").update(patch).eq("id", listing.id);
        // Compare the saved values in the UPDATE so a concurrent replacement wins.
        for (const slot of changedSlots) {
          const previous = listing[slot];
          update = previous === null ? update.is(slot, null) : update.eq(slot, previous);
        }
        const { data, error } = await update.select(SAVED_LISTING_COLUMNS).maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) {
          const listingUrl = `/directory/${listing.slug}`;
          toast.error("This listing changed while you were retrying. Open the saved listing to see its current images.", {
            action: { label: "Open listing", onClick: () => navigate(listingUrl) },
          });
          return;
        }
        if (changedSlots.some(slot => data[slot] !== media[slot])) {
          throw new Error("The listing was saved, but the image changes could not be confirmed.");
        }
      }
      toast.success("Listing submitted! It will appear once approved.");
      navigate(`/directory/${listing.slug}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Listing saved; media attachment needs retry.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-8 md:py-12">
        <div className="max-w-3xl mx-auto">
          <Link to="/directory" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3">
            <ArrowLeft className="h-4 w-4" /> Back to directory
          </Link>
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary grid place-items-center">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-primary">List your business</span>
              <h1 className="text-2xl md:text-3xl font-bold text-secondary">Post a new listing</h1>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Your listing will be reviewed by our team before going live. You can edit details anytime from your account.
          </p>

          <form onSubmit={submit} className="bg-card border border-border/60 rounded-2xl p-6 space-y-6 shadow-soft">
            <section className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="name">Business name *</Label>
                <Input id="name" required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Usmania Restaurant" />
              </div>
              <div>
                <Label htmlFor="slug">URL slug</Label>
                <Input id="slug" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto from name" />
              </div>
              <div>
                <Label>Category *</Label>
                <Select value={form.category} onValueChange={(v) => set("category", v)}>
                  <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="subcategory">Subcategory</Label>
                <Input id="subcategory" value={form.subcategory} onChange={(e) => set("subcategory", e.target.value)} placeholder="e.g. Pakistani · Halal" />
              </div>
              <div>
                <Label>Plan</Label>
                <Select value={form.plan} onValueChange={(v) => set("plan", v as typeof form.plan)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free</SelectItem>
                    <SelectItem value="featured">Featured</SelectItem>
                    <SelectItem value="premium">Premium</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Tell customers about your business..." />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="tags">Tags (comma-separated)</Label>
                <Input id="tags" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="biryani, halal, catering" />
              </div>
            </section>

            <section>
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Location</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Label htmlFor="address">Street address</Label>
                  <Input id="address" value={form.address} onChange={(e) => set("address", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="city">City</Label>
                  <Input id="city" value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Chicago" />
                </div>
                <div>
                  <Label htmlFor="neighborhood">Neighborhood</Label>
                  <Input id="neighborhood" value={form.neighborhood} onChange={(e) => set("neighborhood", e.target.value)} placeholder="Devon Ave" />
                </div>
                <div>
                  <Label htmlFor="state">State</Label>
                  <Input id="state" value={form.state} onChange={(e) => set("state", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="zip">ZIP</Label>
                  <Input id="zip" value={form.zip} onChange={(e) => set("zip", e.target.value)} />
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Contact</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="website">Website</Label>
                  <Input id="website" type="url" value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" />
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">Media</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <MediaUploadField label="Upload cover photo" module="directory" role="cover" value={form.cover_image} onChange={v=>set("cover_image",v)} />
                </div>
                <div>
                  <MediaUploadField label="Upload logo" module="directory" role="logo" value={form.logo} onChange={v=>set("logo",v)} />
                </div>
              </div>
            </section>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => navigate("/directory")}>Cancel</Button>
              <Button type="submit" variant="hero" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Submit listing
              </Button>
            </div>
          </form>
        </div>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default PostListing;
