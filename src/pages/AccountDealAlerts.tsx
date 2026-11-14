import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useDealCategories } from "@/hooks/useDealsSearch";
import { Bell, Mail, MessageSquare, Smartphone, Trash2, Plus, Tag } from "lucide-react";
import { toast } from "sonner";

type Alert = { id: string; query: string; city?: string; category?: string; minDiscount: number; channel: "email" | "sms" | "push" };

const SEED: Alert[] = [
  { id: "a1", query: "biryani", city: "Chicago", category: "food-dining", minDiscount: 25, channel: "email" },
  { id: "a2", query: "", city: "Naperville", category: "beauty-salon", minDiscount: 30, channel: "push" },
  { id: "a3", query: "diwali", category: "jewelry", minDiscount: 40, channel: "email" },
];

const AccountDealAlerts = () => {
  const { data: categories = [] } = useDealCategories();
  const [alerts, setAlerts] = useState<Alert[]>(SEED);
  const [prefs, setPrefs] = useState({ email: true, sms: false, push: true, weeklyDigest: true, flashDeals: true, expiring: true });
  const [draft, setDraft] = useState<Alert>({ id: "", query: "", minDiscount: 20, channel: "email" });

  const add = () => {
    const a = { ...draft, id: crypto.randomUUID() };
    setAlerts([a, ...alerts]);
    setDraft({ id: "", query: "", minDiscount: 20, channel: "email" });
    toast.success("Alert created");
  };
  const remove = (id: string) => {
    setAlerts(alerts.filter((a) => a.id !== id));
    toast.success("Alert deleted");
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8 max-w-4xl">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Deal alerts</h1>
            <p className="text-sm text-muted-foreground mt-1">Get pinged the moment a deal matches your criteria.</p>
          </div>
          <Button asChild variant="outline"><Link to="/account/vouchers">My vouchers</Link></Button>
        </div>

        <div className="mt-6 grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h3 className="font-semibold flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Notification channels</h3>
            <div className="mt-4 space-y-3">
              {[
                { key: "email", label: "Email", icon: Mail },
                { key: "sms", label: "SMS", icon: MessageSquare },
                { key: "push", label: "Push notifications", icon: Smartphone },
              ].map(({ key, label, icon: Icon }) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="flex items-center gap-2"><Icon className="h-4 w-4 text-muted-foreground" /> {label}</Label>
                  <Switch checked={(prefs as any)[key]} onCheckedChange={(v) => setPrefs({ ...prefs, [key]: v })} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <h3 className="font-semibold">Frequency</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label>Weekly digest (Sundays)</Label>
                <Switch checked={prefs.weeklyDigest} onCheckedChange={(v) => setPrefs({ ...prefs, weeklyDigest: v })} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Flash deals (real-time)</Label>
                <Switch checked={prefs.flashDeals} onCheckedChange={(v) => setPrefs({ ...prefs, flashDeals: v })} />
              </div>
              <div className="flex items-center justify-between">
                <Label>Expiring deals (within 24h)</Label>
                <Switch checked={prefs.expiring} onCheckedChange={(v) => setPrefs({ ...prefs, expiring: v })} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-border/60 bg-card p-5">
          <h3 className="font-semibold flex items-center gap-2"><Tag className="h-4 w-4 text-primary" /> Saved searches</h3>

          <div className="mt-4 grid sm:grid-cols-5 gap-2">
            <Input placeholder="Keyword (optional)" value={draft.query} onChange={(e) => setDraft({ ...draft, query: e.target.value })} />
            <Input value={draft.city ?? ""} onChange={(e) => setDraft({ ...draft, city: e.target.value || undefined })} placeholder="Any city" />
            <select value={draft.category ?? ""} onChange={(e) => setDraft({ ...draft, category: e.target.value || undefined })} className="rounded-md border border-border bg-background px-3 text-sm">
              <option value="">Any category</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            <Input type="number" min={0} max={90} value={draft.minDiscount} onChange={(e) => setDraft({ ...draft, minDiscount: +e.target.value })} placeholder="Min %" />
            <Button onClick={add}><Plus className="h-4 w-4" /> Add alert</Button>
          </div>

          <div className="mt-5 space-y-2">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-border/60 p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {a.query && <Badge variant="outline">"{a.query}"</Badge>}
                  {a.city && <Badge variant="outline">{a.city}</Badge>}
                  {a.category && <Badge variant="outline">{categories.find((c) => c.slug === a.category)?.name ?? a.category}</Badge>}
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-500/30">{a.minDiscount}%+ off</Badge>
                  <Badge variant="outline">via {a.channel}</Badge>
                </div>
                <Button variant="ghost" size="icon" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
              </div>
            ))}
            {alerts.length === 0 && <div className="text-sm text-muted-foreground text-center py-6">No alerts yet.</div>}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground mt-4 text-center">Demo mode — notifications are simulated.</p>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default AccountDealAlerts;
