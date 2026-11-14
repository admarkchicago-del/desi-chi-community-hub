import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check, Sparkles, Flame, Megaphone, Mail, Video, Share2, Ticket, ArrowRight, Info, Loader2,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  getMyPromotableEvents, submitPromotionInterest, type PromotableEvent,
} from "@/lib/events/activation";
import { eventErrorMessage } from "@/lib/events/workflow";

type Pkg = {
  name: string;
  blurb: string;
  highlight?: boolean;
  badge?: string;
  icon: typeof Flame;
  features: string[];
};

/**
 * Placements DesiHerald can operate today. Pricing is deliberately not shown:
 * nothing here is purchasable yet, so we collect interest and follow up.
 */
const PACKAGES: Pkg[] = [
  {
    name: "Free Community Listing",
    blurb: "Get listed on DesiHerald — always free for community events.",
    icon: Check,
    features: [
      "Standard event listing",
      "Appears in search, calendar & category pages",
      "Add to calendar + share buttons",
      "Organizer profile",
    ],
  },
  {
    name: "Featured Event",
    blurb: "Stand out in the events feed during your promotion window.",
    icon: Flame,
    badge: "Most requested",
    highlight: true,
    features: [
      "Featured badge across the site",
      "Priority sort in your category & city",
      "Larger card with cover image",
      "Placed by our team for a fixed window",
    ],
  },
  {
    name: "Homepage Placement",
    blurb: "Hero placement on the DesiHerald homepage.",
    icon: Megaphone,
    features: ["Homepage hero slot", "City-targeted audience", "Mobile + desktop placements"],
  },
  {
    name: "Newsletter Placement",
    blurb: "A slot in an upcoming DesiHerald newsletter.",
    icon: Mail,
    features: ["Dedicated newsletter card", "Link straight to your event page"],
  },
  {
    name: "Reels / Video Promo",
    blurb: "Get your event highlighted in DH Reels.",
    icon: Video,
    features: ["Featured reel placement", "Auto-link to your event"],
  },
  {
    name: "Social Media Promo",
    blurb: "Cross-post to DesiHerald social channels.",
    icon: Share2,
    features: ["Instagram post + story", "Facebook post", "Community channel share"],
  },
  {
    name: "Ticketing Support",
    blurb: "Talk to us about selling tickets on DesiHerald.",
    icon: Ticket,
    features: ["Ticketing is being rolled out gradually", "Early organizers get hands-on setup"],
  },
  {
    name: "Custom Bundle",
    blurb: "Multi-city tours, season passes, sponsorships.",
    icon: Sparkles,
    features: ["Built around your event calendar", "One conversation, one plan"],
  },
];

