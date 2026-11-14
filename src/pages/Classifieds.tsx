import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search, MapPin, Heart, User, ArrowRight, Bookmark, Clock, Plus,
  Briefcase, Home, Car, Sofa, Wrench, ShieldCheck, Flame, Mail, Share2,
  Tag, Utensils, PartyPopper, Megaphone, Gift, BedDouble,
} from "lucide-react";
import { useSavedListings } from "@/hooks/useSavedListings";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getPlaceholderImage } from "@/lib/placeholderImages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";

import Badge from "@/components/common/Badge";
import SectionHeader from "@/components/common/SectionHeader";
import MarketplaceBrowse from "@/components/marketplace/MarketplaceBrowse";
import MarketplaceSearchBar from "@/components/marketplace/MarketplaceSearchBar";
import { useMarketplaceSearchState } from "@/hooks/useMarketplaceSearchState";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import { listingPath, marketplaceRootIndexable, absoluteUrl } from "@/lib/seo/marketplaceSeo";
import { searchMarketplace } from "@/lib/marketplace/search";
import { useMarketplaceTaxonomy } from "@/hooks/useMarketplaceTaxonomy";
import { Skeleton } from "@/components/ui/skeleton";

import SmartRecommendations from "@/components/marketplace/SmartRecommendations";
import { usePostGate } from "@/hooks/usePostGate";
import logo from "@/assets/desiherald-logo-new.png";
import heroChicago from "@/assets/hero-chicago.jpg";
import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import newsCommunity from "@/assets/news-community.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";

/* ---------------- Helpers ---------------- */
const scrollToBrowse = () => {
  const el = document.getElementById("browse");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

const buildBrowseHref = (params: Record<string, string | undefined>) => {
  const qp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v) qp.set(k, v); });
  const qs = qp.toString();
  return `/marketplace${qs ? `?${qs}` : ""}#browse`;
};

/* ---------------- Header (uses shared site Header) ---------------- */


/* ---------------- Hero ---------------- */
const Hero = ({ onPostListing }: { onPostListing: () => void }) => {
  const { params, update, clearAll, locationLabel, filterCount } = useMarketplaceSearchState();

  return (
    <section className="relative bg-secondary text-secondary-foreground">
      <div className="container py-10 md:py-14 grid lg:grid-cols-2 gap-8 items-center">
        <div className="space-y-5">
          <span className="block font-bold uppercase tracking-widest text-primary-glow text-2xl sm:text-3xl md:text-5xl break-words">
            DesiHerald Marketplace
          </span>
          <h1 className="text-3xl md:text-5xl font-bold leading-tight text-secondary-foreground">
            Buy, sell, and discover within your local South Asian community.
          </h1>
          <p className="text-base md:text-lg opacity-80 max-w-xl">
            Find items, services and local opportunities from sellers across Chicago and the Midwest.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="hero" size="lg" onClick={onPostListing}><Plus className="h-4 w-4" /> Post a Listing</Button>
            <Button variant="outline" size="lg" className="bg-transparent border-white/30 text-white hover:bg-white/10" onClick={scrollToBrowse}>
              Browse Listings <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="relative hidden lg:block h-[380px]">
          <img src={bizJewelry} alt="" className="absolute top-0 right-24 h-44 w-44 object-cover rounded-2xl shadow-card rotate-[-6deg]" />
          <img src={bizRestaurant} alt="" className="absolute top-10 right-0 h-48 w-56 object-cover rounded-2xl shadow-card rotate-[5deg]" />
          <img src={bizGrocery} alt="" className="absolute bottom-0 right-32 h-44 w-56 object-cover rounded-2xl shadow-card rotate-[3deg]" />
          <img src={heroChicago} alt="" className="absolute bottom-8 right-0 h-40 w-40 object-cover rounded-2xl shadow-card rotate-[-4deg]" />
        </div>
      </div>

      {/* Hero mode of the one canonical Marketplace search state */}
      <div className="container relative -mb-10 z-30">
        <div className="max-w-4xl mx-auto">
          <MarketplaceSearchBar
            mode="hero"
            params={params}
            update={update}
            clearAll={clearAll}
            locationLabel={locationLabel}
            filterCount={filterCount}
            onSubmitted={() => setTimeout(scrollToBrowse, 60)}
          />
        </div>
      </div>
    </section>
  );
};

