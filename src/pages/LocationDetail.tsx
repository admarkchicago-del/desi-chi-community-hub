import { PUBLIC_LISTING_STATUSES } from "@/lib/directory/status";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  MapPin,
  Star,
  Tag,
  Utensils,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNeighborhoods } from "@/hooks/useGeo";

type City = {
  id: string;
  slug: string;
  name: string;
  state: string;
  metro: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
};

type Biz = {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  subcategory: string | null;
  neighborhood: string | null;
  cover_image: string | null;
  rating: number | null;
  reviews_count: number | null;
};

const QUICK_LINKS = [
  { icon: Utensils, label: "Restaurants", to: (q: string) => `/directory?category=restaurants&${q}` },
  { icon: Calendar, label: "Events", to: (q: string) => `/events?${q}` },
  { icon: Tag, label: "Deals", to: (q: string) => `/deals?${q}` },
  { icon: Briefcase, label: "Jobs", to: (q: string) => `/jobs?${q}` },
  { icon: Building2, label: "All Businesses", to: (q: string) => `/directory?${q}` },
];

const LocationDetail = () => {
  const { slug = "" } = useParams();
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [businesses, setBusinesses] = useState<Biz[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: c } = await supabase
        .from("cities")
        .select("id,slug,name,state,metro,latitude,longitude,timezone")
        .eq("slug", slug)
        .maybeSingle();
      if (cancelled) return;
      setCity((c as City) || null);

      if (c?.name) {
        const { data: biz } = await supabase
          .from("businesses")
          .select("id,slug,name,category,subcategory,neighborhood,cover_image,rating,reviews_count")
          .in("status", PUBLIC_LISTING_STATUSES)
          .eq("city", c.name)
          .order("featured", { ascending: false })
          .order("rating", { ascending: false })
          .limit(8);
        if (cancelled) return;
        setBusinesses((biz as Biz[]) || []);

        // Lightweight category counts
        const cats = ["restaurants", "grocery", "salons", "services", "venues"];
        const entries = await Promise.all(
          cats.map(async (cat) => {
            const { count } = await supabase
              .from("businesses")
              .select("id", { count: "exact", head: true })
              .in("status", PUBLIC_LISTING_STATUSES)
              .eq("city", c.name)
              .ilike("category", cat);
            return [cat, count ?? 0] as const;
          }),
        );
        if (cancelled) return;
        setCounts(Object.fromEntries(entries));
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const { data: neighborhoods = [] } = useNeighborhoods(city?.id);

  const qs = city ? `state=${encodeURIComponent(city.state)}&city=${encodeURIComponent(city.name)}` : "";

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <section className="bg-gradient-to-br from-secondary to-secondary/80">
          <div className="container py-10 md:py-14 text-secondary-foreground">
            <Link to="/locations" className="text-xs uppercase tracking-widest text-primary-glow hover:underline">
              ← All locations
            </Link>
            {loading ? (
              <div className="mt-3 h-12 w-72 bg-white/10 rounded animate-pulse" />
            ) : !city ? (
              <h1 className="mt-3 text-3xl font-bold">Location not found</h1>
            ) : (
              <>
                <h1 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight">
                  Desi {city.name}
                </h1>
                <p className="mt-2 opacity-80 flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> {city.name}, {city.state}
                  {city.metro ? ` · ${city.metro}` : ""}
                </p>
                <p className="mt-4 max-w-2xl opacity-80">
                  Discover the best South Asian businesses, restaurants, events and services in{" "}
                  {city.name}. Browse community favorites, find new spots near you, and stay in the
                  loop on local happenings.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {QUICK_LINKS.map(({ icon: Icon, label, to }) => (
                    <Link key={label} to={to(qs)}>
                      <Button variant="secondary" size="sm" className="gap-2 bg-white/10 hover:bg-white/20 text-secondary-foreground border-white/20">
                        <Icon className="h-4 w-4" /> {label}
                      </Button>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {city && (
          <>
            <section className="container py-8 md:py-10">
              <h2 className="text-2xl font-bold text-secondary mb-4">Browse by category</h2>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {Object.entries(counts).map(([cat, n]) => (
                  <Link
                    key={cat}
                    to={`/directory?${qs}&category=${cat}`}
                    className="bg-card border border-border/60 rounded-xl p-4 hover:shadow-card transition-smooth"
                  >
                    <div className="font-semibold text-secondary capitalize">{cat}</div>
                    <div className="text-xs text-muted-foreground mt-1">{n} listings</div>
                  </Link>
                ))}
              </div>
            </section>

            {neighborhoods.length > 0 && (
              <section className="container py-6">
                <h2 className="text-2xl font-bold text-secondary mb-4">Popular neighborhoods</h2>
                <div className="flex flex-wrap gap-2">
                  {neighborhoods.map((n) => (
                    <Link
                      key={n.id}
                      to={`/directory?${qs}&neighborhood=${encodeURIComponent(n.name)}`}
                      className="text-sm px-3 py-1.5 rounded-full bg-card border border-border/60 hover:border-primary/50 hover:text-primary transition-smooth"
                    >
                      {n.name}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="container py-8 md:py-10">
              <div className="flex items-end justify-between gap-4 mb-4">
                <h2 className="text-2xl font-bold text-secondary">Top businesses in {city.name}</h2>
                <Link
                  to={`/directory?${qs}`}
                  className="text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2 transition-all"
                >
                  View all <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              {businesses.length === 0 ? (
                <div className="bg-card border border-border/60 rounded-2xl p-10 text-center text-sm text-muted-foreground">
                  No listings yet in {city.name}.{" "}
                  <Link to="/directory/new" className="text-primary font-semibold">
                    Add yours →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {businesses.map((b) => (
                    <Link
                      key={b.id}
                      to={`/directory/${b.slug}`}
                      className="bg-card rounded-2xl overflow-hidden border border-border/60 hover:shadow-card transition-smooth"
                    >
                      <div className="aspect-[4/3] bg-muted overflow-hidden">
                        {b.cover_image && (
                          <img src={b.cover_image} alt={b.name} className="w-full h-full object-cover" loading="lazy" />
                        )}
                      </div>
                      <div className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-secondary text-sm truncate">{b.name}</div>
                          {b.rating ? (
                            <div className="flex items-center gap-0.5 text-xs font-bold text-success">
                              <Star className="h-3 w-3 fill-current" /> {Number(b.rating).toFixed(1)}
                            </div>
                          ) : null}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 truncate">
                          {b.category}
                          {b.neighborhood ? ` · ${b.neighborhood}` : ""}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default LocationDetail;
