import { externalEmbedsDisabled } from "@/lib/staging/environment"; // STAGING-ONLY hunk
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Globe, MapPin, Phone } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import EventCard from "@/components/events/EventCard";
import { supabase } from "@/integrations/supabase/client";
import { useEvents } from "@/hooks/useEvents";

interface Venue {
  id: string;
  slug: string;
  name: string;
  description?: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  website?: string;
  cover_image?: string;
}

const VenueDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [loading, setLoading] = useState(true);
  const { events } = useEvents();

  useEffect(() => {
    if (!slug) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("event_venues")
        .select("id,owner_id,slug,name,description,address,city,state,zip,latitude,longitude,website,cover_image,gallery,capacity,created_at,updated_at")
        .eq("slug", slug)
        .maybeSingle();
      setVenue((data as Venue) ?? null);
      setLoading(false);
    })();
  }, [slug]);

  const venueEvents = useMemo(
    () => events.filter((e) => venue && e.location.toLowerCase().includes(venue.name.toLowerCase())),
    [events, venue]
  );

  const mapUrl = useMemo(() => {
    if (!venue) return "";
    const q = encodeURIComponent(venue.address || `${venue.name}, ${venue.city ?? ""}`);
    return `https://www.google.com/maps?q=${q}&output=embed`;
  }, [venue]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center text-muted-foreground">Loading venue…</div>
        <Footer />
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Venue not found</h1>
          <Link to="/events" className="text-primary mt-4 inline-block">← Back to events</Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="relative">
        {venue.cover_image && (
          <div className="absolute inset-0">
            <img src={venue.cover_image} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/70 to-secondary/30" />
          </div>
        )}
        <div className={`relative container py-12 md:py-16 ${venue.cover_image ? "text-white" : ""}`}>
          <Link to="/events" className="inline-flex items-center gap-1.5 opacity-80 hover:opacity-100 text-sm font-medium mb-6">
            <ArrowLeft className="h-4 w-4" /> All events
          </Link>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">{venue.name}</h1>
          {venue.address && (
            <p className="mt-3 inline-flex items-center gap-2">
              <MapPin className="h-4 w-4" /> {venue.address}
            </p>
          )}
        </div>
      </section>

      <section className="py-10 md:py-12">
        <div className="container grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {venue.description && <p className="text-base text-foreground/85 leading-relaxed">{venue.description}</p>}
            <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-border/50">
              {externalEmbedsDisabled() ? <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">Map disabled in staging</div> : (
              <iframe src={mapUrl} width="100%" height="100%" style={{ border: 0 }} loading="lazy" title={venue.name} />)}
            </div>
          </div>
          <aside className="rounded-2xl bg-card border border-border/60 p-5 space-y-3 h-fit">
            {venue.phone && <a href={`tel:${venue.phone}`} className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-primary" /> {venue.phone}</a>}
            {venue.website && <a href={venue.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-primary"><Globe className="h-4 w-4" /> Visit website</a>}
          </aside>
        </div>
      </section>

      {venueEvents.length > 0 && (
        <section className="py-10 md:py-14 bg-muted/30">
          <div className="container">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-5">Upcoming at {venue.name}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {venueEvents.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </div>
        </section>
      )}

      <Footer />
      <MobileNav />
    </div>
  );
};

export default VenueDetail;