const EventsPromote = () => {
  const { user, loading: authLoading } = useAuth();
  const [events, setEvents] = useState<PromotableEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [pkg, setPkg] = useState<string>("");
  const [eventId, setEventId] = useState<string>("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!user) { setEvents([]); return; }
    setLoadingEvents(true);
    getMyPromotableEvents(user.id)
      .then(setEvents)
      .catch((e) => toast.error(eventErrorMessage(e)))
      .finally(() => setLoadingEvents(false));
    setEmail((prev) => prev || user.email || "");
  }, [user]);

  const request = async (packageName?: string) => {
    const chosen = packageName ?? pkg;
    if (!user) {
      toast.error("Sign in to request promotion");
      return;
    }
    if (!eventId) {
      toast.error("Choose which published event you want promoted");
      document.getElementById("promotion-request")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    setPkg(chosen);
    setSending(true);
    try {
      await submitPromotionInterest({
        eventId,
        packageInterest: chosen || null,
        notes: notes || null,
        contactEmail: email || null,
      });
      setDone(true);
      setNotes("");
      toast.success("Request received", {
        description: "Our team will contact you with availability and pricing.",
      });
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-secondary via-secondary to-accent/40" />
        <div className="relative container py-14 md:py-20 text-white">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur text-[11px] font-bold uppercase tracking-wider">
            <Megaphone className="h-3 w-3" /> Event promotion
          </span>
          <h1 className="mt-4 text-3xl md:text-5xl font-bold tracking-tight max-w-3xl">
            Reach the South Asian community across DesiHerald.
          </h1>
          <p className="mt-3 text-white/85 max-w-2xl text-base md:text-lg">
            Listing your event is free. Paid placements are being rolled out with our first organizers —
            tell us what you need and we'll come back with availability and pricing for your event.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="hero" size="lg" className="h-12 rounded-xl">
              <Link to="/events/submit">Submit your event — free</Link>
            </Button>
            <Button
              variant="outline" size="lg"
              className="h-12 rounded-xl bg-white/10 text-white border-white/30 hover:bg-white/20"
              onClick={() => document.getElementById("promotion-request")?.scrollIntoView({ behavior: "smooth" })}
            >
              Request promotion
            </Button>
          </div>
        </div>
      </section>

      <section className="py-10 md:py-14">
        <div className="container">
          <div className="rounded-xl border border-border/60 bg-muted/40 p-4 flex gap-3 text-sm mb-8">
            <Info className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <p className="text-muted-foreground">
              Nothing on this page can be bought online yet. Every placement is scheduled manually by the
              DesiHerald team, so submit a request and we'll confirm what's available for your dates.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {PACKAGES.map((p) => {
              const Icon = p.icon;
              const isFree = p.name === "Free Community Listing";
              return (
                <div
                  key={p.name}
                  className={`relative rounded-2xl border p-6 flex flex-col ${
                    p.highlight
                      ? "border-primary/60 bg-gradient-to-b from-primary/5 to-card shadow-[var(--shadow-glow)]"
                      : "border-border/60 bg-card shadow-[var(--shadow-card)]"
                  }`}
                >
                  {p.badge && (
                    <span className="absolute -top-3 left-6 px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider">
                      {p.badge}
                    </span>
                  )}
                  <div className="flex items-center gap-2 mb-2">
                    <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary inline-flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-lg font-bold tracking-tight">{p.name}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1.5">{p.blurb}</p>
                  <ul className="mt-4 space-y-2 text-sm flex-1">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <Check className="h-4 w-4 text-success mt-0.5 shrink-0" />
                        <span className="text-foreground/85">{f}</span>
                      </li>
                    ))}
                  </ul>
                  {isFree ? (
                    <Button asChild variant="outline" className="mt-5 h-11 rounded-xl">
                      <Link to="/events/submit">Submit your event <ArrowRight className="h-4 w-4" /></Link>
                    </Button>
                  ) : (
                    <Button
                      variant={p.highlight ? "hero" : "outline"}
                      className="mt-5 h-11 rounded-xl"
                      onClick={() => {
                        setPkg(p.name);
                        document.getElementById("promotion-request")?.scrollIntoView({ behavior: "smooth" });
                      }}
                    >
                      Request this <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {/* REQUEST FORM */}
          <div id="promotion-request" className="mt-12 rounded-2xl border border-border/60 bg-card p-6 md:p-8 max-w-2xl mx-auto scroll-mt-24">
            <h2 className="text-xl md:text-2xl font-bold">Request event promotion</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Promotion is available for events that are already published on DesiHerald.
            </p>

            {authLoading ? (
              <div className="h-24 mt-6 rounded-xl bg-muted animate-pulse" />
            ) : !user ? (
              <Button asChild className="mt-5 h-11 rounded-xl">
                <Link to={`/auth?redirect=${encodeURIComponent("/events/promote")}`}>Sign in to request promotion</Link>
              </Button>
            ) : done ? (
              <div className="mt-5 rounded-xl border border-success/40 bg-success/10 p-4 text-sm">
                <p className="font-medium">Request received</p>
                <p className="text-muted-foreground mt-1">
                  Our team will email you with availability and pricing. You can send another request from this page.
                </p>
                <Button variant="outline" className="mt-3 h-10 rounded-xl" onClick={() => setDone(false)}>
                  Request another placement
                </Button>
              </div>
            ) : loadingEvents ? (
              <div className="h-24 mt-6 rounded-xl bg-muted animate-pulse" />
            ) : events.length === 0 ? (
              <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
                <p className="font-medium">You don't have a published upcoming event yet</p>
                <p className="text-muted-foreground mt-1">
                  Submit your event and once it's approved and published you can request promotion here.
                </p>
                <Button asChild className="mt-3 h-10 rounded-xl"><Link to="/events/submit">Submit an event</Link></Button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <Label>Which event?</Label>
                  <Select value={eventId} onValueChange={setEventId}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Choose a published event" /></SelectTrigger>
                    <SelectContent>
                      {events.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.title} · {new Date(e.starts_at).toLocaleDateString()}{e.city ? ` · ${e.city}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Placement you're interested in</Label>
                  <Select value={pkg} onValueChange={setPkg}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Choose a placement" /></SelectTrigger>
                    <SelectContent>
                      {PACKAGES.filter((p) => p.name !== "Free Community Listing").map((p) => (
                        <SelectItem key={p.name} value={p.name}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Contact email</Label>
                  <Input className="mt-1.5" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                </div>
                <div>
                  <Label>Anything we should know?</Label>
                  <Textarea className="mt-1.5" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)}
                    placeholder="Dates that matter, budget range, audience you want to reach…" />
                </div>
                <Button className="h-11 rounded-xl w-full" disabled={sending} onClick={() => request()}>
                  {sending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Send promotion request
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default EventsPromote;
