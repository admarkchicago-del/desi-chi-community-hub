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
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, PlusCircle } from "lucide-react";

const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const DealCalendar = () => {
  const [cursor, setCursor] = useState(startOfMonth(new Date()));
  const { user } = useAuth();
  const { businesses } = useOwnerBusinesses();
  const [deals, setDeals] = useState<any[]>([]);

  // Only the merchant's own deals — the calendar is a planning tool, not discovery.
  useEffect(() => {
    if (!user) { setDeals([]); return; }
    let cancelled = false;
    fetchMyDeals(user.id, businesses.map((b) => b.id))
      .then((rows) => { if (!cancelled) setDeals(rows.filter((d: any) => d.ends_at)); })
      .catch(() => { if (!cancelled) setDeals([]); });
    return () => { cancelled = true; };
  }, [user, businesses]);

  const month = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const first = new Date(cursor);
  const startWeekday = first.getDay();
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: 42 }).map((_, i) => {
    const dayNum = i - startWeekday + 1;
    if (dayNum < 1 || dayNum > daysInMonth) return null;
    return new Date(cursor.getFullYear(), cursor.getMonth(), dayNum);
  });

  const dealsByDay = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const d of deals) {
      const end = new Date(d.ends_at);
      const key = end.toDateString();
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    }
    return map;
  }, [deals]);

  const upcoming = [...deals]
    .sort((a, b) => +new Date(a.ends_at) - +new Date(b.ends_at))
    .slice(0, 6);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-bold">Deal Calendar</h1>
              <Badge variant="outline"><CalendarIcon className="h-3 w-3" /> {deals.length} scheduled</Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">See when your deals start, end, and overlap. Plan releases around festivals and weekends.</p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline"><Link to="/merchant/analytics">Analytics</Link></Button>
            <Button asChild><Link to="/deals/submit"><PlusCircle className="h-4 w-4" /> Schedule a deal</Link></Button>
          </div>
        </div>

        <div className="mt-6 grid lg:grid-cols-[1fr,340px] gap-6">
          <div className="rounded-2xl border border-border/60 bg-card p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className="h-9 w-9 grid place-items-center rounded-lg border border-border hover:bg-muted">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h3 className="font-bold text-lg">{month}</h3>
              <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className="h-9 w-9 grid place-items-center rounded-lg border border-border hover:bg-muted">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => <div key={d} className="px-2 py-1">{d}</div>)}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((d, i) => {
                if (!d) return <div key={i} className="aspect-square rounded-lg" />;
                const list = dealsByDay.get(d.toDateString()) || [];
                const isToday = sameDay(d, new Date());
                return (
                  <div key={i} className={`aspect-square rounded-lg border p-1.5 text-left flex flex-col ${isToday ? "border-primary bg-primary/5" : "border-border/50"}`}>
                    <div className={`text-xs font-semibold ${isToday ? "text-primary" : ""}`}>{d.getDate()}</div>
                    <div className="mt-1 space-y-0.5 overflow-hidden">
                      {list.slice(0, 2).map((deal) => (
                        <Link key={deal.id} to={`/deals/${deal.slug}`} className="block text-[10px] truncate rounded bg-primary/10 text-primary px-1 py-0.5 hover:bg-primary/20">
                          {deal.discount_label || deal.title}
                        </Link>
                      ))}
                      {list.length > 2 && <div className="text-[10px] text-muted-foreground">+{list.length - 2} more</div>}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Deal ends</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-primary" /> Today</span>
            </div>
          </div>

          <aside className="space-y-3">
            <h3 className="font-semibold">Ending soon</h3>
            {upcoming.map((d) => (
              <Link key={d.id} to={`/deals/${d.slug}`} className="block rounded-xl border border-border/60 bg-card p-3 hover:shadow-md transition-smooth">
                <div className="flex gap-3">
                  <img src={d.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-primary uppercase">{d.discount_label}</div>
                    <div className="text-sm font-semibold line-clamp-2 leading-snug">{d.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">Ends {new Date(d.ends_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                  </div>
                </div>
              </Link>
            ))}
          </aside>
        </div>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default DealCalendar;
