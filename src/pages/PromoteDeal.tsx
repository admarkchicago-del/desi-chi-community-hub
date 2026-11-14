import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useOwnerBusinesses } from "@/hooks/useOwnerBusinesses";
import { fetchMyDeals } from "@/lib/deals/api";
import {
  Sparkles, Crown, Zap, Check, TrendingUp, Eye, Target,
  CalendarDays, Receipt, MailCheck, ArrowRight, CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

type TierKey = "boost" | "featured" | "sponsored";

const TIERS: {
  key: TierKey; name: string; price: number; days: number; period: string;
  icon: any; tone: string; perks: string[]; multiplier: string;
  impressionsLow: number; impressionsHigh: number;
  claimsLow: number; claimsHigh: number; cpc: number;
}[] = [
  {
    key: "boost", name: "Boost", price: 19, days: 7, period: "7 days",
    icon: Zap, tone: "bg-primary/10 text-primary border-primary/30",
    multiplier: "2x reach",
    perks: ["Top of category for 7 days", "Highlighted card on /deals", "Push to Saved-deal subscribers", "Basic performance email"],
    impressionsLow: 4500, impressionsHigh: 6000, claimsLow: 80, claimsHigh: 140, cpc: 0.18,
  },
  {
    key: "featured", name: "Featured", price: 49, days: 14, period: "14 days",
    icon: Sparkles, tone: "bg-accent/10 text-accent border-accent/30",
    multiplier: "5x reach",
    perks: ["Homepage Hot Deals slot", "Featured badge + larger card", "Email blast to local subscribers", "Reels carousel mention", "Weekly performance report"],
    impressionsLow: 12000, impressionsHigh: 18000, claimsLow: 240, claimsHigh: 360, cpc: 0.12,
  },
  {
    key: "sponsored", name: "Sponsored", price: 129, days: 30, period: "30 days",
    icon: Crown, tone: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    multiplier: "10x reach",
    perks: ["Sticky #1 placement everywhere", "Dedicated email feature", "Reels pre-roll mention", "Cross-promo with category pages", "Dedicated account manager", "A/B test up to 3 creatives"],
    impressionsLow: 30000, impressionsHigh: 45000, claimsLow: 600, claimsHigh: 900, cpc: 0.09,
  },
];

const PLATFORM_FEE_RATE = 0.05;
const TAX_RATE = 0.0875;

const fmtRange = (a: number, b: number) =>
  `${a.toLocaleString()}–${b.toLocaleString()}`;

const fmtMoney = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const PromoteDeal = () => {
  const [tier, setTier] = useState<TierKey>("featured");
  const { user } = useAuth();
  const { businesses } = useOwnerBusinesses();
  const [myDeals, setMyDeals] = useState<any[]>([]);
  const [dealId, setDealId] = useState("");

  useEffect(() => {
    if (!user) { setMyDeals([]); return; }
    let cancelled = false;
    fetchMyDeals(user.id, businesses.map((b) => b.id))
      .then((rows) => {
        if (cancelled) return;
        setMyDeals(rows);
        setDealId((prev) => prev || rows[0]?.id || "");
      })
      .catch(() => { if (!cancelled) setMyDeals([]); });
    return () => { cancelled = true; };
  }, [user, businesses]);
  const [confirmed, setConfirmed] = useState<null | {
    orderId: string;
    placedAt: string;
    startsAt: string;
    endsAt: string;
    tierName: string;
    dealTitle: string;
    total: number;
  }>(null);

  const selected = TIERS.find((t) => t.key === tier)!;
  const deal = myDeals.find((d) => d.id === dealId);

  const breakdown = useMemo(() => {
    const subtotal = selected.price;
    const platformFee = +(subtotal * PLATFORM_FEE_RATE).toFixed(2);
    const tax = +((subtotal + platformFee) * TAX_RATE).toFixed(2);
    const total = +(subtotal + platformFee + tax).toFixed(2);
    return { subtotal, platformFee, tax, total };
  }, [selected]);

  const handleConfirm = () => {
    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + selected.days);
    const orderId = `PRO-${Math.random().toString(36).slice(2, 7).toUpperCase()}-${now.getFullYear()}`;
    setConfirmed({
      orderId,
      placedAt: now.toLocaleString(),
      startsAt: now.toLocaleDateString(),
      endsAt: end.toLocaleDateString(),
      tierName: selected.name,
      dealTitle: deal.title,
      total: breakdown.total,
    });
    toast.success(`${selected.name} placement reserved for "${deal.title}". (Demo)`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (confirmed) {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header />
        <section className="container py-10">
          <div className="max-w-2xl mx-auto rounded-2xl border border-border/60 bg-card p-6 md:p-8">
            <div className="flex items-center gap-3">
              <span className="h-12 w-12 grid place-items-center rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-2xl font-bold">Placement reserved</h1>
                <p className="text-sm text-muted-foreground">Order {confirmed.orderId} · {confirmed.placedAt}</p>
              </div>
            </div>

            <div className="mt-6 grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-border/60 p-3">
                <div className="text-xs text-muted-foreground">Deal</div>
                <div className="text-sm font-semibold mt-0.5 line-clamp-2">{confirmed.dealTitle}</div>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <div className="text-xs text-muted-foreground">Placement</div>
                <div className="text-sm font-semibold mt-0.5">{confirmed.tierName}</div>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <div className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays className="h-3 w-3" /> Runs</div>
                <div className="text-sm font-semibold mt-0.5">{confirmed.startsAt} → {confirmed.endsAt}</div>
              </div>
              <div className="rounded-xl border border-border/60 p-3">
                <div className="text-xs text-muted-foreground flex items-center gap-1"><Receipt className="h-3 w-3" /> Total charged</div>
                <div className="text-sm font-semibold mt-0.5">{fmtMoney(confirmed.total)}</div>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-border/60 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <MailCheck className="h-4 w-4 text-primary" /> What happens next
              </div>
              <ol className="mt-2 space-y-1.5 text-sm text-muted-foreground list-decimal pl-5">
                <li>Your deal goes live in the {confirmed.tierName} slot within 10 minutes.</li>
                <li>You'll get a confirmation email with the receipt.</li>
                <li>Track performance from the merchant analytics dashboard.</li>
              </ol>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Button asChild className="flex-1">
                <Link to="/merchant/analytics">View analytics <ArrowRight className="h-4 w-4 ml-1" /></Link>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <Link to="/merchant/deals">Back to dashboard</Link>
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 text-center">Demo mode — no payment processed.</p>
          </div>
        </section>
        <Footer />
        <MobileNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="max-w-5xl">
          <Link to="/merchant/deals" className="text-xs text-muted-foreground hover:text-primary">&larr; Back to merchant dashboard</Link>
          <h1 className="text-2xl md:text-3xl font-bold mt-2">Promote a deal</h1>
          <p className="text-sm text-muted-foreground mt-1">Boost reach with a featured or sponsored placement. Cancel anytime — billed once per cycle.</p>
        </div>

        <div className="mt-6 grid lg:grid-cols-[1fr,360px] gap-6">
          <div className="space-y-6">
            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <h3 className="font-semibold mb-3">1. Pick a deal</h3>
              <select
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                {myDeals.length === 0 && <option value="">You have no deals yet</option>}
                {myDeals.map((d) => (
                  <option key={d.id} value={d.id}>{d.title}</option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <h3 className="font-semibold mb-4">2. Choose your placement</h3>
              <div className="grid md:grid-cols-3 gap-3">
                {TIERS.map((t) => {
                  const active = t.key === tier;
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.key}
                      onClick={() => setTier(t.key)}
                      className={`text-left rounded-2xl border-2 p-4 transition-all ${active ? "border-primary shadow-glow" : "border-border/60 hover:border-primary/40"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`h-9 w-9 grid place-items-center rounded-full border ${t.tone}`}><Icon className="h-4 w-4" /></span>
                        {active && <Badge className="bg-primary text-primary-foreground">Selected</Badge>}
                      </div>
                      <div className="mt-3 font-bold text-lg">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.multiplier} · {t.period}</div>
                      <div className="mt-2"><span className="text-2xl font-extrabold">${t.price}</span><span className="text-xs text-muted-foreground"> /{t.period}</span></div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">What's included</div>
                <ul className="space-y-1.5">
                  {selected.perks.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <h3 className="font-semibold mb-3">3. Estimated performance</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border/60 p-3">
                  <div className="text-xs text-muted-foreground flex items-center gap-1"><Eye className="h-3 w-3" /> Impressions</div>
                  <div className="text-lg font-bold mt-1">{fmtRange(selected.impressionsLow, selected.impressionsHigh)}</div>
                </div>
                <div className="rounded-xl border border-border/60 p-3">
                  <div className="text-xs text-muted-foreground flex items-center gap-1"><Target className="h-3 w-3" /> Claims</div>
                  <div className="text-lg font-bold mt-1">{fmtRange(selected.claimsLow, selected.claimsHigh)}</div>
                </div>
                <div className="rounded-xl border border-border/60 p-3">
                  <div className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Cost/click</div>
                  <div className="text-lg font-bold mt-1">${selected.cpc.toFixed(2)}</div>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">Estimates based on similar deals in {deal.city}. Actuals may vary.</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-5">
              <h3 className="font-semibold mb-3 flex items-center gap-2"><Receipt className="h-4 w-4" /> 4. Order breakdown</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{selected.name} placement · {selected.period}</span>
                  <span>{fmtMoney(breakdown.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Platform fee (5%)</span>
                  <span>{fmtMoney(breakdown.platformFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Estimated tax (8.75%)</span>
                  <span>{fmtMoney(breakdown.tax)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border/60 font-semibold text-base">
                  <span>Total due today</span>
                  <span>{fmtMoney(breakdown.total)}</span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">One-time charge. Placement renews only if you opt in at expiry.</p>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-card overflow-hidden sticky top-20">
              <img src={deal.image} alt={deal.title} className="w-full aspect-[4/3] object-cover" />
              <div className="p-4">
                <div className="text-xs font-bold text-primary uppercase tracking-wider">{deal.discountLabel}</div>
                <h4 className="font-semibold leading-snug mt-0.5 line-clamp-2">{deal.title}</h4>
                <div className="text-xs text-muted-foreground mt-1">{deal.merchant} · {deal.city}</div>
                <div className="mt-4 pt-4 border-t border-border/60 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Placement</span><span className="font-semibold">{selected.name}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Duration</span><span className="font-semibold">{selected.period}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{fmtMoney(breakdown.subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Fees + tax</span><span>{fmtMoney(breakdown.platformFee + breakdown.tax)}</span></div>
                  <div className="flex justify-between text-lg pt-2 border-t border-border/60"><span>Total</span><span className="font-extrabold">{fmtMoney(breakdown.total)}</span></div>
                </div>
                <Button className="w-full mt-4" onClick={handleConfirm}>
                  Confirm &amp; reserve placement
                </Button>
                <p className="text-[10px] text-muted-foreground mt-2 text-center">Demo mode — no payment processed.</p>
              </div>
            </div>
          </aside>
        </div>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default PromoteDeal;
