/**
 * E1 — Trust & Data Foundation.
 *
 * Internal ticketing is DORMANT. The previous implementation fabricated
 * order ids (`mock-...`) and showed purchase confirmations even when no
 * order row existed. That flow is disabled until the ticketing activation
 * phase (payments are not integrated).
 *
 * The supporting components (TicketTierList, OrderSummary, CheckoutProviderPicker,
 * PromoCodeInput, SeatMapPlaceholder) and their database tables remain in the
 * codebase for that future phase — do not treat them as production-ready.
 */
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, ExternalLink, Info } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { useEvent } from "@/hooks/useEvents";

export default function EventTickets() {
  const { slug } = useParams();
  const { event, loading, error, notFound } = useEvent(slug);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-12 md:py-16 max-w-2xl">
        <Link to={`/events/${slug ?? ""}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-5">
          <ArrowLeft className="h-4 w-4" /> Back to event
        </Link>

        {loading && <p className="text-muted-foreground">Loading…</p>}

        {error && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
            <h1 className="text-lg font-bold">We couldn't load this event</h1>
            <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
          </div>
        )}

        {notFound && (
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <h1 className="text-lg font-bold">Event not found</h1>
            <p className="text-sm text-muted-foreground mt-1">
              This event may have been removed or isn't published yet.
            </p>
            <Link to="/events" className="text-primary text-sm mt-3 inline-block">← Browse events</Link>
          </div>
        )}

        {event && (
          <div className="rounded-2xl border border-border/60 bg-card p-6 md:p-8">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Info className="h-4 w-4" /> Registration
            </span>
            <h1 className="text-2xl font-bold mt-2">{event.title}</h1>
            <p className="text-sm text-muted-foreground mt-3">
              DesiHerald does not sell tickets for this event. Registration and any ticket
              purchase happen directly with the organizer.
            </p>

            <div className="mt-6 space-y-2">
              {event.external_url ? (
                <Button variant="hero" className="w-full h-12 rounded-xl" asChild>
                  <a href={event.external_url} target="_blank" rel="noreferrer noopener">
                    <ExternalLink className="h-4 w-4" /> Register on the organizer's page
                  </a>
                </Button>
              ) : (
                <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  The organizer hasn't shared a registration link yet. Check the event page for
                  contact details.
                </p>
              )}
              <Button variant="outline" className="w-full h-11 rounded-xl" asChild>
                <Link to={`/events/${event.slug}`}>
                  <CalendarPlus className="h-4 w-4" /> View event details
                </Link>
              </Button>
            </div>
          </div>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
}
