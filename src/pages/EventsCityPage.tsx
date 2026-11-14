import { Link, useParams, useSearchParams } from "react-router-dom";
import { useEffect, useMemo } from "react";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/events/EventCard";
import EventsSearchBar from "@/components/events/EventsSearchBar";
import { useEventsFacets, useEventsSearchResults, useEventsSearchState } from "@/hooks/useEventsSearch";
import { EVENT_CATEGORIES } from "@/data/eventsMockData";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import {
  citySlugify, eventCityPath, eventsCityIndexable, hasEventsFilterParams, parseCitySlug,
} from "@/lib/events/seo";
import { trackEvents } from "@/lib/analytics/eventsTrack";

/**
 * Programmatic city landing page (E3 SEO).
 *
 * A city URL only exists as an indexable page when real published inventory
 * backs it — thin cities render, but are marked noindex.
 */
const EventsCityPage = () => {
  const { citySlug } = useParams<{ citySlug: string }>();
  const [sp] = useSearchParams();
  const { city, state } = useMemo(() => parseCitySlug(citySlug ?? ""), [citySlug]);
  const { params, apply } = useEventsSearchState(false);

  const searchParams = { ...params, city, state: state ?? "" };
  const { rows, total, loading, error, refetch } = useEventsSearchResults(searchParams, {
    surface: "events_city_page",
  });
  const { data: facets } = useEventsFacets(city, state ?? undefined);

  useEffect(() => {
    trackEvents({ type: "events_city_viewed", city, state, surface: "events_city_page" });
  }, [city, state]);

  const label = state ? `${city}, ${state}` : city;
  const indexable = eventsCityIndexable({
    known: !!city,
    filtered: hasEventsFilterParams(sp),
    eventCount: total,
  });

  useDocumentMeta({
    title: `Desi Events in ${label} — Festivals, Garba & Community | DesiHerald`,
    description: `Upcoming South Asian community events in ${label}: cultural festivals, religious gatherings, food events, business networking and family classes.`,
    canonicalPath: eventCityPath(city, state),
    noindex: !indexable,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `Events in ${label}`,
      about: { "@type": "City", name: city },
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
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight inline-flex items-center gap-2">
            <MapPin className="h-8 w-8 text-primary" /> Events in {label}
          </h1>
          <p className="mt-3 text-muted-foreground">
            {loading ? "Loading events…" : `${total} upcoming ${total === 1 ? "event" : "events"} in ${label}`}
          </p>
          <div className="mt-6 max-w-5xl">
            <EventsSearchBar params={searchParams} apply={apply} />
          </div>
        </div>
      </section>

      {facets && facets.categories.length > 0 && (
        <section className="py-6 border-b border-border/60 bg-card/50">
          <div className="container flex flex-wrap gap-2">
            {facets.categories.map((c) => {
              const meta = EVENT_CATEGORIES.find((x) => x.value === c.category);
              return (
                <button
                  key={c.category}
                  onClick={() => apply({ category: c.category })}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-smooth ${
                    params.category === c.category
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-primary/10 hover:text-primary"
                  }`}
                >
                  {meta?.label ?? c.category} <span className="opacity-70">{c.count}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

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
              <h2 className="text-lg font-bold">We couldn't load events for {label}</h2>
              <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetch()}>Try again</Button>
            </div>
          )}

          {!loading && !error && rows.length === 0 && (
            <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
              <CalendarDays className="h-8 w-8 mx-auto text-muted-foreground" />
              <h2 className="text-lg font-bold mt-3">No events published in {label} yet</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                We only show approved events from real organizers. Browse nearby cities or be the first here.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link to="/events"><Button variant="outline" className="rounded-xl">Browse all events</Button></Link>
                <Link to="/events/submit"><Button variant="hero" className="rounded-xl">Submit an event</Button></Link>
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
              {rows.map((e, i) => <EventCard key={e.id} event={e} surface="events_city_page" position={i} />)}
            </div>
          )}

          {facets && facets.cities.length > 1 && (
            <div className="mt-12">
              <h2 className="text-lg font-bold">Nearby cities with events</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {facets.cities
                  .filter((c) => c.city.toLowerCase() !== city.toLowerCase())
                  .slice(0, 12)
                  .map((c) => (
                    <Link
                      key={`${c.city}-${c.state}`}
                      to={eventCityPath(c.city, c.state)}
                      className="px-4 py-2 rounded-full bg-muted hover:bg-primary/10 hover:text-primary text-sm font-semibold transition-smooth"
                    >
                      {c.city}{c.state ? `, ${c.state}` : ""} <span className="opacity-70">{c.count}</span>
                    </Link>
                  ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default EventsCityPage;
