import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Heart, MapPin, Clock, Eye, Tag, Building2, BadgeCheck, Briefcase, Tag as TagIcon, Repeat, ShieldCheck, Flag, Share2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import Badge from "@/components/common/Badge";
import ContactSellerButtons from "@/components/marketplace/ContactSellerButtons";
import InquiryDialog from "@/components/marketplace/InquiryDialog";
import { reportListing } from "@/lib/marketplace/inquiries";


import SellerBadge from "@/components/marketplace/SellerBadge";
import SmartRecommendations from "@/components/marketplace/SmartRecommendations";
import { useSavedListings } from "@/hooks/useSavedListings";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { trackListingView, trackMarketplace } from "@/lib/analytics/marketplaceTrack";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import Breadcrumbs from "@/components/marketplace/Breadcrumbs";
import {
  listingPath, listingTitle, listingDescription, listingIndexable,
  listingJsonLd, breadcrumbJsonLd, categoryPath, type BreadcrumbCrumb,
} from "@/lib/seo/marketplaceSeo";


function formatPrice(cents: number | null, currency = "USD") {
  if (cents == null) return "Contact for price";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
}

export default function ClassifiedListing() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { user } = useAuth();
  const [listing, setListing] = useState<any>(null);
  const [seller, setSeller] = useState<any>(null);
  const [business, setBusiness] = useState<any>(null);
  const [taxonomy, setTaxonomy] = useState<{ catName: string | null; catSlug: string | null; subName: string | null }>({ catName: null, catSlug: null, subName: null });
  const [activeImg, setActiveImg] = useState(0);
  const [loading, setLoading] = useState(true);
  const { savedIds, toggle } = useSavedListings();
  const { push } = useRecentlyViewed();

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      // Single gated authority (M10.2): the raw listing table is no longer
      // readable by the public, so visibility, pilot scope, test-inventory
      // exclusion and seller-field redaction all happen server-side.
      const { data } = await supabase.rpc("marketplace_get_public_listing", { _id: id });
      const payload = data as any;
      if (!payload) {
        setListing(null);
        setSeller(null);
        setBusiness(null);
        setTaxonomy({ catName: null, catSlug: null, subName: null });
        setLoading(false);
        return;
      }
      setListing(payload);
      setTaxonomy({
        catName: payload.category_name ?? null,
        catSlug: payload.category_slug ?? null,
        subName: payload.subcategory_name ?? null,
      });
      setSeller(payload.seller ?? null);
      setBusiness(payload.business_id ? { id: payload.business_id, name: payload.business_name, slug: payload.business_slug } : null);
      push(payload.id);
      supabase.rpc("increment_listing_view", { _listing_id: payload.id });
      // M7: deduped per session; owner/staff views are flagged server-side.
      trackListingView(payload.id);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);


  /* ------------------------------------------------------------ SEO (M8) */
  const seoImages: string[] = Array.isArray(listing?.images)
    ? listing.images.map((i: any) => (typeof i === "string" ? i : i?.url)).filter(Boolean)
    : [];
  const canonicalPath = listing ? listingPath(listing.id, listing.title) : routeLocation.pathname;

  // A retitled listing keeps its indexed URL alive: the stale slug still
  // resolves and is quietly rewritten to the canonical one.
  useEffect(() => {
    if (!listing) return;
    if (routeLocation.pathname !== canonicalPath) {
      navigate(canonicalPath + routeLocation.search, { replace: true });
    }
  }, [listing, canonicalPath, routeLocation.pathname, routeLocation.search, navigate]);

  const seoCrumbs: BreadcrumbCrumb[] = [
    { name: "Marketplace", path: "/marketplace" },
    ...(taxonomy.catSlug && taxonomy.catName
      ? [{ name: taxonomy.catName, path: categoryPath(taxonomy.catSlug) }]
      : []),
    ...(listing ? [{ name: listing.title, path: canonicalPath }] : []),
  ];

  const seoIndexable = listing
    ? listingIndexable({
        status: listing.status,
        expiresAt: listing.expires_at,
        title: listing.title,
        description: listing.description,
      })
    : false;

  useDocumentMeta({media:{module:"marketplace",recordId:listing?.id,role:"primary"},
    title: listing
      ? listingTitle({ title: listing.title, city: listing.city, state: listing.state })
      : "Marketplace listing | Desi Herald",
    description: listing
      ? listingDescription({
          description: listing.description,
          title: listing.title,
          categoryName: taxonomy.catName,
          city: listing.city,
          state: listing.state,
        })
      : undefined,
    canonicalPath,
    noindex: !seoIndexable,
    image: seoImages[0] ?? null,
    jsonLd: listing
      ? [
          breadcrumbJsonLd(seoCrumbs),
          ...(seoIndexable
            ? [
                listingJsonLd({
                  id: listing.id,
                  title: listing.title,
                  description: listing.description,
                  listingType: listing.listing_type,
                  priceCents: listing.price_cents,
                  currency: listing.currency,
                  images: seoImages,
                  city: listing.city,
                  state: listing.state,
                  categoryName: taxonomy.catName,
                  status: listing.status,
                  business: business?.name && business?.slug ? { name: business.name, slug: business.slug } : null,
                  canonicalPath,
                }),
              ]
            : []),
        ]
      : null,
  });

  if (loading) return <div className="container py-20 text-center text-muted-foreground">Loading...</div>;
  if (!listing) return <div className="container py-20 text-center">Listing not found. <Link to="/marketplace" className="text-primary underline">Back to classifieds</Link></div>;

  // M6: expiry is enforced by the backend, but the detail page must never present an
  // expired listing as if it were live. Derived from expires_at, not only from status.
  const expired =
    listing.status === "expired" ||
    (!!listing.expires_at && new Date(listing.expires_at).getTime() <= Date.now());
  const isLive = listing.status === "active" && !expired;

  const rawImages: string[] = Array.isArray(listing.images)
    ? listing.images.map((i: any) => (typeof i === "string" ? i : i?.url)).filter(Boolean)
    : [];
  // No fake product imagery — listings without photos get a clean no-image state.
  const images: string[] = rawImages;

  const isSaved = savedIds.has(listing.id);

  const share = async () => {
    const url = `${window.location.origin}${canonicalPath}`;
    try {
      if ((navigator as any).share) {
        await (navigator as any).share({ title: listing.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch {/* user cancelled */}
  };

  const prevImg = () => setActiveImg((i) => (i - 1 + images.length) % images.length);
  const nextImg = () => setActiveImg((i) => (i + 1) % images.length);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <Breadcrumbs crumbs={seoCrumbs} />
        <div className="container py-4 flex items-center justify-between">
          <Link to="/marketplace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to Marketplace
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={share}><Share2 className="h-4 w-4" /> Share</Button>
            <ReportListingDialog listingId={listing.id} title={listing.title} />
          </div>
        </div>

        {expired && (
          <div className="container mb-4">
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900">
              <strong>This listing has expired.</strong> It is no longer available in Marketplace search, and the
              seller is not accepting new messages for it.{" "}
              <Link to="/marketplace" className="underline">Browse similar listings</Link>.
            </div>
          </div>
        )}

        <div className="container grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="relative aspect-[4/3] bg-muted rounded-2xl overflow-hidden border border-border/60 group">
              <ResolvedMedia module={activeImg===0?"marketplace":undefined} recordId={listing.id} role="primary" src={images[activeImg]} alt={listing.title} className="w-full h-full object-cover" fallback={<div className="w-full h-full grid place-items-center text-muted-foreground text-sm"><span>No photos for this listing</span></div>} />
              {images.length > 1 && (
                <>
                  <button onClick={prevImg} aria-label="Previous image" className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-background/90 grid place-items-center shadow-soft opacity-0 group-hover:opacity-100 transition-smooth">
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button onClick={nextImg} aria-label="Next image" className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-background/90 grid place-items-center shadow-soft opacity-0 group-hover:opacity-100 transition-smooth">
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute bottom-3 right-3 text-xs font-medium bg-background/90 rounded-full px-2 py-1 shadow-soft">
                    {activeImg + 1} / {images.length}
                  </div>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {images.map((src, i) => (
                  <button key={i} onClick={() => setActiveImg(i)} className={cn("h-20 w-20 rounded-lg overflow-hidden border-2 shrink-0", i === activeImg ? "border-primary" : "border-transparent")}>
                    <ResolvedMedia src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-secondary">{listing.title}</h1>
              <div className="flex flex-wrap gap-2 mt-3">
                {listing.is_featured && <Badge variant="featured">Featured</Badge>}
                {listing.is_urgent && <Badge variant="urgent">Urgent</Badge>}
                {listing.is_negotiable && <Badge variant="sponsored">Negotiable</Badge>}
                {listing.price_cents === 0 && <Badge variant="new">Free</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {[listing.neighborhood, listing.city, listing.state].filter(Boolean).join(", ") || "—"}</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {new Date(listing.created_at).toLocaleDateString()}</span>
                <span className="flex items-center gap-1"><Eye className="h-4 w-4" /> {listing.views_count} views</span>
                {taxonomy.catName && <span className="flex items-center gap-1"><Tag className="h-4 w-4" /> {taxonomy.catName}{taxonomy.subName ? ` · ${taxonomy.subName}` : ""}</span>}
              </div>
              <div className="text-3xl font-bold text-success mt-4">{formatPrice(listing.price_cents, listing.currency)}</div>
            </div>

            {listing.description && (
              <div className="prose prose-sm max-w-none bg-card p-4 rounded-2xl border border-border/60">
                <h3 className="font-semibold text-secondary mb-2">Description</h3>
                <p className="text-foreground/80 whitespace-pre-wrap">{listing.description}</p>
              </div>
            )}

            <SafetyTips />
          </div>

          <aside className="space-y-4">
            <div className="bg-card p-5 rounded-2xl border border-border/60 shadow-soft">
              <h3 className="font-semibold text-secondary mb-3">Contact Seller</h3>
              {expired ? (
                <p className="text-sm text-muted-foreground mb-3">
                  This listing expired, so it is closed to new messages. Contact details are hidden.
                </p>
              ) : (
                <>
                  {user?.id !== listing.seller_id && isLive && (
                    <div className="mb-3">
                      <InquiryDialog listingId={listing.id} listingTitle={listing.title} />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        Send a message without sharing your phone number. The seller replies to your email.
                      </p>
                    </div>
                  )}
                  <ContactSellerButtons phone={listing.contact_phone} whatsapp={listing.contact_whatsapp} email={listing.contact_email} title={listing.title} listingId={listing.id} />
                </>
              )}
              <Button
                onClick={() => {
                  trackMarketplace({
                    type: isSaved ? "marketplace_listing_unsave" : "marketplace_listing_save",
                    listing_id: listing.id,
                    surface: "listing_detail",
                  });
                  toggle(listing.id);
                }}
                variant={isSaved ? "default" : "outline"}
                className="w-full mt-3"
              >

                <Heart className={cn("h-4 w-4", isSaved && "fill-current")} />
                {isSaved ? "Saved" : "Save Listing"}
              </Button>
              <Button onClick={share} variant="ghost" className="w-full mt-2">
                <Share2 className="h-4 w-4" /> Share Listing
              </Button>
            </div>


            {business && (
              <Link to={`/directory/${business.slug}`} className="block bg-card p-5 rounded-2xl border border-border/60 shadow-soft hover:shadow-card transition-smooth">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 grid place-items-center shrink-0">
                    <ResolvedMedia module="directory" recordId={business.id} role="logo" variant="logo_square" src={business.logo} alt="" className="h-10 w-10 rounded-lg object-cover" fallback={<Building2 className="h-5 w-5 text-primary" />} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">Connected business</div>
                    <div className="font-semibold text-secondary truncate flex items-center gap-1">
                      {business.name}
                      {business.status === "approved" && <BadgeCheck className="h-4 w-4 text-primary" />}
                    </div>
                    <div className="text-xs text-primary mt-0.5">View directory profile →</div>
                  </div>
                </div>
              </Link>
            )}

            {user?.id === listing.seller_id && (
              <div className="bg-card p-5 rounded-2xl border border-border/60 shadow-soft space-y-2">
                <div className="font-semibold text-secondary text-sm mb-2">Convert this listing</div>
                <Button asChild variant="outline" size="sm" className="w-full justify-start">
                  <Link to={`/jobs?from=${listing.id}`}><Briefcase className="h-4 w-4" /> Convert to Job Posting</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="w-full justify-start">
                  <Link to={`/directory/new?from=${listing.id}`}><Building2 className="h-4 w-4" /> Convert to Business Listing</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="w-full justify-start">
                  <Link to={`/deals?from=${listing.id}`}><TagIcon className="h-4 w-4" /> Convert to Deal</Link>
                </Button>
                <Button asChild variant="ghost" size="sm" className="w-full justify-start">
                  <Link to="/dashboard/marketplace"><Repeat className="h-4 w-4" /> Listing analytics</Link>
                </Button>
              </div>
            )}

            {seller && (
              <Link to={`/marketplace/seller/${seller.ref}`} className="block bg-card p-5 rounded-2xl border border-border/60 shadow-soft hover:shadow-card transition-smooth">
                <div className="flex items-center gap-3">
                  {seller.avatar_url ? (
                    <ResolvedMedia src={seller.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-muted grid place-items-center text-lg font-semibold text-muted-foreground">{(seller.display_name || "S")[0]}</div>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-secondary truncate">{seller.display_name || "Seller"}</div>
                    <div className="text-xs text-muted-foreground">Member since {new Date(seller.member_since).getFullYear()}</div>
                  </div>
                </div>
                <div className="mt-3"><SellerBadge badge={seller.badge} /></div>
                <div className="grid grid-cols-3 gap-2 mt-3 text-center text-xs">
                  <div><div className="font-bold text-secondary">{seller.listings_count}</div><div className="text-muted-foreground">Listings</div></div>
                  <div><div className="font-bold text-secondary">{Number(seller.rating).toFixed(1)}</div><div className="text-muted-foreground">Rating</div></div>
                  <div><div className="font-bold text-secondary">{seller.response_rate}%</div><div className="text-muted-foreground">Response</div></div>
                </div>
              </Link>
            )}
          </aside>
        </div>

        <SmartRecommendations mode="similar" categorySlug={taxonomy.catSlug} city={listing.city} excludeId={listing.id} />
        <SmartRecommendations mode="also_viewed" city={listing.city} excludeId={listing.id} />
        <SmartRecommendations mode="recently_viewed" excludeId={listing.id} />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}

function SafetyTips() {
  return (
    <div className="bg-success/5 border border-success/20 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck className="h-5 w-5 text-success" />
        <h3 className="font-semibold text-secondary">Safety Tips</h3>
      </div>
      <ul className="space-y-2 text-sm text-foreground/80">
        {[
          "Meet in a public, well-lit place and bring a friend when possible.",
          "Inspect the item carefully before any payment.",
          "Never share OTPs, bank passwords, or wire money to strangers.",
          "Avoid deals that feel rushed, too cheap, or pressure you to pay upfront.",
          "Report suspicious listings — our team reviews every report.",
        ].map((t) => (
          <li key={t} className="flex items-start gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-success mt-2 shrink-0" />
            {t}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Desi Herald does not handle payments, shipping or refunds — every deal is directly between buyer and seller.{" "}
        <Link to="/marketplace/guidelines" className="text-primary underline underline-offset-2">
          Marketplace rules &amp; safety
        </Link>
      </p>
    </div>

  );
}

function ReportListingDialog({ listingId, title }: { listingId: string; title: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    // Marketplace Trust & Safety — kept separate from Directory leads.
    const res = await reportListing(listingId, reason, details, user?.email || undefined);
    setSubmitting(false);
    if (!res.ok) {
      toast.error(res.error || "Could not submit the report.");
      return;
    }
    toast.success("Report submitted. Our team will review it shortly.");
    setOpen(false);
    setDetails("");
    setReason("spam");

  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
          <Flag className="h-4 w-4" /> Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this listing</DialogTitle>
          <DialogDescription>Help us keep the marketplace trusted. Reports are confidential.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="spam">Spam or duplicate</SelectItem>
                <SelectItem value="scam">Scam or suspicious activity</SelectItem>
                <SelectItem value="prohibited">Prohibited or unsafe item</SelectItem>
                <SelectItem value="wrong_category">Wrong category</SelectItem>
                <SelectItem value="sold">Already sold or unavailable</SelectItem>
                <SelectItem value="offensive">Offensive content</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="report-details">Additional details</Label>
            <Textarea id="report-details" value={details} onChange={(e) => setDetails(e.target.value)} rows={4} maxLength={500} placeholder="Share anything that helps our moderators..." className="mt-1" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="destructive" onClick={submit} disabled={submitting}>
            <Flag className="h-4 w-4" /> Submit report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
