import ResolvedMedia from "@/components/media/ResolvedMedia";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft, MapPin, Clock, Share2, Flag, Building2, Phone, ExternalLink,
  Copy, Check, Ticket, Tag, Sparkles, BadgeCheck, Heart, Navigation,
} from "lucide-react";
import DealResultCard from "@/components/deals/DealResultCard";
import DealImage from "@/components/deals/DealImage";
import VoucherQRModal from "@/components/deals/VoucherQRModal";
import { useDealDetail, useDealsSearch } from "@/hooks/useDealsSearch";
import {
  dealDiscountDisplay, dealTimeLeft, dealTypeLabel, formatCents, isEndingSoon,
} from "@/lib/deals/taxonomy";
import { issueVoucher, type Voucher } from "@/lib/vouchers";
import { useDealSave } from "@/hooks/useDealEngagement";
import { trackDealCta, trackDealView } from "@/lib/analytics/dealsTrack";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import EntityReelsStrip from "@/components/reels/EntityReelsStrip";

const DealDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: deal, isLoading, isError, refetch } = useDealDetail(slug);

  useDocumentMeta({media:{module:"deals",recordId:deal?.id,role:"cover"},title:deal ? `${deal.title} — DesiHerald Deals` : "Deal — DesiHerald",description:deal?.summary||"Offers from South Asian businesses.",canonicalPath:`/deals/${slug||""}`,image:deal?.image,noindex:!deal});

  const [claimOpen, setClaimOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [copied, setCopied] = useState(false);
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);

  const { saved, busy: saving, toggle: toggleSave } = useDealSave(deal?.id);

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  // Detail view — server dedupes nothing, the client dedupes per session.
  useEffect(() => { if (deal?.id) trackDealView(deal.id); }, [deal?.id]);

  const related = useDealsSearch(
    { category: deal?.category_slug || undefined, pageSize: 4, city: undefined, state: undefined },
    !!deal?.category_slug,
  );


  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container grid gap-8 py-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
        <Footer />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">We couldn't load this deal</h1>
          <Button className="mt-4" onClick={() => refetch()}>Try again</Button>
        </div>
        <Footer />
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <Ticket className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-bold">This deal isn't available</h1>
          <p className="mt-2 text-muted-foreground">
            It may have expired, been withdrawn by the business, or never went live.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button asChild variant="hero"><Link to="/deals">Browse live deals</Link></Button>
            <Button asChild variant="outline"><Link to="/deals/search">Search deals</Link></Button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const discount = dealDiscountDisplay(deal);
  const ending = isEndingSoon(deal.ends_at);
  const place = [deal.city, deal.state].filter(Boolean).join(", ");
  const gallery = Array.isArray(deal.images) ? (deal.images as string[]).filter(Boolean) : [];

  const onClaim = async () => {
    if (!user) {
      toast.error("Sign in to claim this deal");
      navigate(`/auth?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setIssuing(true);
    try {
      const v = await issueVoucher(deal.id);
      setVoucher(v);
      toast.success("Voucher issued!");
      setClaimOpen(true);
    } catch (err: any) {
      toast.error(err?.message || "Could not claim this deal");
    } finally {
      setIssuing(false);
    }
  };

  const onSave = async () => {
    if (!user) {
      toast.error("Sign in to save this deal");
      navigate(`/auth?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    try {
      const next = await toggleSave();
      toast.success(next ? "Saved to your dashboard" : "Removed from saved");
    } catch (err: any) {
      toast.error(err?.message || "Could not save this deal");
    }
  };

  const directionsUrl = () => {
    const q = [deal.address || deal.business_address, deal.city, deal.state].filter(Boolean).join(", ");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  };

  const onShare = async () => {
    try {
      await navigator.share?.({ title: deal.title, url: window.location.href });
    } catch {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    }
  };


  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("Code copied");
    setTimeout(() => setCopied(false), 1500);
  };

  const relatedDeals = (related.data?.results || []).filter((d) => d.id !== deal.id).slice(0, 3);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      <div className="container py-4">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      </div>

      <section className="container grid gap-8 pb-12 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-border/60 bg-muted">
            <DealImage
              dealId={deal.id}
              src={deal.image}
              alt={deal.title}
              loading="eager"
              className="h-full w-full object-cover"
              fallback={<Ticket className="h-10 w-10" />}
            />
            <div className="absolute left-4 top-4 flex gap-2">
              {deal.editorial_pick && (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-bold uppercase text-secondary-foreground">
                  <Sparkles className="h-3 w-3" /> Editor's pick
                </span>
              )}
              {ending && (
                <span className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold uppercase text-white">
                  Ends soon
                </span>
              )}
            </div>
            <div className="absolute bottom-4 left-4">
              <span className="inline-flex items-center rounded-xl bg-secondary px-4 py-2 text-xl font-extrabold text-secondary-foreground shadow-lg">
                {discount.headline}
              </span>
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {gallery.slice(0, 4).map((src, i) => (
                <img key={i} src={src} alt="" loading="lazy" className="h-20 w-full rounded-lg border border-border/60 object-cover" />
              ))}
            </div>
          )}

          <div className="mt-6">
            {deal.category_name && (
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">{deal.category_name}</span>
            )}
            <h1 className="mt-2 text-2xl font-bold leading-tight md:text-4xl">{deal.title}</h1>
            {deal.summary && <p className="mt-3 text-base leading-relaxed text-muted-foreground md:text-lg">{deal.summary}</p>}

            <div className="mt-5 flex flex-wrap gap-3 text-sm">
              {place && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" /> {place}{deal.neighborhood ? ` · ${deal.neighborhood}` : ""}
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${ending ? "bg-rose-500/10 text-rose-700" : "bg-muted text-muted-foreground"}`}>
                <Clock className="h-3.5 w-3.5" /> {dealTimeLeft(deal.ends_at)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-muted-foreground">
                <Tag className="h-3.5 w-3.5" /> {dealTypeLabel(deal.deal_type)}
              </span>
            </div>
          </div>

          <article className="mt-8 max-w-none">
            {deal.description && (
              <>
                <h2 className="text-xl font-bold">About this deal</h2>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{deal.description}</p>
              </>
            )}

            {(deal.terms || deal.fine_print) && (
              <>
                <h2 className="mt-6 text-xl font-bold">The fine print</h2>
                {deal.terms && <p className="mt-2 whitespace-pre-line text-muted-foreground">{deal.terms}</p>}
                {deal.fine_print && <p className="mt-3 text-xs text-muted-foreground">{deal.fine_print}</p>}
              </>
            )}

            {(deal.address || deal.business_address) && (
              <>
                <h2 className="mt-6 text-xl font-bold">Location</h2>
                <div className="mt-2 grid aspect-[2/1] place-items-center rounded-2xl border border-border/60 bg-muted/30 text-sm text-muted-foreground">
                  <span>
                    <MapPin className="mr-1 inline h-4 w-4" /> {deal.address || deal.business_address}
                  </span>
                </div>
              </>
            )}
          </article>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            {discount.sub && <p className="text-lg font-bold">{discount.sub}</p>}
            {deal.savings_cents != null && (
              <p className="text-sm text-emerald-700">You save {formatCents(deal.savings_cents)}</p>
            )}
            <Button variant="hero" className="mt-4 w-full" onClick={onClaim} disabled={issuing}>
              <Ticket className="h-4 w-4" /> {issuing ? "Issuing voucher…" : "Claim this deal"}
            </Button>
            <Button
              variant={saved ? "secondary" : "outline"}
              className="mt-2 w-full"
              onClick={onSave}
              disabled={saving}
            >
              <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
              {saved ? "Saved" : "Save for later"}
            </Button>
            {deal.coupon_code && (
              <button
                onClick={() => { trackDealCta("promo_code", deal.id); copyCode(deal.coupon_code!); }}
                className="mt-3 flex w-full items-center justify-between rounded-xl border border-dashed border-border px-3 py-2 text-sm"
              >
                <span className="font-mono font-semibold">{deal.coupon_code}</span>
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
              </button>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={onShare}>
                <Share2 className="h-4 w-4" /> Share
              </Button>
              <Button variant="outline" size="sm" onClick={() => setReportOpen(true)}>
                <Flag className="h-4 w-4" /> Report
              </Button>

            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <Building2 className="h-4 w-4 text-primary" /> Offered by
            </h2>
            <div className="mt-3 flex items-center gap-3">
              {(
                <ResolvedMedia module="directory" recordId={deal.business_id} role="logo" variant="logo_square" fallback={null} src={deal.business_logo} alt="" className="h-10 w-10 rounded-lg object-cover" />
              )}
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate font-medium">
                  {deal.business_name}
                  {deal.business_verified && <BadgeCheck className="h-4 w-4 text-primary" />}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {[deal.business_city, deal.business_state].filter(Boolean).join(", ")}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {deal.business_slug && (
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link to={`/business/${deal.business_slug}`}>View business profile</Link>
                </Button>
              )}
              {deal.business_phone ? (
                <Button asChild variant="outline" size="sm" className="w-full">
                  <a href={`tel:${deal.business_phone}`} onClick={() => trackDealCta("phone", deal.id)}>
                    <Phone className="h-4 w-4" /> {deal.business_phone}
                  </a>
                </Button>
              ) : (
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <Link to={`/auth?next=${encodeURIComponent(`/deals/${deal.slug}`)}`}>
                    <Phone className="h-4 w-4" /> Sign in to see phone
                  </Link>
                </Button>
              )}
              {deal.business_website && (
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <a
                    href={deal.business_website}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackDealCta("website", deal.id)}
                  >
                    <ExternalLink className="h-4 w-4" /> Website
                  </a>
                </Button>
              )}
              {(deal.address || deal.business_address || place) && (
                <Button asChild variant="ghost" size="sm" className="w-full">
                  <a
                    href={directionsUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackDealCta("directions", deal.id)}
                  >
                    <Navigation className="h-4 w-4" /> Get directions
                  </a>
                </Button>
              )}
            </div>

          </div>
        </aside>
      </section>

      <section className="container py-6">
        <EntityReelsStrip kind="deal" entityId={deal.id} title="Reels for this deal" />
      </section>

      {relatedDeals.length > 0 && (
        <section className="border-t border-border/60 bg-muted/30 py-10">
          <div className="container">
            <h2 className="mb-5 text-xl font-bold md:text-2xl">More deals like this</h2>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {relatedDeals.map((d) => (
                <DealResultCard key={d.id} deal={d} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      <Dialog open={claimOpen} onOpenChange={setClaimOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Your voucher is ready</DialogTitle></DialogHeader>
          {voucher && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Show this code at {deal.business_name} to redeem.</p>
              <button
                onClick={() => copyCode(voucher.code)}
                className="flex w-full items-center justify-between rounded-xl border border-dashed border-border px-4 py-3"
              >
                <span className="font-mono text-lg font-bold">{voucher.code}</span>
                <Copy className="h-4 w-4 text-muted-foreground" />
              </button>
              <Button variant="outline" className="w-full" onClick={() => { setClaimOpen(false); setQrOpen(true); }}>
                Show QR code
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <VoucherQRModal
        voucher={voucher}
        dealTitle={deal.title}
        merchant={deal.business_name || ""}
        open={qrOpen}
        onOpenChange={setQrOpen}
      />

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Report this deal</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label>What's wrong with it?</Label>
            <Textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Expired, misleading, wrong business…"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!reportReason.trim()) return toast.error("Please tell us what's wrong");
                toast.success("Report submitted. Our team will review it.");
                setReportOpen(false);
                setReportReason("");
              }}
            >
              Submit report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default DealDetail;
