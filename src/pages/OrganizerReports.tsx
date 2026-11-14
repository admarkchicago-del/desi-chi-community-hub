import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, Ticket, Users, TrendingUp } from "lucide-react";

export default function OrganizerReports() {
  const { id: eventId } = useParams();
  const [eventTitle, setEventTitle] = useState("");
  const [stats, setStats] = useState({ ordersCount: 0, ticketsCount: 0, checkedIn: 0, gross: 0, paidGross: 0 });
  const [tierBreakdown, setTierBreakdown] = useState<{ name: string; count: number; revenue: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId) return;
    (async () => {
      const [{ data: ev }, { data: orders }, { data: tickets }, { data: tiers }] = await Promise.all([
        supabase.from("events").select("title").eq("id", eventId).maybeSingle(),
        supabase.from("event_orders").select("*").eq("event_id", eventId),
        supabase.from("event_tickets").select("*").eq("event_id", eventId),
        supabase.from("event_ticket_tiers").select("*").eq("event_id", eventId),
      ]);
      setEventTitle(ev?.title ?? "Event");
      const tk = tickets ?? [];
      const od = orders ?? [];
      const gross = od.reduce((s, o: any) => s + (o.total_cents ?? 0), 0);
      const paidGross = od.filter((o: any) => o.payment_status === "paid").reduce((s, o: any) => s + (o.total_cents ?? 0), 0);
      setStats({
        ordersCount: od.length,
        ticketsCount: tk.length,
        checkedIn: tk.filter((t: any) => t.check_in_status === "checked_in").length,
        gross,
        paidGross,
      });
      const breakdown = (tiers ?? []).map((t: any) => {
        const count = tk.filter((x: any) => x.tier_id === t.id).length;
        return { name: t.name, count, revenue: count * (t.price_cents ?? 0) };
      });
      setTierBreakdown(breakdown);
      setLoading(false);
    })();
  }, [eventId]);

  const dollars = (c: number) => `$${(c / 100).toFixed(2)}`;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header />
      <main className="container py-8">
        <p className="text-sm text-muted-foreground">Reports</p>
        <h1 className="text-2xl md:text-3xl font-bold mb-6">{eventTitle}</h1>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading…</div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <StatCard icon={Ticket} label="Tickets" value={stats.ticketsCount} />
              <StatCard icon={Users} label="Checked in" value={`${stats.checkedIn} / ${stats.ticketsCount}`} />
              <StatCard icon={DollarSign} label="Gross sales" value={dollars(stats.gross)} />
              <StatCard icon={TrendingUp} label="Confirmed revenue" value={dollars(stats.paidGross)} />
            </div>

            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="p-4 border-b">
                <h2 className="font-semibold">Sales by tier</h2>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="p-3">Tier</th>
                    <th className="p-3 text-right">Tickets</th>
                    <th className="p-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {tierBreakdown.length === 0 ? (
                    <tr><td colSpan={3} className="p-6 text-center text-muted-foreground">No tier data.</td></tr>
                  ) : (
                    tierBreakdown.map((t) => (
                      <tr key={t.name} className="border-t">
                        <td className="p-3">{t.name}</td>
                        <td className="p-3 text-right tabular-nums">{t.count}</td>
                        <td className="p-3 text-right tabular-nums">{dollars(t.revenue)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm flex items-center gap-2">
              <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0">0% commission</Badge>
              <span className="text-muted-foreground">Organizer payout = 100% of confirmed revenue (less payment processor fees).</span>
            </div>
          </>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: any) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{label}</div>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="text-2xl font-bold mt-2 tabular-nums">{value}</div>
    </div>
  );
}