/* ---------------- Categories (canonical taxonomy) ---------------- */
const CATEGORY_ICONS: Record<string, any> = {
  vehicles: Car,
  rentals: BedDouble,
  jobs: Briefcase,
  services: Wrench,
  furniture: Sofa,
  electronics: Tag,
  "tuition-classes": Megaphone,
  "free-stuff": Gift,
  other: PartyPopper,
};

const Categories = () => {
  const { tree, isLoading } = useMarketplaceTaxonomy();
  return (
  <section className="container py-8 pt-16">
    <SectionHeader eyebrow="Browse" title="Browse by Category" description="Find what you need across the community's most active categories." />
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {isLoading
        ? Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
        : tree.map((c) => {
        const Icon = CATEGORY_ICONS[c.slug] ?? Tag;
        return (
        <Link
          key={c.slug}
          to={`/marketplace/c/${c.slug}`}
          className="group bg-card rounded-2xl p-4 border border-border/60 shadow-soft hover:shadow-card hover:-translate-y-0.5 transition-smooth text-center"
        >
          <div className="h-11 w-11 mx-auto rounded-xl bg-gradient-warm grid place-items-center mb-2 group-hover:bg-primary/10 transition-smooth">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div className="text-xs font-semibold text-secondary leading-tight">{c.name}</div>
        </Link>
        );
      })}
    </div>
  </section>
  );
};


/* ---------------- Sample Listing Card ---------------- */
interface ListingProps {
  id: string;
  image: string;
  title: string;
  price: string;
  location: string;
  posted: string;
  badge?: "new" | "featured" | "hot";
  category?: string;
}
const ListingCard = ({ id, image, title, price, location, posted, badge }: ListingProps) => {
  const { isSaved, toggle } = useSavedListings();
  const saved = isSaved(id);

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(id);
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}${listingPath(id, title)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard");
      }
    } catch {
      /* user cancelled */
    }
  };

  return (
    <Link
      to={listingPath(id, title)}
      className="group bg-card rounded-2xl overflow-hidden border border-border/60 shadow-soft hover:shadow-card transition-smooth min-w-[260px] block"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={image} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
        {badge && <div className="absolute top-2 left-2"><Badge variant={badge}>{badge}</Badge></div>}
        <div className="absolute top-2 right-2 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleSave}
            className={cn(
              "h-8 w-8 grid place-items-center rounded-full transition-smooth",
              saved
                ? "bg-primary text-primary-foreground"
                : "bg-background/90 hover:bg-primary hover:text-primary-foreground"
            )}
            aria-label={saved ? "Unsave" : "Save"}
            aria-pressed={saved}
          >
            <Heart className={cn("h-4 w-4", saved && "fill-current")} />
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="h-8 w-8 grid place-items-center rounded-full bg-background/90 hover:bg-primary hover:text-primary-foreground transition-smooth"
            aria-label="Share"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="p-4 space-y-1.5">
        <h3 className="font-semibold text-secondary line-clamp-1">{title}</h3>
        <div className="text-success font-bold">{price}</div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {location}</span>
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {posted}</span>
        </div>
      </div>
    </Link>
  );
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function formatPrice(cents: number | null) {
  if (cents == null) return "Contact";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
}

function rowToProps(row: any, badge: ListingProps["badge"]): ListingProps {
  const rawImg = Array.isArray(row.images) && row.images.length
    ? (typeof row.images[0] === "string" ? row.images[0] : row.images[0]?.url)
    : null;
  const categoryLabel = row.category_name || row.category_slug || null;
  return {
    id: row.id,
    image: rawImg || getPlaceholderImage(row.category_slug || "", row.id),
    title: row.title,
    price: formatPrice(row.price_cents),
    location: row.city || row.neighborhood || "—",
    posted: timeAgo(row.created_at),
    badge,
    category: categoryLabel,
  };
}

