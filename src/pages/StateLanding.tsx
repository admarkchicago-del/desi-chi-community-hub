import { useEffect, useMemo } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import {
  MapPin, ArrowRight, Sparkles, Building2, Newspaper, Calendar,
  Briefcase, Tag, Video, Film, ShoppingBag,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { stateFromSlug } from "@/lib/usStates";
import { buildLabel, useUserLocation } from "@/hooks/useUserLocation";

/**
 * Per-state ecosystem landing page (e.g. /locations/state/texas).
 *
 * Persists the state into the shared user-location store so every section a
 * visitor opens next is already filtered to that state, and provides quick
 * links into each section pre-filtered by ?state=<CC>.
 */
const SECTION_LINKS = (code: string) => [
  { label: "Businesses",  href: `/directory?state=${code}`,     icon: Building2, blurb: "Restaurants, salons, grocers, services & more." },
  { label: "Marketplace", href: `/marketplace?state=${code}`,    icon: ShoppingBag, blurb: "Buy, sell and discover community classifieds." },
  { label: "News",        href: `/news?state=${code}`,           icon: Newspaper,   blurb: "Local stories and community reporting." },
  { label: "Events",      href: `/events?state=${code}`,         icon: Calendar,    blurb: "Cultural, religious, food, family & festivals." },
  { label: "Jobs",        href: `/jobs/search?state=${code}`,    icon: Briefcase,   blurb: "Roles from trusted community employers." },
  { label: "Deals",       href: `/deals/search?state=${code}`,   icon: Tag,         blurb: "Coupons, BOGOs and weekend specials." },
  { label: "Videos",      href: `/videos?state=${code}`,         icon: Video,       blurb: "Long-form interviews, guides & community TV." },
  { label: "Reels",       href: `/reels?state=${code}`,          icon: Film,        blurb: "Quick clips from your local desi scene." },
];

const StateLanding = () => {
  const { slug } = useParams();
  const state = stateFromSlug(slug);
  const { setLocation } = useUserLocation();

  useEffect(() => {
    if (state) {
      setLocation({ state: state.code, city: "all", label: buildLabel(state.code, "all") });
    }
  }, [state, setLocation]);

  const sections = useMemo(() => (state ? SECTION_LINKS(state.code) : []), [state]);

  if (!state) return <Navigate to="/locations" replace />;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <section className="bg-gradient-to-br from-secondary to-secondary/80">
          <div className="container py-10 md:py-14 text-secondary-foreground">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary-glow">
              <Sparkles className="h-3.5 w-3.5" /> {state.region} • {state.code}
            </div>
            <h1 className="mt-2 text-3xl md:text-5xl font-bold tracking-tight">
              DesiHerald {state.name}
            </h1>
            <p className="mt-3 opacity-80 max-w-2xl">
              Your one-stop hub for the South Asian community in {state.name}. Browse businesses,
              read local news, find events and jobs, and save on deals — all filtered for {state.name}.
            </p>

            {state.hubs.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="text-xs uppercase tracking-wider opacity-60 self-center mr-1">
                  Top hubs:
                </span>
                {state.hubs.map((h) => (
                  <Link
                    key={h}
                    to={`/directory?state=${state.code}&city=${encodeURIComponent(h)}`}
                    className="text-xs font-medium px-3 py-1.5 rounded-full bg-white/10 hover:bg-primary hover:text-primary-foreground border border-white/15 transition-smooth inline-flex items-center gap-1"
                  >
                    <MapPin className="h-3 w-3" /> {h}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="container py-8 md:py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sections.map(({ label, href, icon: Icon, blurb }) => (
              <Link
                key={label}
                to={href}
                className="group bg-card rounded-2xl border border-border/60 p-5 hover:shadow-card hover:-translate-y-0.5 transition-smooth"
              >
                <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="mt-4 font-semibold text-secondary group-hover:text-primary transition-smooth">
                  {label} in {state.name}
                </div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{blurb}</p>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:gap-2 transition-all">
                  Explore <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="container pb-12">
          <div className="rounded-2xl bg-muted/40 border border-border/60 p-6 md:p-8 text-center">
            <h2 className="text-xl md:text-2xl font-bold text-secondary">
              Run a business in {state.name}?
            </h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">
              List on DesiHerald to reach thousands of South Asian customers across {state.name}.
            </p>
            <div className="mt-5 flex flex-wrap gap-3 justify-center">
              <Link
                to="/directory/new"
                className="h-10 inline-flex items-center px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-smooth"
              >
                List your business
              </Link>
              <Link
                to="/events/submit"
                className="h-10 inline-flex items-center px-4 rounded-lg bg-card border border-border text-sm font-semibold hover:border-primary/50 transition-smooth"
              >
                Submit an event
              </Link>
              <Link
                to="/jobs/post"
                className="h-10 inline-flex items-center px-4 rounded-lg bg-card border border-border text-sm font-semibold hover:border-primary/50 transition-smooth"
              >
                Post a job
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default StateLanding;
