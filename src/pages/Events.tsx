import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Calendar as CalIcon, ArrowRight, Sparkles, Megaphone, Plus, Ticket,
  Video, DollarSign, Flame, MapPin, Loader2,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/events/EventCard";
import EventsSearchBar from "@/components/events/EventsSearchBar";
import { useEventsFacets, useEventsSearchResults, useEventsSearchState } from "@/hooks/useEventsSearch";
import { hasEventsIntent, locationLabel, type EventsSearchParams } from "@/lib/events/search";
import { EVENT_CATEGORIES } from "@/data/eventsMockData";
import { trackEvents, startEventsAnalytics } from "@/lib/analytics/eventsTrack";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import { citySlugify } from "@/lib/events/seo";
import eventDiwali from "@/assets/event-diwali.jpg";

/* --------------------------------- rows --------------------------------- */

const EventRow = ({
  title, subtitle, icon: Icon, params, surface, viewAllHref, limit = 6,
}: {
  title: string; subtitle?: string; icon?: any;
  params: EventsSearchParams; surface: string; viewAllHref?: string; limit?: number;
}) => {
  const { rows, loading } = useEventsSearchResults({ ...params, pageSize: limit }, { surface });
  if (loading || rows.length === 0) return null;
  return (
    <section className="py-10 md:py-12">
      <div className="container">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight inline-flex items-center gap-2">
              {Icon && <Icon className="h-6 w-6 text-primary" />} {title}
            </h2>
            {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          {viewAllHref && (
            <Link to={viewAllHref} className="hidden md:inline-flex items-center text-sm font-semibold text-primary gap-1 hover:gap-2 transition-all">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
          {rows.map((e, i) => <EventCard key={e.id} event={e} surface={surface} position={i} />)}
        </div>
      </div>
    </section>
  );
};

const CtaTriple = () => {
  const cards = [
    { icon: Plus, t: "Submit Event", s: "List your event for the community in under 2 minutes.", href: "/events/submit", variant: "hero" as const },
    { icon: Ticket, t: "Become an Organizer", s: "Set up your organizer profile and manage every event in one place.", href: "/dashboard/events/organizer" },
    { icon: Megaphone, t: "Promote Your Event", s: "Featured placement, newsletter and social boosts.", href: "/events/promote" },
  ];
  return (
    <section className="py-10 md:py-14 bg-muted/30">
      <div className="container">
        <div className="grid md:grid-cols-3 gap-5">
          {cards.map(({ icon: Icon, t, s, href, variant }) => (
            <div key={t} className="rounded-2xl bg-card border border-border/60 p-6 flex flex-col">
              <span className="h-11 w-11 grid place-items-center rounded-xl bg-primary/10 text-primary mb-4">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="text-sm text-muted-foreground mt-1 flex-1">{s}</p>
              <Link to={href} className="mt-4">
                <Button variant={variant ?? "outline"} className="w-full rounded-xl">
                  {t} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* --------------------------------- page --------------------------------- */

const Events = () => {
  const { params, apply, reset } = useEventsSearchState();
  const searching = hasEventsIntent(params);
  const results = useEventsSearchResults(params, { surface: "events_results", enabled: searching });
  const { data: facets } = useEventsFacets(params.city || undefined, params.state || undefined);

  useEffect(() => {
    startEventsAnalytics();
    trackEvents({ type: "events_view", surface: "events_hub" });
  }, []);

  const where = locationLabel(params);
  const heading = useMemo(() => {
    const cat = EVENT_CATEGORIES.find((c) => c.value === params.category)?.label;
    const bits = [cat ? `${cat} events` : "Events", where ? `in ${where}` : ""].filter(Boolean);
    return params.q ? `“${params.q}” ${bits.join(" ").toLowerCase()}` : bits.join(" ");
  }, [params.category, params.q, where]);

  useDocumentMeta({
    title: searching
      ? `${heading} | DesiHerald Events`
      : "Desi Events Near You — Festivals, Garba, Networking | DesiHerald",
    description:
      "Find real South Asian community events — Diwali melas, Garba nights, religious gatherings, food festivals, business networking and family classes. Submitted by organizers, reviewed by DesiHerald.",
    canonicalPath: "/events",
    noindex: searching,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "DesiHerald Events",
      description: "South Asian community events across the United States.",
    },
  });

  const totalLive = facets?.total ?? 0;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      {/* Hero + canonical search */}
      <section className="relative">
        <div className="absolute inset-0">
          <img src={eventDiwali} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-secondary/95 via-secondary/80 to-secondary/40" />
        </div>
        <div className="relative container py-14 md:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-white/90 text-xs font-semibold backdrop-blur border border-white/20">
              <CalIcon className="h-3.5 w-3.5" /> DesiHerald Events
            </span>
            <h1 className="mt-4 text-3xl md:text-5xl font-bold tracking-tight text-white">
              Find what's happening in your community
            </h1>
            <p className="mt-3 text-white/85 md:text-lg">
              {totalLive > 0
                ? `${totalLive} upcoming ${totalLive === 1 ? "event" : "events"} published by real organizers.`
                : "Cultural, religious, food, business and family events — published by real organizers."}
            </p>
          </div>
          <div className="mt-8 max-w-5xl">
            <EventsSearchBar params={params} apply={apply} mode="hero" />
          </div>
        </div>
      </section>

      {/* Category chips — always a browse path, never a dead end */}
      <section className="py-6 border-b border-border/60 bg-card/50">
        <div className="container">
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
            <button
              onClick={() => apply({ category: "" })}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-smooth ${
                !params.category ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-primary/10 hover:text-primary"
              }`}
            >
              All
            </button>
            {EVENT_CATEGORIES.map((c) => {
              const count = facets?.categories.find((x) => x.category === c.value)?.count ?? 0;
              return (
                <button
                  key={c.value}
                  onClick={() => { apply({ category: c.value }); trackEvents({ type: "events_category_viewed", category: c.value }); }}
                  className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-smooth ${
                    params.category === c.value ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-primary/10 hover:text-primary"
                  }`}
                >
                  {c.label}{count > 0 && <span className="ml-1.5 opacity-70">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {searching ? (
        /* ------------------------- results mode ------------------------- */
        <section className="py-8 md:py-12">
          <div className="container">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{heading}</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {results.loading ? "Searching…" : `${results.total} ${results.total === 1 ? "event" : "events"} found`}
                </p>
              </div>
              <Button variant="outline" className="rounded-xl" onClick={reset}>Clear search</Button>
            </div>

            {results.loading && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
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

            {results.error && (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
                <h3 className="text-lg font-bold">We couldn't load events</h3>
                <p className="text-sm text-muted-foreground mt-1">Please try again in a moment.</p>
                <Button variant="outline" className="mt-4 rounded-xl" onClick={() => results.refetch()}>Try again</Button>
              </div>
            )}

            {!results.loading && !results.error && results.rows.length === 0 && (
              <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
                <CalIcon className="h-8 w-8 mx-auto text-muted-foreground" />
                <h3 className="text-lg font-bold mt-3">No events match this search</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                  {where
                    ? `Nothing published in ${where} for these filters yet. Try clearing the location or widening the dates.`
                    : "Try a different keyword or widen the date range."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {where && (
                    <Button variant="outline" className="rounded-xl" onClick={() => apply({ city: "", state: "", zip: "", lat: null, lng: null })}>
                      Search all locations
                    </Button>
                  )}
                  {(params.when ?? "upcoming") !== "upcoming" && (
                    <Button variant="outline" className="rounded-xl" onClick={() => apply({ when: "upcoming" })}>
                      Any date
                    </Button>
                  )}
                  <Link to="/events/submit"><Button variant="hero" className="rounded-xl">Submit an event</Button></Link>
                </div>
              </div>
            )}

            {results.rows.length > 0 && (
              <>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
                  {results.rows.map((e, i) => (
                    <EventCard key={e.id} event={e} surface="events_results" position={(params.page ?? 1 - 1) * 24 + i} />
                  ))}
                </div>
                {results.total > results.rows.length && (
                  <div className="mt-8 flex items-center justify-center gap-3">
                    <Button
                      variant="outline" className="rounded-xl"
                      disabled={(params.page ?? 1) <= 1}
                      onClick={() => apply({ page: (params.page ?? 1) - 1 })}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {params.page ?? 1} of {Math.max(1, Math.ceil(results.total / 24))}
                    </span>
                    <Button
                      variant="outline" className="rounded-xl"
                      disabled={(params.page ?? 1) >= Math.ceil(results.total / 24)}
                      onClick={() => apply({ page: (params.page ?? 1) + 1 })}
                    >
                      Next {results.fetching && <Loader2 className="h-3 w-3 animate-spin" />}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      ) : (
        /* -------------------------- browse mode -------------------------- */
        <>
          {totalLive === 0 && (
            <div className="container py-12">
              <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
                <CalIcon className="h-8 w-8 mx-auto text-muted-foreground" />
                <h2 className="text-lg font-bold mt-3">No upcoming events published yet</h2>
                <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                  DesiHerald only shows events approved by our team. Be the first organizer to put your
                  community event in front of thousands of readers.
                </p>
                <Link to="/events/submit" className="inline-block mt-4">
                  <Button variant="hero" className="rounded-xl">Submit an event</Button>
                </Link>
              </div>
            </div>
          )}

          <EventRow title="Featured events" icon={Flame} surface="events_hub_featured" params={{ featuredOnly: true }} />
          <EventRow title="Happening this weekend" subtitle="Plans for the next few days" surface="events_hub_weekend" params={{ when: "weekend" }} />
          <EventRow title="Upcoming events" surface="events_hub_upcoming" params={{}} />
          <EventRow title="Free events" icon={DollarSign} surface="events_hub_free" params={{ freeOnly: true }} />
          <EventRow title="Ticketed & registration events" icon={Ticket} surface="events_hub_ticketed" params={{ freeOnly: false, featuredOnly: false, sort: "date" }} limit={3} />
          <EventRow title="Virtual & hybrid events" icon={Video} surface="events_hub_virtual" params={{ virtualOnly: true }} />
          <EventRow title="Sponsored events" icon={Sparkles} surface="events_hub_sponsored" params={{ featuredOnly: true, sort: "newest" }} limit={3} />

          {/* City strip — only cities with real inventory become landing pages */}
          {facets && facets.cities.length > 0 && (
            <section className="py-10 md:py-12 border-t border-border/60">
              <div className="container">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight inline-flex items-center gap-2">
                  <MapPin className="h-6 w-6 text-primary" /> Browse events by city
                </h2>
                <div className="mt-5 flex flex-wrap gap-2">
                  {facets.cities.map((c) => (
                    <Link
                      key={`${c.city}-${c.state}`}
                      to={`/events/in/${citySlugify(c.city, c.state)}`}
                      className="px-4 py-2 rounded-full bg-muted hover:bg-primary/10 hover:text-primary text-sm font-semibold transition-smooth"
                    >
                      {c.city}{c.state ? `, ${c.state}` : ""} <span className="opacity-70">{c.count}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <CtaTriple />
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Events;