const Carousel = ({ items }: { items: ListingProps[] }) => (
  <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory scrollbar-hide">
    {items.map((it) => (
      <div key={it.id} className="snap-start w-[260px] sm:w-[280px] shrink-0">
        <ListingCard {...it} />
      </div>
    ))}
  </div>
);

const useStrip = (featuredOnly: boolean, badge: ListingProps["badge"]) => {
  const [items, setItems] = useState<ListingProps[]>([]);
  useEffect(() => {
    let cancelled = false;
    searchMarketplace({ sort: "newest", page: 1, pageSize: 10, featuredOnly })
      .then(({ rows }) => { if (!cancelled) setItems(rows.map((r) => rowToProps(r, badge))); })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [featuredOnly, badge]);
  return items;
};

const JustPosted = () => {
  const items = useStrip(false, "new");
  if (!items.length) return null;
  return (
    <section className="container py-8">
      <SectionHeader
        eyebrow="Fresh"
        title="Just Posted"
        description="The newest listings from your community."
        ctaLabel="See all new"
        ctaTo={buildBrowseHref({ sort: "newest" })}
      />
      <Carousel items={items} />
    </section>
  );
};

const Featured = () => {
  const items = useStrip(true, "featured");
  if (!items.length) return null;
  return (
    <section className="bg-gradient-warm py-8">
      <div className="container">
        <SectionHeader
          eyebrow="⭐ Premium"
          title="Featured Listings"
          description="Hand-picked premium ads from trusted sellers."
        />
        <Carousel items={items} />
      </div>
    </section>
  );
};

/* ---------------- Locations (real counts from marketplace_city_counts) ------ */
const cityImages = [heroChicago, bizRestaurant, bizGrocery, bizJewelry, newsCommunity, eventDiwali];

const Locations = () => {
  const [cities, setCities] = useState<{ city: string; state: string | null; listing_count: number }[]>([]);
  useEffect(() => {
    let cancelled = false;
    (supabase.rpc as any)("marketplace_city_counts", { _limit: 6 }).then(({ data }: any) => {
      if (!cancelled && Array.isArray(data)) setCities(data);
    });
    return () => { cancelled = true; };
  }, []);
  if (!cities.length) return null;
  return (
    <section className="container py-8">
      <SectionHeader eyebrow="📍 Nearby" title="Popular in Your Area" description="Cities with the most live listings right now." />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cities.map((l, i) => (
          <Link
            key={`${l.city}-${l.state ?? ""}`}
            to={buildBrowseHref({ city: l.city, state: l.state || undefined })}
            onClick={() => setTimeout(scrollToBrowse, 60)}
            className="group relative aspect-[4/5] rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth"
          >
            <img src={cityImages[i % cityImages.length]} alt={l.city} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-smooth" />
            <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/40 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-3 text-secondary-foreground">
              <div className="font-semibold text-sm">{l.city}</div>
              <div className="text-xs opacity-80">{l.listing_count} listing{l.listing_count === 1 ? "" : "s"}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};


/* ---------------- Quick Discovery Strip ---------------- */
const quickStrip = [
  { icon: Flame, title: "Hot Deals", subtitle: "Top discounts this week", color: "from-primary/20 to-primary/5", href: buildBrowseHref({}) },
  { icon: Briefcase, title: "Hiring Now", subtitle: "Urgent openings", color: "from-success/20 to-success/5", href: "/marketplace/c/jobs" },
  { icon: Home, title: "Available Rentals", subtitle: "Move-in ready", color: "from-accent/20 to-accent/5", href: "/marketplace/c/rentals" },
  { icon: Car, title: "Cars Under $10K", subtitle: "Budget rides", color: "from-secondary/20 to-secondary/5", href: "/marketplace/c/vehicles?max=1000000" },
];

const QuickStrip = () => (
  <section className="container py-8">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {quickStrip.map(({ icon: Icon, title, subtitle, color, href }) => (
        <Link
          key={title}
          to={href}
          onClick={() => setTimeout(scrollToBrowse, 60)}
          className={`group rounded-2xl p-5 bg-gradient-to-br ${color} border border-border/60 hover:shadow-card transition-smooth flex items-center gap-3`}
        >
          <div className="h-12 w-12 rounded-xl bg-background grid place-items-center shadow-soft shrink-0">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-secondary">{title}</div>
            <div className="text-xs text-muted-foreground">{subtitle}</div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground ml-auto group-hover:translate-x-1 transition-smooth" />
        </Link>
      ))}
    </div>
  </section>
);

/* ---------------- Trust + Posting ---------------- */
const TrustPost = ({ onPostListing }: { onPostListing: () => void }) => (
  <section className="container py-8">
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="bg-card rounded-2xl p-6 border border-border/60 shadow-soft">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-5 w-5 text-success" />
          <h3 className="font-semibold text-secondary text-lg">Stay Safe While Trading</h3>
        </div>
        <ul className="space-y-2.5 text-sm text-foreground/80">
          {[
            "Always meet in public, well-lit places",
            "Never share personal banking info",
            "Inspect items in person before paying",
            "Report suspicious listings to our team",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl p-6 bg-gradient-primary text-primary-foreground shadow-glow flex flex-col justify-center">
        <h3 className="text-2xl md:text-3xl font-bold mb-2">Post Your Listing in Minutes</h3>
        <p className="opacity-90 mb-5 max-w-md">
          Reach thousands of buyers in Chicago's desi community. Free to post, easy to manage.
        </p>
        <div>
          <Button variant="outline" size="lg" className="bg-white text-primary border-white hover:bg-white/90" onClick={onPostListing}>
            <Plus className="h-4 w-4" /> Post a Listing Now
          </Button>
        </div>
      </div>
    </div>
  </section>
);

/* ---------------- Newsletter ---------------- */
const Newsletter = () => {
  const [email, setEmail] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!ok) return toast.error("Enter a valid email");
    toast.success("Subscribed! Look out for weekly highlights.");
    setEmail("");
  };
  return (
    <section className="bg-secondary text-secondary-foreground py-10">
      <div className="container max-w-3xl text-center space-y-4">
        <Mail className="h-8 w-8 mx-auto text-primary-glow" />
        <h2 className="text-2xl md:text-3xl font-bold">Stay Updated with New Listings</h2>
        <p className="opacity-80">Weekly highlights of fresh deals, jobs, and rentals delivered to your inbox.</p>
        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2 max-w-lg mx-auto">
          <Input type="email" required placeholder="Your email address" className="bg-white text-foreground border-0 h-12" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" variant="hero" size="lg">Subscribe</Button>
        </form>
      </div>
    </section>
  );
};

/* ---------------- Page ---------------- */
const Classifieds = () => {
  const gate = usePostGate();
  const [sp] = useSearchParams();

  // Root hub is indexable only in its clean state; every filter/search
  // permutation canonicalises back here (M8).
  useDocumentMeta({
    title: "Desi Herald Marketplace — Buy, Sell & Find Local Services",
    description:
      "Browse South Asian community listings: items for sale, rentals, services and more from local sellers near you.",
    canonicalPath: "/marketplace",
    noindex: !marketplaceRootIndexable(sp),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Desi Herald Marketplace",
      url: absoluteUrl("/marketplace"),
      potentialAction: {
        "@type": "SearchAction",
        target: `${absoluteUrl("/marketplace")}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  });
  const onPostListing = () => gate("/marketplace/new", "Sign in to post a Marketplace listing");

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <Hero onPostListing={onPostListing} />
        <div id="browse" className="scroll-mt-24">
          <MarketplaceBrowse searchBar="auto" />
        </div>

        <Categories />
        <JustPosted />
        <Featured />
        <Locations />
        <SmartRecommendations mode="recently_added" />
        <SmartRecommendations mode="recently_viewed" />
        <QuickStrip />
        <TrustPost onPostListing={onPostListing} />
        <Newsletter />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Classifieds;
