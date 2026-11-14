import { PUBLIC_LISTING_STATUSES } from "@/lib/directory/status";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search, MapPin, Star, ArrowRight, ShieldCheck, Users, Sparkles, Award, Navigation,
  UtensilsCrossed, Shirt, ShoppingBasket, Scissors, Wrench, Building2, Bookmark, Calendar, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import BusinessListings from "@/components/directory/BusinessListings";
import DirectorySearchBar from "@/components/directory/DirectorySearchBar";
import { supabase } from "@/integrations/supabase/client";
import { useFeaturedCities } from "@/hooks/useGeo";
import { useDirectoryCategoryCounts, useDirectoryCityCounts } from "@/hooks/useDirectorySearch";
import { slugify } from "@/lib/directory/searchQuery";
import { track } from "@/lib/analytics/track";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { absoluteUrl, directoryHubIndexable } from "@/lib/seo/indexRules";
import heroChicago from "@/assets/hero-chicago.jpg";
import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import newsCommunity from "@/assets/news-community.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";

const imageMap: Record<string, string> = {
  "/src/assets/biz-restaurant.jpg": bizRestaurant,
  "/src/assets/biz-grocery.jpg": bizGrocery,
  "/src/assets/biz-jewelry.jpg": bizJewelry,
  "/src/assets/deal-biryani.jpg": dealBiryani,
  "/src/assets/news-community.jpg": newsCommunity,
  "/src/assets/event-diwali.jpg": eventDiwali,
  "/src/assets/event-bollywood.jpg": eventBollywood,
};
const resolveImg = (src?: string | null) => (src && imageMap[src]) || src || bizRestaurant;

