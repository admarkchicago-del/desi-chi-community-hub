import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Row {
  id: string;
  ticket_code: string;
  attendee_name: string | null;
  attendee_email: string | null;
  check_in_status: string;
  tier_id: string;
  order_id: string;
}

export default function OrganizerAttendees() {
  const { id: eventId } = useParams();
  const [rows, setRows] = useState<Row[]>([]);
  const [orders, setOrders] = useState<Record<string, any>>({});
  const [tiers, setTiers] = useState<Record<string, string>>({});
  const [responses, setResponses] = useState<Record<string, any[]>>({});
  const [eventTitle, setEventTitle] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId) return;
    (async () => {
      setLoading(true);
      const [{ data: ev }, { data: ticketData }, { data: tierData }] = await Promise.all([
        supabase.from("events").select("title").eq("id", eventId).maybeSingle(),
        supabase.from("event_tickets").select("*").eq("event_id", eventId),
        supabase.from("event_ticket_tiers").select("id,name").eq("event_id", eventId),
      ]);
      setEventTitle(ev?.title ?? "Event");
      const tk = (ticketData ?? []) as Row[];
      setRows(tk);
      setTiers(Object.fromEntries((tierData ?? []).map((t: any) => [t.id, t.name])));

      const orderIds = [...new Set(tk.map((t) => t.order_id))];
      const ticketIds = tk.map((t) => t.id);
      if (orderIds.length) {
        const { data: o } = await supabase.from("event_orders").select("*").in("id", orderIds);
        setOrders(Object.fromEntries((o ?? []).map((x: any) => [x.id, x])));
      }
      if (ticketIds.length) {
        const { data: r } = await supabase.from("event_attendee_responses").select("*").in("ticket_id", ticketIds);
        const grouped: Record<string, any[]> = {};
        for (const row of r ?? []) {
          grouped[row.ticket_id] ??= [];
          grouped[row.ticket_id].push(row);
        }
        setResponses(grouped);
      }
      setLoading(false);
    })();
  }, [eventId]);

  const exportCsv = () => {
    const headers = ["Ticket Code", "Name", "Email", "Tier", "Payment Status", "Check-in", "Responses"];
    const lines = [headers.join(",")];
    for (const r of rows) {
      const order = orders[r.order_id];
      const resp = (responses[r.id] ?? []).map((x) => `${x.question_key}:${JSON.stringify(x.answer)}`).join(" | ");
      lines.push(
        [
          r.ticket_code,
          JSON.stringify(r.attendee_name ?? ""),
          JSON.stringify(r.attendee_email ?? ""),
          JSON.stringify(tiers[r.tier_id] ?? ""),
          order?.payment_status ?? "",
          r.check_in_status,
          JSON.stringify(resp),
        ].join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${eventTitle}-attendees.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header />
      <main className="container py-8">
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <p className="text-sm text-muted-foreground">Attendees</p>
            <h1 className="text-2xl md:text-3xl font-bold">{eventTitle}</h1>
          </div>
          <Button onClick={exportCsv} disabled={rows.length === 0}>
            <Download className="h-4 w-4 mr-1" /> Export CSV
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="text-center py-12 border rounded-2xl text-muted-foreground">No attendees yet.</div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="p-3">Attendee</th>
                  <th className="p-3">Tier</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Check-in</th>
                  <th className="p-3">Responses</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const order = orders[r.order_id];
                  const resp = responses[r.id] ?? [];
                  return (
                    <tr key={r.id} className="border-t align-top">
                      <td className="p-3">
                        <div className="font-medium">{r.attendee_name ?? "Guest"}</div>
                        <div className="text-muted-foreground">{r.attendee_email}</div>
                        <div className="font-mono text-xs mt-1">{r.ticket_code}</div>
                      </td>
                      <td className="p-3">{tiers[r.tier_id] ?? "—"}</td>
                      <td className="p-3">
                        <Badge variant={order?.payment_status === "paid" ? "default" : "outline"}>
                          {order?.payment_status ?? "—"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={r.check_in_status === "checked_in" ? "default" : "secondary"}>
                          {r.check_in_status === "checked_in" ? "Checked in" : "Pending"}
                        </Badge>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground max-w-xs">
                        {resp.length === 0 ? (
                          "—"
                        ) : (
                          <ul className="space-y-0.5">
                            {resp.map((x) => (
                              <li key={x.id}>
                                <span className="font-semibold capitalize">{x.question_key}:</span>{" "}
                                {typeof x.answer === "string" ? x.answer : JSON.stringify(x.answer)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
