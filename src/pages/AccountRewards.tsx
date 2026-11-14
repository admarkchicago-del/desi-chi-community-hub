import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Sparkles, Gift, Trophy, Star, Award, Ticket, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const TIERS = [
  { name: "Bronze", min: 0, color: "from-amber-700 to-amber-500", perk: "5% bonus points on food deals" },
  { name: "Silver", min: 500, color: "from-slate-400 to-slate-200", perk: "Early access · 10% bonus points" },
  { name: "Gold", min: 1500, color: "from-yellow-500 to-yellow-300", perk: "Exclusive Gold-only deals · 15% bonus" },
  { name: "Platinum", min: 4000, color: "from-violet-500 to-fuchsia-400", perk: "Free monthly voucher · 25% bonus" },
];

const POINTS = 1240;
const NEXT = TIERS.find((t) => t.min > POINTS) ?? TIERS[TIERS.length - 1];
const CURRENT = [...TIERS].reverse().find((t) => POINTS >= t.min)!;
const progress = NEXT.min > CURRENT.min ? Math.round(((POINTS - CURRENT.min) / (NEXT.min - CURRENT.min)) * 100) : 100;

const HISTORY = [
  { id: "h1", date: "Jun 02", reason: "Redeemed Biryani Feast voucher", points: +120 },
  { id: "h2", date: "May 28", reason: "Claimed Saffron Thali 30% off", points: +40 },
  { id: "h3", date: "May 22", reason: "Wrote a review at Spice Route", points: +60 },
  { id: "h4", date: "May 18", reason: "Redeemed $5 off voucher", points: -250 },
  { id: "h5", date: "May 10", reason: "Referred a friend", points: +200 },
];

const REWARDS = [
  { id: "r1", title: "$5 off any food deal", cost: 250, icon: Ticket },
  { id: "r2", title: "Free dessert at Spice Route", cost: 400, icon: Gift, partner: "Spice Route" },
  { id: "r3", title: "BOGO movie ticket", cost: 600, icon: Star, partner: "Bollywood Cinema" },
  { id: "r4", title: "$15 grocery voucher", cost: 900, icon: Ticket, partner: "Patel Brothers" },
  { id: "r5", title: "Premium spa upgrade", cost: 1500, icon: Award, partner: "Glow Salon" },
];

const AccountRewards = () => (
  <div className="min-h-screen bg-background pb-16 lg:pb-0">
    <Header />
    <section className="container py-8 max-w-5xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">DesiHerald Rewards</h1>
          <p className="text-sm text-muted-foreground mt-1">Earn points on every claim and review. Redeem for vouchers and perks.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/account/vouchers">Vouchers</Link></Button>
          <Button asChild variant="outline"><Link to="/account/deal-alerts">Alerts</Link></Button>
        </div>
      </div>

      <div className={`mt-6 relative overflow-hidden rounded-3xl bg-gradient-to-br ${CURRENT.color} p-6 text-white`}>
        <Sparkles className="absolute -right-6 -bottom-6 h-40 w-40 opacity-20" />
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-widest opacity-90">Current tier</div>
            <div className="flex items-center gap-2 mt-1">
              <Trophy className="h-6 w-6" />
              <span className="text-3xl font-extrabold">{CURRENT.name}</span>
            </div>
            <p className="text-sm opacity-90 mt-1">{CURRENT.perk}</p>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest opacity-90">Your points</div>
            <div className="text-4xl font-extrabold">{POINTS.toLocaleString()}</div>
          </div>
        </div>
        <div className="mt-5">
          <div className="flex justify-between text-xs mb-1.5">
            <span>{CURRENT.name}</span>
            <span>{NEXT.name === CURRENT.name ? "Max tier reached" : `${(NEXT.min - POINTS).toLocaleString()} pts to ${NEXT.name}`}</span>
          </div>
          <Progress value={progress} className="h-2 bg-white/30" />
        </div>
      </div>

      <Tabs defaultValue="redeem" className="mt-8">
        <TabsList>
          <TabsTrigger value="redeem">Redeem</TabsTrigger>
          <TabsTrigger value="tiers">Tiers</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="redeem" className="mt-4">
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {REWARDS.map((r) => {
              const Icon = r.icon;
              const can = POINTS >= r.cost;
              return (
                <div key={r.id} className="rounded-2xl border border-border/60 bg-card p-4 flex flex-col">
                  <span className="h-10 w-10 grid place-items-center rounded-full bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                  <h4 className="font-semibold mt-3 leading-snug">{r.title}</h4>
                  {r.partner && <div className="text-xs text-muted-foreground mt-0.5">{r.partner}</div>}
                  <div className="mt-3 flex items-center justify-between">
                    <Badge variant="outline" className="font-bold">{r.cost} pts</Badge>
                    <Button size="sm" disabled={!can} onClick={() => toast.success(`Redeemed: ${r.title} (Demo)`)}>
                      {can ? "Redeem" : "Locked"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="tiers" className="mt-4">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3">
            {TIERS.map((t) => {
              const unlocked = POINTS >= t.min;
              return (
                <div key={t.name} className={`rounded-2xl border-2 p-4 ${t.name === CURRENT.name ? "border-primary" : "border-border/60"}`}>
                  <div className={`h-10 w-10 grid place-items-center rounded-full bg-gradient-to-br ${t.color} text-white`}><Trophy className="h-5 w-5" /></div>
                  <h4 className="font-bold mt-3">{t.name}</h4>
                  <div className="text-xs text-muted-foreground">{t.min.toLocaleString()}+ pts</div>
                  <p className="text-sm mt-2">{t.perk}</p>
                  {unlocked && <Badge variant="outline" className="mt-3 bg-emerald-500/10 text-emerald-700 border-emerald-500/30"><CheckCircle2 className="h-3 w-3" /> Unlocked</Badge>}
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/60">
            {HISTORY.map((h) => (
              <div key={h.id} className="flex items-center justify-between p-4">
                <div>
                  <div className="text-sm font-medium">{h.reason}</div>
                  <div className="text-xs text-muted-foreground">{h.date}</div>
                </div>
                <div className={`text-sm font-bold ${h.points > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {h.points > 0 ? "+" : ""}{h.points} pts
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <p className="text-[11px] text-muted-foreground mt-6 text-center">Demo mode — points and redemptions are simulated.</p>
    </section>
    <Footer />
    <MobileNav />
  </div>
);

export default AccountRewards;
