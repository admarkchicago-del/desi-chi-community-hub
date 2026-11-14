/**
 * E1 — Trust & Data Foundation.
 *
 * This screen previously rendered a full "order confirmation" from a
 * sessionStorage snapshot, which meant a confirmation could be shown for an
 * order that never persisted. It now reads the real order from the database
 * and shows nothing confirmatory when no persisted order exists.
 *
 * Internal ticketing remains DORMANT during E1 — no new orders are created.
 */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Ticket } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface OrderRow {
  id: string;
  buyer_name: string | null;
  buyer_email: string | null;
  total_cents: number | null;
  payment_status: string | null;
}

export default function EventConfirmation() {
  const { slug, orderId } = useParams();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!orderId) {
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("event_orders")
        .select("id, buyer_name, buyer_email, total_cents, payment_status")
        .eq("id", orderId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        console.error("[events] order lookup failed", error);
        setFailed(true);
      } else {
        setOrder((data as OrderRow) ?? null);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [orderId]);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-14 max-w-xl">
        {loading && <p className="text-muted-foreground">Loading…</p>}

        {!loading && failed && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <h1 className="text-lg font-bold">We couldn't look up this order</h1>
            <p className="text-sm text-muted-foreground mt-1">Please try again shortly.</p>
          </div>
        )}

        {!loading && !failed && !order && (
          <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
            <Ticket className="h-8 w-8 mx-auto text-muted-foreground" />
            <h1 className="text-lg font-bold mt-3">No order found</h1>
            <p className="text-sm text-muted-foreground mt-1">
              There's no registration or ticket order on record for this link. DesiHerald does not
              currently process ticket payments — registration happens with the organizer.
            </p>
            <Link to={slug ? `/events/${slug}` : "/events"} className="inline-block mt-4">
              <Button variant="outline" className="rounded-xl">Back to event</Button>
            </Link>
          </div>
        )}

        {!loading && order && (
          <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
            <CheckCircle2 className="h-8 w-8 mx-auto text-primary" />
            <h1 className="text-lg font-bold mt-3">Order {order.id.slice(0, 8)}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Status: {order.payment_status ?? "unknown"}
              {order.buyer_email ? ` · ${order.buyer_email}` : ""}
            </p>
            <Link to={slug ? `/events/${slug}` : "/events"} className="inline-block mt-4">
              <Button variant="outline" className="rounded-xl">Back to event</Button>
            </Link>
          </div>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
}
