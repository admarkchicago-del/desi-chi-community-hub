import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Search, Undo2, UserCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface TicketRow {
  id: string;
  ticket_code: string;
  attendee_name: string | null;
  attendee_email: string | null;
  check_in_status: "unchecked" | "checked_in";
  checked_in_at: string | null;
  tier_id: string;
}

export default function OrganizerCheckin() {
  const { id: eventId } = useParams();
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [eventTitle, setEventTitle] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!eventId) return;
    setLoading(true);
    const [{ data: ev }, { data }] = await Promise.all([
      supabase.from("events").select("title").eq("id", eventId).maybeSingle(),
      supabase.from("event_tickets").select("*").eq("event_id", eventId).order("created_at", { ascending: false }),
    ]);
    setEventTitle(ev?.title ?? "Event");
    setTickets((data ?? []) as any);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [eventId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.ticket_code.toLowerCase().includes(q) ||
        (t.attendee_name ?? "").toLowerCase().includes(q) ||
        (t.attendee_email ?? "").toLowerCase().includes(q)
    );
  }, [tickets, query]);

  const checkedIn = tickets.filter((t) => t.check_in_status === "checked_in").length;

  const toggle = async (t: TicketRow) => {
    const next = t.check_in_status === "checked_in" ? "unchecked" : "checked_in";
    const { error } = await supabase
      .from("event_tickets")
      .update({
        check_in_status: next,
        checked_in_at: next === "checked_in" ? new Date().toISOString() : null,
      })
      .eq("id", t.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(next === "checked_in" ? "Checked in" : "Check-in undone");
    setTickets((all) =>
      all.map((x) => (x.id === t.id ? { ...x, check_in_status: next, checked_in_at: next === "checked_in" ? new Date().toISOString() : null } : x))
    );
  };

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header />
      <main className="container py-8">
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <p className="text-sm text-muted-foreground">Check-in</p>
            <h1 className="text-2xl md:text-3xl font-bold">{eventTitle}</h1>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold tabular-nums">{checkedIn} / {tickets.length}</div>
            <div className="text-xs text-muted-foreground">attendees checked in</div>
          </div>
        </div>

        <div className="relative mb-4">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or ticket code"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading attendees…</div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-muted-foreground py-12 border rounded-2xl">
            {tickets.length === 0 ? "No tickets sold yet." : "No matches."}
          </div>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {filtered.map((t) => (
              <li key={t.id} className="flex items-center justify-between p-4">
                <div className="min-w-0">
                  <div className="font-medium truncate">{t.attendee_name ?? "Guest"}</div>
                  <div className="text-sm text-muted-foreground truncate">{t.attendee_email}</div>
                  <div className="font-mono text-xs mt-1">{t.ticket_code}</div>
                </div>
                <div className="flex items-center gap-2">
                  {t.check_in_status === "checked_in" ? (
                    <>
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Checked in
                      </Badge>
                      <Button variant="outline" size="sm" onClick={() => toggle(t)}>
                        <Undo2 className="h-4 w-4 mr-1" /> Undo
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={() => toggle(t)}>
                      <UserCheck className="h-4 w-4 mr-1" /> Check in
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
