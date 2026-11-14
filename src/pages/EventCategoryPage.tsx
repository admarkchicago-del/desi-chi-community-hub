import { Link, useParams, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft, CalendarDays } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/events/EventCard";
import EventsSearchBar from "@/components/events/EventsSearchBar";
import { useEventsSearchResults, useEventsSearchState } from "@/hooks/useEventsSearch";
import { EVENT_CATEGORIES } from "@/data/eventsMockData";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import {
  eventsCategoryIndexable, hasEventsFilterParams, eventCategoryPath,
} from "@/lib/events/seo";
import { trackEvents } from "@/lib/analytics/eventsTrack";

const EventCategoryPage = () => {
  const { category } = useParams<{ category: string }>();
  const [sp] = useSearchParams();
  const known = EVENT_CATEGORIES.find((c) => c.value === category);
  const { params, apply } = useEventsSearchState();

  const searchParams = { ...params, category: known?.value ?? category ?? "" };
  const { rows, total, loading, error, refetch } = useEventsSearchResults(searchParams, {
    surface: "events_category_page",
  });

  useEffect(() => {
    if (known) trackEvents({ type: "events_category_viewed", category: known.value, surface: "events_category_page" });
  }, [known]);

  const label = known?.label ?? "Events";
  const indexable = eventsCategoryIndexable({
    known: !!known,
    filtered: hasEventsFilterParams(sp),
    eventCount: total,
  });

  useDocumentMeta({
    title: `${label} Events Near You | DesiHerald`,
    description: `Upcoming ${label.toLowerCase()} events in the South Asian community — dates, venues and organizer details, published on DesiHerald.`,
    canonicalPath: eventCategoryPath(known?.value ?? category ?? ""),
    noindex: !indexable,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${label} events`,
      about: { "@type": "Thing", name: label },
    },
  });

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="bg-muted/30 border-b border-border/60">
        <div className="container py-10 md:py-14">
          <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4" /> All events
          </Link>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">{label} events</h1>
          <p className="mt-3 text-muted-foreground">
            {loading ? `${label} category` : `${total} upcoming ${total === 1 ? "event" : "events"}`}
          </p>
          <div className="mt-6 max-w-5xl">
            <EventsSearchBar params={searchParams} apply={apply} />
          </div>
        </div>
      </section>

      <section className="py-10 md:py-14">
        <div className="container">
          {loading && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border/50 overflow-hidden">
                  <div className="aspect-[16/10] bg-muted animate-pulse" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 w-3/4 bg-muted rounded animate-pulse" />
                    <div className="h-3 w-1/2 bg-muted rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && !loading && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
              <h2 className="text-lg font-bold">We couldn't load these events</h2>
              <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetch()}>Try again</Button>
            </div>
          )}

          {!loading && !error && rows.length === 0 && (
            <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
              <CalendarDays className="h-8 w-8 mx-auto text-muted-foreground" />
              <h2 className="text-lg font-bold mt-3">No {label.toLowerCase()} events published yet</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                Nothing approved in this category right now. Browse all events, or submit yours.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link to="/events"><Button variant="outline" className="rounded-xl">Browse all events</Button></Link>
                <Link to="/events/submit"><Button variant="hero" className="rounded-xl">Submit an event</Button></Link>
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
              {rows.map((e, i) => <EventCard key={e.id} event={e} surface="events_category_page" position={i} />)}
            </div>
          )}
        </div>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default EventCategoryPage;
