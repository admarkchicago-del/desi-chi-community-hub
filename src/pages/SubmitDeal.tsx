import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tag, ArrowLeft, Sparkles, Check, Save } from "lucide-react";
import { DEAL_TYPES } from "@/lib/deals/taxonomy";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useOwnerBusinesses } from "@/hooks/useOwnerBusinesses";
import { dealsSaveDraft, dealsSubmit, fetchDealCategories } from "@/lib/deals/api";
import DealImageUploader from "@/components/deals/DealImageUploader";

const SubmitDeal = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { businesses, loading: bizLoading } = useOwnerBusinesses();
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);
  const [step, setStep] = useState(1);
  const [dealId, setDealId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [form, setForm] = useState({
    business_id: "", title: "", description: "", category_slug: "",
    deal_type: "percent", discount_label: "", coupon_code: "",
    original_price: "", price: "", starts_at: "", ends_at: "", terms: "",
  });
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    fetchDealCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!form.business_id && businesses.length === 1) set("business_id", businesses[0].id);
  }, [businesses]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedBiz = useMemo(
    () => businesses.find((b) => b.id === form.business_id),
    [businesses, form.business_id],
  );

  const toCents = (v: string) => {
    const n = Number(String(v).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && v.trim() !== "" ? Math.round(n * 100) : null;
  };

  const payload = () => ({
    business_id: form.business_id,
    title: form.title.trim(),
    description: form.description.trim(),
    category_slug: form.category_slug,
    deal_type: form.deal_type,
    discount_label: form.discount_label.trim(),
    coupon_code: form.coupon_code.trim() || undefined,
    original_price_cents: toCents(form.original_price),
    price_cents: toCents(form.price),
    starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
    ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    terms: form.terms.trim() || undefined,
  });

  const saveDraft = async (silent = false) => {
    if (!form.business_id) { toast.error("Select the business this deal belongs to"); return null; }
    setSaving(true);
    try {
      const id = await dealsSaveDraft(dealId, payload());
      setDealId(id);
      if (!silent) toast.success("Draft saved");
      return id;
    } catch (e: any) {
      toast.error(e.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    if (!imageUrl) { toast.error("Add a deal photo before submitting"); return; }
    const id = await saveDraft(true);
    if (!id) return;
    setSaving(true);
    try {
      await dealsSubmit(id);
      toast.success("Deal submitted for review.");
      navigate("/merchant/deals");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const gate = !authLoading && !user;
  const noBusiness = !!user && !bizLoading && businesses.length === 0;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-6">
        <Link to="/deals" className="text-sm text-muted-foreground inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to deals
        </Link>
        <h1 className="text-3xl md:text-4xl font-bold mt-3">Post a deal</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Deals are published under your DesiHerald business listing. Save a draft any time — submitted deals are reviewed by our team before they go live.
        </p>
      </section>

      <section className="container grid lg:grid-cols-[1fr_360px] gap-8 pb-12">
        <div className="rounded-2xl border border-border/60 bg-card p-6 md:p-8 space-y-6">
          {gate ? (
            <div className="text-center py-10">
              <p className="text-sm">Sign in with your business account to post a deal.</p>
              <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
            </div>
          ) : noBusiness ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-sm">Deals are posted by a listed business.</p>
              <p className="text-xs text-muted-foreground">
                Add or claim your business in the DesiHerald Directory, then come back to post deals.
              </p>
              <div className="flex justify-center gap-2">
                <Button asChild><Link to="/directory/list">List your business</Link></Button>
                <Button asChild variant="outline"><Link to="/directory">Claim a listing</Link></Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 1 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>1</span>
                Business
                <span className="h-px flex-1 bg-border" />
                <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 2 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>2</span>
                Deal
                <span className="h-px flex-1 bg-border" />
                <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 3 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>3</span>
                Review
              </div>

              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <Label>Business *</Label>
                    <Select value={form.business_id} onValueChange={(v) => set("business_id", v)}>
                      <SelectTrigger><SelectValue placeholder={bizLoading ? "Loading…" : "Select your business"} /></SelectTrigger>
                      <SelectContent>
                        {businesses.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}{b.city ? ` · ${b.city}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      Only businesses you own or have an approved claim for are listed. Location comes from the business listing.
                    </p>
                  </div>
                  <div>
                    <Label>Category *</Label>
                    <Select value={form.category_slug} onValueChange={(v) => set("category_slug", v)}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="pt-2 flex justify-end">
                    <Button onClick={() => setStep(2)} disabled={!form.business_id || !form.category_slug}>
                      Next: Deal details
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <Label>Deal title *</Label>
                    <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Family Biryani Feast — 40% Off" />
                  </div>
                  <div>
                    <Label>Description *</Label>
                    <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={4} placeholder="What's included, who's it for, what makes it great…" />
                  </div>
                  <div>
                    <Label>Deal photo *</Label>
                    <DealImageUploader
                      businessId={form.business_id}
                      dealId={dealId}
                      imageUrl={imageUrl}
                      ensureDealId={() => saveDraft(true)}
                      onChange={setImageUrl}
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Deal type *</Label>
                      <Select value={form.deal_type} onValueChange={(v) => set("deal_type", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{DEAL_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Discount label *</Label>
                      <Input value={form.discount_label} onChange={(e) => set("discount_label", e.target.value)} placeholder="40% OFF, BOGO, $15 OFF" />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Original price (optional)</Label>
                      <Input value={form.original_price} onChange={(e) => set("original_price", e.target.value)} placeholder="100.00" />
                    </div>
                    <div>
                      <Label>Deal price (optional)</Label>
                      <Input value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="60.00" />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Starts on</Label>
                      <Input type="date" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
                    </div>
                    <div>
                      <Label>Ends on *</Label>
                      <Input type="date" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Promo code (optional)</Label>
                      <Input value={form.coupon_code} onChange={(e) => set("coupon_code", e.target.value)} placeholder="SPICE40" />
                    </div>
                  </div>
                  <div>
                    <Label>Terms & conditions</Label>
                    <Textarea value={form.terms} onChange={(e) => set("terms", e.target.value)} rows={3} placeholder="Dine-in only, max 1 per table…" />
                  </div>
                  <div className="pt-2 flex flex-wrap justify-between gap-2">
                    <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                    <div className="flex gap-2">
                      <Button variant="outline" disabled={saving} onClick={() => saveDraft()}>
                        <Save className="h-4 w-4" /> Save draft
                      </Button>
                      <Button onClick={() => setStep(3)}>Next: Review</Button>
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border/60 bg-muted/30 overflow-hidden">
                    {imageUrl && <ResolvedMedia privatePreview module="deals" src={imageUrl} alt="Deal photo" className="h-40 w-full object-contain" />}
                    <div className="p-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-primary">{form.discount_label || "Discount"}</div>
                      <h3 className="text-lg font-bold mt-1">{form.title || "Deal title"}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {selectedBiz?.name}{selectedBiz?.city ? ` · ${selectedBiz.city}` : ""}
                      </p>
                      <p className="text-sm mt-3 line-clamp-3">{form.description}</p>
                    </div>
                  </div>
                  {!imageUrl && (
                    <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      A deal photo is required before you can submit. Go back to step 2 to add one.
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    By submitting, you confirm you have the right to publish this deal on behalf of this business.
                    Deals are reviewed by our team before they appear publicly.
                  </p>
                  <div className="flex flex-wrap justify-between gap-2">
                    <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                    <div className="flex gap-2">
                      <Button variant="outline" disabled={saving} onClick={() => saveDraft()}>
                        <Save className="h-4 w-4" /> Save draft
                      </Button>
                      <Button variant="hero" disabled={saving} onClick={submit}>
                        <Check className="h-4 w-4" /> Submit for review
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" />
              <h3 className="font-bold">Tips for a great deal</h3>
            </div>
            <ul className="mt-3 text-sm text-muted-foreground space-y-2 list-disc pl-5">
              <li>Lead with the savings — "40% Off" beats "Spring sale".</li>
              <li>Be specific about what's included.</li>
              <li>List clear redemption terms.</li>
              <li>Give the deal a realistic end date.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2"><Tag className="h-4 w-4 text-primary" /><h3 className="font-bold">How review works</h3></div>
            <ol className="mt-3 text-sm text-muted-foreground space-y-2 list-decimal pl-5">
              <li>Save a draft and edit it as often as you like.</li>
              <li>Submit when it's ready — the deal moves to review.</li>
              <li>Our team approves or sends it back with a reason.</li>
              <li>Approved deals publish and expire automatically on the end date.</li>
            </ol>
          </div>
        </aside>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default SubmitDeal;
