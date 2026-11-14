import { externalEmbedsDisabled } from "@/lib/staging/environment"; // STAGING-ONLY hunk
import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CalendarPlus, MapPin, Clock, Share2, Flag, Ticket, Video, Sparkles,
  Flame, ArrowLeft, Globe, Mail, ExternalLink, Navigation, Store, Tag, Film, Plus, Megaphone,
} from "lucide-react";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useEvent, useEvents } from "@/hooks/useEvents";
import { buildIcs, downloadIcs, formatFullDateTime, formatPrice } from "@/lib/eventFormat";
import EventCard from "@/components/events/EventCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import { eventJsonLd, eventPath } from "@/lib/events/seo";
import { trackEvents } from "@/lib/analytics/eventsTrack";
import EntityReelsStrip from "@/components/reels/EntityReelsStrip";

const EventDetail = () => {
  const { slug } = useParams();
  const { event, loading } = useEvent(slug);
  const { events: related } = useEvents({ category: event?.category, limit: 4 });
  const { user } = useAuth();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [rsvpOpen, setRsvpOpen] = useState(false);

  const mapUrl = useMemo(() => {
    if (!event) return "";
    const q = encodeURIComponent(event.address || `${event.location}, ${event.city}`);
    return `https://www.google.com/maps?q=${q}&output=embed`;
  }, [event]);

  /** An event is over once its end time (or start + 3h) has passed. */
  const hasEnded = useMemo(() => {
    if (!event) return false;
    const end = event.ends_at ? new Date(event.ends_at) : new Date(new Date(event.starts_at).getTime() + 3 * 3600_000);
    return end.getTime() < Date.now();
  }, [event]);

  const cancelled = Boolean((event as any)?.cancelled_at);

  useDocumentMeta({media:{module:"events",recordId:event?.id,role:"poster"},
    title: event
      ? `${event.title} — ${event.city || "Events"} | DesiHerald`
      : "Event | DesiHerald",
    description:
      event?.description?.slice(0, 155) ||
      "Community event details, dates, venue and organizer information on DesiHerald.",
    canonicalPath: event ? eventPath(event.slug) : undefined,
    image: event?.cover_image || null,
    // Ended or cancelled events stay reachable, but must not be indexed.
    noindex: !event || hasEnded || cancelled,
    jsonLd: event
      ? eventJsonLd({
          title: event.title,
          slug: event.slug,
          description: event.description,
          cover_image: event.cover_image,
          starts_at: event.starts_at,
          ends_at: event.ends_at ?? null,
          location: event.location,
          address: event.address ?? null,
          city: event.city,
          state: event.state,
          zip: (event as any).zip ?? null,
          is_virtual: event.is_virtual,
          is_hybrid: event.is_hybrid,
          virtual_url: event.virtual_url ?? null,
          is_free: event.is_free,
          price_from_cents: event.price_from_cents ?? null,
          external_url: (event as any).external_url ?? null,
          cancelled_at: (event as any).cancelled_at ?? null,
          organizer_name: event.organizer?.name ?? null,
        })
      : null,
  });

  useEffect(() => {
    if (!event) return;
    trackEvents({
      type: "event_detail_view",
      event_id: event.id,
      category: event.category,
      city: event.city,
      state: event.state,
      surface: "event_detail",
      metadata: { ended: hasEnded, cancelled },
    });
  }, [event?.id, hasEnded, cancelled]);


  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center text-muted-foreground">Loading event…</div>
        <Footer />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Event not found</h1>
          <Link to="/events" className="text-primary mt-4 inline-block">← Back to events</Link>
        </div>
        <Footer />
      </div>
    );
  }

  const handleAddToCalendar = () => {
    const ics = buildIcs({
      title: event.title,
      description: event.description_long,
      location: event.address || `${event.location}, ${event.city}`,
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      url: window.location.href,
    });
    downloadIcs(`${event.slug}.ics`, ics);
    toast.success("Calendar invite downloaded");
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: event.title, url }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(url); toast.success("Link copied"); } catch {}
  };

  const handleReport = async () => {
    if (!user) { toast.info("Please sign in to report an event"); return; }
    if (!reportReason.trim()) { toast.error("Please add a reason"); return; }
    try {
      const { error } = await supabase.from("event_reports").insert({
        event_id: event.id,
        user_id: user.id,
        reason: reportReason,
        details: reportDetails || null,
      });
      if (error) throw error;
      toast.success("Report submitted. Thanks for keeping the community safe.");
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
    } catch (e: any) {
      toast.error(e.message ?? "Could not submit report");
    }
  };

  const startsAt = formatFullDateTime(event.starts_at);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />


      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-0">
          <ResolvedMedia module="events" recordId={event.id} role="poster" src={event.cover_image} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/70 to-secondary/30" />
        </div>
        <div className="relative container py-12 md:py-16 lg:py-20">
          <Link to="/events" className="inline-flex items-center gap-1.5 text-white/80 hover:text-white text-sm font-medium mb-6">
            <ArrowLeft className="h-4 w-4" /> All events
          </Link>
          <div className="flex flex-wrap gap-2 mb-4">
            {event.is_featured && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-[11px] font-bold uppercase tracking-wider">
                <Flame className="h-3 w-3" /> Featured
              </span>
            )}
            {event.is_sponsored && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="h-3 w-3" /> Sponsored {event.sponsor_label ? `· ${event.sponsor_label}` : ""}
              </span>
            )}
            {(event.is_virtual || event.is_hybrid) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white text-[11px] font-bold uppercase tracking-wider border border-white/20 backdrop-blur">
                <Video className="h-3 w-3" /> {event.is_hybrid ? "Hybrid" : "Virtual"}
              </span>
            )}
            <Link
              to={`/events/category/${event.category}`}
              className="px-2.5 py-1 rounded-full bg-white/15 text-white text-[11px] font-bold uppercase tracking-wider border border-white/20 backdrop-blur capitalize hover:bg-white/25"
            >
              {event.category}
            </Link>
          </div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white leading-tight max-w-3xl">
            {event.title}
          </h1>
          <div className="mt-5 flex flex-wrap gap-4 text-white/90 text-sm">
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> {startsAt}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary" /> {event.location} · {event.city}</span>
          </div>
        </div>
      </section>

      {/* Body */}
      <section className="py-10 md:py-12">
        <div className="container grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {(event as any).cancelled_at && (
              <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4">
                <div className="font-bold text-destructive">This event has been cancelled</div>
                {(event as any).cancellation_reason && (
                  <p className="text-sm text-muted-foreground mt-1">{(event as any).cancellation_reason}</p>
                )}
              </div>
            )}
            {!(event as any).cancelled_at && hasEnded && (
              <div className="rounded-2xl border border-border bg-muted/40 p-4">
                <div className="font-bold">This event has ended</div>
                <p className="text-sm text-muted-foreground mt-1">
                  It took place on {startsAt}. Browse{" "}
                  <Link to="/events" className="text-primary font-semibold">upcoming events</Link> instead.
                </p>
              </div>
            )}
            <div className="prose prose-neutral max-w-none">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-3">About this event</h2>
              <p className="text-base text-foreground/85 leading-relaxed whitespace-pre-line">{event.description_long}</p>
            </div>

            {event.gallery.length > 1 && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3">Gallery</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {event.gallery.map((g, i) => (
                    <ResolvedMedia key={i} src={g} alt="" className="aspect-video object-cover rounded-xl" />
                  ))}
                </div>
              </div>
            )}

            {event.tags.length > 0 && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {event.tags.map((t) => (
                    <span key={t} className="px-2.5 py-1 rounded-full bg-muted text-xs font-medium">#{t}</span>
                  ))}
                </div>
              </div>
            )}

            {!event.is_virtual && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider mb-3">Location</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  <strong className="text-foreground">{event.location}</strong>
                  {event.address ? ` — ${event.address}` : ""}
                </p>
                <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-border/50">
                  {externalEmbedsDisabled() ? <div className="flex h-full items-center justify-center bg-muted text-sm text-muted-foreground">Map disabled in staging</div> : (
                  <iframe
                    src={mapUrl}
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    title={`Map of ${event.location}`}
                  />)}
                </div>
              </div>
            )}

            {(event.is_virtual || event.is_hybrid) && event.virtual_url && (
              <div className="rounded-2xl border border-border/60 bg-card p-5">
                <h3 className="text-sm font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                  <Video className="h-4 w-4 text-primary" /> Virtual access
                </h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Stream link will be shared with registered attendees.
                </p>
                <a
                  href={event.virtual_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-primary inline-flex items-center gap-1.5"
                >
                  Open live stream <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <aside className="space-y-5">
            <div className="rounded-2xl bg-card border border-border/60 p-5 md:p-6 sticky top-24">
              <div className="mb-4">
                <div className="text-2xl font-bold">
                  {event.is_free ? "Free" : formatPrice(event.price_from_cents, event.price_to_cents)}
                </div>
                {!event.is_free && <p className="text-xs text-muted-foreground">per ticket</p>}
              </div>

              <div className="space-y-2">
                {/* E1: internal ticketing is dormant — registration happens with the organizer. */}
                <Button variant="hero" size="lg" className="w-full h-12 rounded-xl" asChild>
                  <Link to={`/events/${event.slug}/tickets`}>
                    <Ticket className="h-4 w-4" /> How to register
                  </Link>
                </Button>

                {!event.is_virtual && (event.address || event.location) && (
                  <Button variant="outline" className="w-full h-11 rounded-xl" asChild>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(event.address || `${event.location}, ${event.city}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Navigation className="h-4 w-4" /> Get directions
                    </a>
                  </Button>
                )}
                <Button variant="outline" className="w-full h-11 rounded-xl" onClick={handleAddToCalendar}>
                  <CalendarPlus className="h-4 w-4" /> Add to calendar
                </Button>
                <Button variant="outline" className="w-full h-11 rounded-xl" onClick={handleShare}>
                  <Share2 className="h-4 w-4" /> Share
                </Button>
              </div>

              {/* Linked content */}
              {(event.business_slug || event.venue_slug || event.deal_slug || event.reel_slug) && (
                <div className="mt-5 pt-5 border-t border-border/60 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Linked on DesiHerald</h4>
                  {event.business_slug && (
                    <Button variant="ghost" size="sm" className="w-full justify-start h-9 rounded-lg" asChild>
                      <Link to={`/directory/${event.business_slug}`}><Store className="h-4 w-4" /> View business</Link>
                    </Button>
                  )}
                  {event.venue_slug && (
                    <Button variant="ghost" size="sm" className="w-full justify-start h-9 rounded-lg" asChild>
                      <Link to={`/venues/${event.venue_slug}`}><MapPin className="h-4 w-4" /> View venue</Link>
                    </Button>
                  )}
                  {event.deal_slug && (
                    <Button variant="ghost" size="sm" className="w-full justify-start h-9 rounded-lg" asChild>
                      <Link to={`/deals`}><Tag className="h-4 w-4" /> Related deal</Link>
                    </Button>
                  )}
                  {event.reel_slug && (
                    <Button variant="ghost" size="sm" className="w-full justify-start h-9 rounded-lg" asChild>
                      <Link to={`/reels`}><Film className="h-4 w-4" /> Watch reel</Link>
                    </Button>
                  )}
                </div>
              )}

              <div className="mt-5 pt-5 border-t border-border/60 grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="h-9 rounded-lg" asChild>
                  <Link to={`/events/submit?category=${event.category}`}><Plus className="h-3.5 w-3.5" /> Similar event</Link>
                </Button>
                <Button variant="outline" size="sm" className="h-9 rounded-lg" asChild>
                  <Link to={`/events/promote?event=${event.slug}`}><Megaphone className="h-3.5 w-3.5" /> Promote</Link>
                </Button>
              </div>


              <div className="mt-5 pt-5 border-t border-border/60 space-y-2 text-sm">
                <div className="flex items-start gap-2">
                  <Clock className="h-4 w-4 text-primary mt-0.5" />
                  <div>
                    <div className="font-semibold">{startsAt}</div>
                    {event.ends_at && (
                      <div className="text-muted-foreground text-xs">to {formatFullDateTime(event.ends_at)}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-primary mt-0.5" />
                  <div>
                    <div className="font-semibold">{event.location}</div>
                    <div className="text-muted-foreground text-xs">{event.address ?? event.city}</div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-5 border-t border-border/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Organizer</h4>
                <div className="font-semibold inline-flex items-center gap-1.5">
                  {event.organizer.name}
                  {(event as any).organizer_verified && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Verified</span>
                  )}
                </div>
                {event.organizer.website && (
                  <a href={event.organizer.website} target="_blank" rel="noreferrer" className="text-xs text-primary inline-flex items-center gap-1 mt-1">
                    <Globe className="h-3 w-3" /> Website
                  </a>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  Contact the organizer through their registration page or website.
                </p>
              </div>

              <button
                onClick={() => setReportOpen(true)}
                className="mt-5 pt-5 border-t border-border/60 text-xs text-muted-foreground hover:text-destructive inline-flex items-center gap-1.5 w-full justify-center"
              >
                <Flag className="h-3.5 w-3.5" /> Report this event
              </button>
            </div>
          </aside>
        </div>
      </section>

      <section className="container py-6">
        <EntityReelsStrip kind="event" entityId={event.id} title="Reels from this event" />
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="py-10 md:py-14 bg-muted/30">
          <div className="container">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-5">Related events</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {related.filter((r) => r.id !== event.id).slice(0, 3).map((r) => (
                <EventCard key={r.id} event={r} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* E1: RSVP is not persisted yet — never claim a booking was recorded. */}
      <Dialog open={rsvpOpen} onOpenChange={setRsvpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registration</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              DesiHerald doesn't take RSVPs or ticket payments for this event. Registration is
              handled directly by the organizer.
            </p>
            {(event as any).external_url && (
              <Button variant="hero" className="w-full" asChild>
                <a
                  href={(event as any).external_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() => trackEvents({ type: "event_registration_clicked", event_id: event.id, surface: "event_detail" })}
                >
                  Go to the organizer's registration page
                </a>
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRsvpOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Report dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this event</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Reason (e.g. spam, misleading, cancelled)" value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
            <Textarea placeholder="Additional details (optional)" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} rows={4} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReport}>Submit report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default EventDetail;
