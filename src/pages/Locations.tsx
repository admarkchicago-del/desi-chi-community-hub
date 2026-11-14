import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Input } from "@/components/ui/input";
import { useFeaturedCities, type GeoCity } from "@/hooks/useGeo";
import { US_STATES } from "@/lib/usStates";

const groupByState = (cities: GeoCity[]) => {
  const m = new Map<string, GeoCity[]>();
  cities.forEach((c) => {
    const arr = m.get(c.state) || [];
    arr.push(c);
    m.set(c.state, arr);
  });
  return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
};

const Locations = () => {
  const { data: cities = [], isLoading } = useFeaturedCities();
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return cities;
    return cities.filter(
      (c) =>
        c.name.toLowerCase().includes(s) ||
        c.state.toLowerCase().includes(s) ||
        (c.metro?.toLowerCase().includes(s) ?? false),
    );
  }, [cities, q]);

  const grouped = useMemo(() => groupByState(filtered), [filtered]);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <section className="bg-gradient-to-br from-secondary to-secondary/80">
          <div className="container py-10 md:py-14 text-secondary-foreground">
            <span className="text-xs font-bold uppercase tracking-widest text-primary-glow">
              Locations
            </span>
            <h1 className="mt-2 text-3xl md:text-5xl font-bold tracking-tight">
              Explore desi communities across the USA
            </h1>
            <p className="mt-3 opacity-80 max-w-2xl">
              Find restaurants, events, jobs and services in every metro we cover — from NYC and the
              Bay Area to Dallas, Chicago and beyond.
            </p>
            <div className="mt-6 max-w-xl">
              <div className="relative bg-card rounded-xl shadow-elevated">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search city, metro or state…"
                  className="pl-9 h-12 border-0 focus-visible:ring-0 text-foreground"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="container py-8 md:py-10">
          {isLoading && <div className="text-sm text-muted-foreground">Loading locations…</div>}
          {!isLoading && grouped.length === 0 && (
            <div className="text-sm text-muted-foreground">No locations match "{q}".</div>
          )}
          <div className="space-y-8">
            {grouped.map(([state, list]) => (
              <div key={state}>
                <h2 className="text-lg font-bold text-secondary mb-3">{state}</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {list.map((c) => (
                    <Link
                      key={c.id}
                      to={`/locations/${c.slug}`}
                      className="group bg-card rounded-xl border border-border/60 p-4 hover:shadow-card hover:-translate-y-0.5 transition-smooth"
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                          <MapPin className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-secondary truncate group-hover:text-primary transition-smooth">
                            {c.name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {c.state}
                            {c.metro ? ` · ${c.metro}` : ""}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Browse all 50 states — one click to a per-state ecosystem page. */}
        <section className="bg-muted/40 border-t border-border/60">
          <div className="container py-8 md:py-10">
            <h2 className="text-lg md:text-xl font-bold text-secondary">Browse all 50 states</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Jump into the full DesiHerald ecosystem — businesses, events, jobs, deals & more — for any state.
            </p>
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {US_STATES.map((s) => (
                <Link
                  key={s.code}
                  to={`/locations/state/${s.slug}`}
                  className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-card border border-border/60 hover:border-primary/40 hover:shadow-soft transition-smooth"
                >
                  <span className="text-sm font-medium text-foreground group-hover:text-primary transition-smooth truncate">
                    {s.name}
                  </span>
                  <span className="text-[10px] font-bold text-muted-foreground">{s.code}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Locations;