const scrollToListings = () => {
  const el = document.getElementById("listings");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

type FilterState = { keyword: string; category: string; state: string; city: string; neighborhood: string; lat: number | null; lng: number | null; signal: number };

/* ---------------- Hero ---------------- */
const Hero = ({ apply, initial }: { apply: (p: Partial<FilterState>) => void; initial: FilterState }) => {
  const tags = ["Biryani", "Halal Meat", "Bridal Wear", "Dentist", "Catering", "Mehndi", "Event Hall"];
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <img src={heroChicago} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-secondary/95 via-secondary/85 to-secondary/40" />
      </div>
      <div className="container relative py-8 md:py-10 lg:py-12">
        <div className="grid lg:grid-cols-5 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-3 text-secondary-foreground">
            <span className="inline-flex items-center gap-2 bg-white/10 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5 text-primary-glow" /> Now nationwide • 50 states
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-bold text-secondary-foreground leading-tight tracking-normal break-words">
              Discover South Asian businesses <span className="text-primary-glow">near you.</span>
            </h1>
            <p className="mt-5 text-base md:text-lg opacity-80 max-w-xl">
              Discover trusted businesses, events and experiences from the Desi community — from NYC and DC to Chicago, Dallas and the Bay Area.
            </p>

            <div className="mt-8 max-w-3xl">
              <DirectorySearchBar
                initialKeyword={initial.keyword}
                onSubmit={(v) => apply(v)}
                surface="directory_hub"
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="text-xs uppercase tracking-wider opacity-60 self-center mr-1">Popular:</span>
              {tags.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    track({ type: "popular_search_clicked", surface: "directory_hub", query: t });
                    apply({ keyword: t });
                  }}
                  className="text-xs font-medium px-3 py-1.5 rounded-full bg-white/10 hover:bg-primary hover:text-primary-foreground border border-white/15 transition-smooth"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 hidden md:block">
            <div className="relative grid grid-cols-2 gap-3">
              {[bizRestaurant, bizJewelry, bizGrocery, newsCommunity].map((src, i) => (
                <div key={i} className={`relative rounded-2xl overflow-hidden shadow-elevated ${i % 2 ? "translate-y-6" : ""}`}>
                  <img src={src} alt="" className="w-full h-44 lg:h-52 object-cover" loading="lazy" />
                </div>
              ))}
              <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[88%] bg-white rounded-2xl shadow-elevated p-3 flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-primary grid place-items-center shrink-0">
                  <Users className="h-5 w-5 text-primary-foreground" />
                </div>
                <div>
                  <div className="text-xs font-bold text-secondary leading-tight">Built for the South Asian Community</div>
                  <div className="text-[11px] text-muted-foreground">Trusted by thousands across the USA</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ---------------- Trust Bar ---------------- */
const TrustBar = () => {
  const items = [
    { icon: ShieldCheck, title: "Built for the Community", desc: "Claimed & verified listings are labeled." },
    { icon: MapPin, title: "Local & Relevant", desc: "Coast to coast, in every metro." },
    { icon: Users, title: "Community First", desc: "Built with desi locals in mind." },
    { icon: Award, title: "Quality Over Quantity", desc: "Only the best make it on." },
  ];
  return (
    <section className="bg-background border-y border-border/60">
      <div className="container py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map((it, i) => (
          <div key={it.title} className={`flex items-start gap-3 ${i ? "lg:border-l lg:border-border/60 lg:pl-6" : ""}`}>
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
              <it.icon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-secondary text-sm">{it.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{it.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

/* ---------------- Section Header ---------------- */
const SH = ({ eyebrow, title, desc, cta = "View all", onCta }: { eyebrow?: string; title: string; desc?: string; cta?: string; onCta?: () => void }) => (
  <div className="flex items-end justify-between gap-4 mb-4">
    <div>
      {eyebrow && <span className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</span>}
      <h2 className="mt-1.5 text-2xl md:text-3xl lg:text-4xl font-bold text-secondary">{title}</h2>
      {desc && <p className="text-muted-foreground mt-2 text-sm md:text-base max-w-2xl">{desc}</p>}
    </div>
    <button
      onClick={onCta ?? scrollToListings}
      className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-primary hover:gap-2 transition-all whitespace-nowrap"
    >
      {cta} <ArrowRight className="h-4 w-4" />
    </button>
  </div>
);

/* ---------------- Categories ---------------- */
const CATEGORY_ICONS: Record<string, { icon: typeof UtensilsCrossed; color: string }> = {
  "Restaurants": { icon: UtensilsCrossed, color: "bg-primary/10 text-primary" },
  "Clothing & Fashion": { icon: Shirt, color: "bg-accent/10 text-accent" },
  "Groceries & Halal Meat": { icon: ShoppingBasket, color: "bg-success/10 text-success" },
  "Beauty & Salons": { icon: Scissors, color: "bg-warning/10 text-warning" },
  "Services": { icon: Wrench, color: "bg-secondary/10 text-secondary" },
  "Event Venues": { icon: Building2, color: "bg-primary/10 text-primary" },
};

const Categories = ({ apply }: { apply: (p: Partial<FilterState>) => void }) => {
  const { data: counts = [], isLoading } = useDirectoryCategoryCounts();
  const cats = counts.slice(0, 12);
  return (
    <section className="container py-6 md:py-8">
      <SH eyebrow="Explore" title="Browse by Category" desc="From halal grocers to bridal couture — discover the businesses our community loves." onCta={() => apply({ category: "All" })} />
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-36 rounded-2xl bg-card animate-pulse border border-border/60" />)}
        </div>
      ) : cats.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card p-8 text-center text-sm text-muted-foreground">
          Categories appear as businesses are published. <Link to="/directory/new" className="text-primary font-semibold">List yours →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {cats.map((c) => {
            const meta = CATEGORY_ICONS[c.category] ?? { icon: Building2, color: "bg-primary/10 text-primary" };
            const Icon = meta.icon;
            return (
              <Link
                key={c.category}
                to={`/directory/category/${c.slug ?? slugify(c.category)}`}
                className="group bg-card rounded-2xl p-5 border border-border/60 hover:shadow-card hover:-translate-y-1 transition-smooth text-left block"
              >
                <div className={`h-14 w-14 rounded-full grid place-items-center ${meta.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div className="mt-4 font-semibold text-secondary text-base leading-tight group-hover:text-primary transition-smooth">{c.category}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {c.listing_count} {c.listing_count === 1 ? "business" : "businesses"}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};

/* ---------------- Featured (live data) ---------------- */
type FeaturedBiz = {
  id: string; name: string; slug: string; category: string; subcategory: string | null;
  city: string | null; neighborhood: string | null; cover_image: string | null;
  rating: number | null; reviews_count: number | null; featured: boolean; plan: string;
};
const Featured = () => {
  const [items, setItems] = useState<FeaturedBiz[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      // Uses the search RPC so only *effectively* featured listings appear:
      // expired promotions and non-published listings are excluded server-side.
      const { data } = await (supabase as any).rpc("search_businesses", {
        _featured_only: true, _sort: "rating", _limit: 4,
      });
      let rows = ((data as any[]) || []).map((r) => ({
        id: r.id, name: r.name, slug: r.slug, category: r.category, subcategory: r.subcategory,
        city: r.city, neighborhood: r.neighborhood, cover_image: r.cover_image,
        rating: r.rating, reviews_count: r.reviews_count, featured: r.featured, plan: r.plan,
      })) as FeaturedBiz[];
      if (rows.length === 0) {
        const { data: top } = await (supabase as any).rpc("search_businesses", { _sort: "rating", _limit: 4 });
        rows = ((top as any[]) || []).map((r) => ({
          id: r.id, name: r.name, slug: r.slug, category: r.category, subcategory: r.subcategory,
          city: r.city, neighborhood: r.neighborhood, cover_image: r.cover_image,
          rating: r.rating, reviews_count: r.reviews_count, featured: false, plan: r.plan,
        })) as FeaturedBiz[];
      }
      setItems(rows);
      setLoading(false);
    })();
  }, []);

  const badge = (b: FeaturedBiz) =>
    b.featured ? { label: "Featured", cls: "bg-primary text-primary-foreground" }
    : (b.rating ?? 0) >= 4.8 ? { label: "Top Rated", cls: "bg-accent text-accent-foreground" }
    : { label: "Popular", cls: "bg-success text-success-foreground" };

  return (
    <section className="bg-muted/40 border-y border-border/60">
      <div className="container py-6 md:py-8">
        <SH eyebrow="Featured" title="Loved by the community" desc="Hand-picked businesses earning rave reviews from desi locals." />
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] rounded-2xl bg-card animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-card border border-border/60 rounded-2xl p-10 text-center text-sm text-muted-foreground">
            No featured businesses yet. <Link to="/directory/new" className="text-primary font-semibold">List yours →</Link>
          </div>
        ) : (
          <div className="flex lg:grid lg:grid-cols-4 gap-5 overflow-x-auto no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0 snap-x">
            {items.map((b) => {
              const bg = badge(b);
              return (
                <Link
                  key={b.id}
                  to={`/directory/${b.slug}`}
                  className="snap-start shrink-0 w-72 lg:w-auto bg-card rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth border border-border/60 group"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img src={resolveImg(b.cover_image)} alt={b.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
                    <span className={`absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${bg.cls}`}>{bg.label}</span>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toast.info("Sign in to save favorites"); }}
                      className="absolute top-3 right-3 h-9 w-9 grid place-items-center rounded-full bg-white/95 hover:bg-white shadow-soft"
                      aria-label="Bookmark"
                    >
                      <Bookmark className="h-4 w-4 text-secondary" />
                    </button>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-secondary truncate">{b.name}</h3>
                        <div className="text-xs text-muted-foreground mt-0.5">{b.category}{b.subcategory && ` • ${b.subcategory}`}</div>
                      </div>
                      {b.rating ? (
                        <div className="flex items-center gap-1 bg-success/10 text-success px-2 py-1 rounded-md text-xs font-bold">
                          <Star className="h-3 w-3 fill-current" /> {Number(b.rating).toFixed(1)}
                        </div>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" /> {[b.neighborhood, b.city].filter(Boolean).join(", ") || "United States"} · {b.reviews_count ?? 0} reviews
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

/* ---------------- Locations ---------------- */
const LOCATION_IMGS = [bizJewelry, bizGrocery, dealBiryani, bizRestaurant, eventDiwali, newsCommunity];
const Locations = ({ apply }: { apply: (p: Partial<FilterState>) => void }) => {
  const { data: featured = [] } = useFeaturedCities();
  const { data: liveCities = [] } = useDirectoryCityCounts(undefined, 12);
  const cities = liveCities.length
    ? liveCities.map((c) => ({ id: `${c.city}-${c.state}`, name: c.city, state: c.state ?? "", slug: c.slug ?? slugify(c.city), metro: null as string | null, count: c.listing_count }))
    : featured.slice(0, 12).map((c) => ({ id: c.id, name: c.name, state: c.state, slug: c.slug, metro: c.metro, count: null as number | null }));
  return (
    <section className="container py-6 md:py-8">
      <SH eyebrow="Metros" title="Explore by Location" desc="Discover desi hubs across the US — from coast to coast." onCta={() => apply({ city: "all" })} />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cities.map((c, i) => (
          <Link
            key={c.id}
            to={`/directory/city/${c.slug}`}
            className="group relative aspect-[3/4] rounded-2xl overflow-hidden shadow-soft hover:shadow-elevated transition-smooth text-left block"
          >
            <img src={LOCATION_IMGS[i % LOCATION_IMGS.length]} alt={`Desi businesses in ${c.name}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-smooth duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/30 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-4 text-secondary-foreground">
              <div className="font-semibold text-base">{c.name}</div>
              <div className="text-xs opacity-80">
                {c.state}{c.count != null ? ` · ${c.count} listings` : c.metro ? ` · ${c.metro}` : ""}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

/* ---------------- Editorial ---------------- */
const Editorial = () => {
  const articles = [
    { img: dealBiryani, cat: "Food Guide", title: "The Best Biryani in Chicago, Ranked", date: "May 5", read: "6 min" },
    { img: bizJewelry, cat: "Style", title: "Top Pakistani Boutiques for Bridal Season", date: "May 2", read: "8 min" },
    { img: eventBollywood, cat: "Family", title: "Where Desi Families Are Dining This Spring", date: "Apr 28", read: "5 min" },
  ];
  return (
    <section className="bg-muted/40 border-y border-border/60">
      <div className="container py-6 md:py-8">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-primary">From the editors</span>
            <h2 className="mt-1.5 text-2xl md:text-3xl lg:text-4xl font-bold text-secondary">Editor's Picks & Guides</h2>
            <p className="text-muted-foreground mt-2 text-sm md:text-base max-w-2xl">Stories, lists and guides curated by our local editorial team.</p>
          </div>
          <Link to="/news" className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-primary hover:gap-2 transition-all whitespace-nowrap">
            All articles <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {articles.map((a) => (
            <Link
              key={a.title}
              to="/news"
              className="group bg-card rounded-2xl overflow-hidden border border-border/60 hover:shadow-card transition-smooth"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <img src={a.img} alt={a.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
              </div>
              <div className="p-5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-primary">{a.cat}</span>
                <h3 className="mt-2 font-semibold text-secondary text-lg leading-snug group-hover:text-primary transition-smooth">{a.title}</h3>
                <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {a.date}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {a.read} read</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ---------------- Business CTA ---------------- */
const BusinessCTA = () => {
  const props = [
    { icon: Search, title: "Get Discovered", desc: "Reach thousands of locals actively searching." },
    { icon: Sparkles, title: "Featured Placement", desc: "Stand out across hero, category & search." },
    { icon: Award, title: "Grow Your Business", desc: "Reviews, leads, and analytics — all built in." },
  ];
  return (
    <section className="container py-6 md:py-8">
      <div className="rounded-3xl bg-gradient-warm border border-primary/15 p-8 md:p-12 grid lg:grid-cols-3 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-1">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">For business owners</span>
          <h3 className="mt-2 text-2xl md:text-3xl font-bold text-secondary leading-tight">Put your business in front of America's desi community.</h3>
          <p className="mt-3 text-sm md:text-base text-muted-foreground">Join trusted local businesses nationwide growing with DesiHerald.</p>
        </div>
        <div className="lg:col-span-1 grid sm:grid-cols-3 lg:grid-cols-1 gap-4">
          {props.map((p) => (
            <div key={p.title} className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary grid place-items-center shrink-0">
                <p.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-secondary text-sm">{p.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{p.desc}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-1 lg:text-right">
          <Button asChild variant="hero" size="lg" className="w-full lg:w-auto"><Link to="/directory/new">List Your Business <ArrowRight className="h-4 w-4" /></Link></Button>
          <div className="mt-3 text-xs text-muted-foreground">Free starter plan • No credit card required</div>
        </div>
      </div>
    </section>
  );
};

/* ---------------- Final CTA Band ---------------- */
const FinalBand = () => (
  <section className="bg-secondary text-secondary-foreground">
    <div className="container py-8 md:py-10 text-center">
      <h3 className="text-3xl md:text-5xl font-bold leading-tight">Start Exploring Businesses Near You</h3>
      <p className="mt-4 opacity-75 max-w-xl mx-auto">From Devon Avenue to Edison to the Bay Area — your next favorite desi spot is one search away.</p>
      <Button asChild variant="hero" size="lg" className="mt-8 px-8"><Link to="/directory/new">List Your Business <ArrowRight className="h-4 w-4" /></Link></Button>
    </div>
  </section>
);

/* ---------------- Page ---------------- */
const Directory = () => {
  const [params] = useSearchParams();
  const [state, setState] = useState<FilterState>({
    keyword: params.get("q") ?? "",
    category: params.get("category") ?? "All",
    state: params.get("state") ?? "all",
    city: params.get("city") ?? "all",
    neighborhood: params.get("neighborhood") ?? "all",
    lat: params.get("lat") ? Number(params.get("lat")) : null,
    lng: params.get("lng") ? Number(params.get("lng")) : null,
    signal: 0,
  });
  const apply = (p: Partial<FilterState>) => {
    setState((s) => ({ ...s, ...p, signal: s.signal + 1 }));
    setTimeout(scrollToListings, 50);
  };

  useEffect(() => {
    track({ type: "directory_view", surface: "directory_hub" });
  }, []);



  useDocumentMeta({
    title: "Desi Business Directory — South Asian Businesses Near You | DesiHerald",
    description:
      "Search trusted Desi and South Asian businesses across the USA — restaurants, halal grocers, salons, event venues and services. Filter by city, rating and what's open now.",
    canonicalPath: "/directory",
    noindex: !directoryHubIndexable(params),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "DesiHerald Directory",
      url: absoluteUrl("/directory"),
      potentialAction: {
        "@type": "SearchAction",
        target: `${absoluteUrl("/directory")}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  });



  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <Hero apply={apply} initial={state} />
        <TrustBar />
        <Categories apply={apply} />
        <Featured />
        <Locations apply={apply} />
        <section className="container pt-6">
          <Link
            to="/directory/near-me"
            className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-primary text-primary-foreground p-5 md:p-6 shadow-elevated hover:shadow-card transition-smooth"
          >
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-white/15 grid place-items-center shrink-0">
                <Navigation className="h-6 w-6" />
              </div>
              <div>
                <div className="font-bold text-lg leading-tight">Find businesses near you</div>
                <div className="text-sm opacity-90">Use your location, set a radius, and explore on a map.</div>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0" />
          </Link>
        </section>
        <BusinessListings
          initialKeyword={state.keyword}
          initialCategory={state.category}
          initialState={state.state}
          initialCity={state.city}
          initialNeighborhood={state.neighborhood}
          initialLat={state.lat}
          initialLng={state.lng}
          filterSignal={state.signal}
        />

        <Editorial />
        <BusinessCTA />
        <FinalBand />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Directory;
