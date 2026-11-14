import ResolvedMedia from "@/components/media/ResolvedMedia";
import { PUBLIC_LISTING_STATUSES } from "@/lib/directory/status";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, MapPin, Phone, Globe, Mail, Star, Clock, Share2, Bookmark,
  Sparkles, ShieldCheck, ChevronRight, Facebook, Instagram, Twitter, FileText, CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Badge from "@/components/common/Badge";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import ReviewsSection from "@/components/directory/ReviewsSection";
import ClaimBusinessDialog from "@/components/directory/ClaimBusinessDialog";
import LeadFormsDialog from "@/components/directory/LeadFormsDialog";
import BusinessCommunityLayer from "@/components/directory/BusinessCommunityLayer";
import BusinessDealsStrip from "@/components/deals/BusinessDealsStrip";
import { supabase } from "@/integrations/supabase/client";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { absoluteUrl, businessProfileIndexable } from "@/lib/seo/indexRules";
import { slugify } from "@/lib/directory/searchQuery";
import { track } from "@/lib/analytics/track";

import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import newsCommunity from "@/assets/news-community.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import EntityReelsStrip from "@/components/reels/EntityReelsStrip";

const imageMap: Record<string, string> = {
  "/src/assets/biz-restaurant.jpg": bizRestaurant,
  "/src/assets/biz-grocery.jpg": bizGrocery,
  "/src/assets/biz-jewelry.jpg": bizJewelry,
  "/src/assets/deal-biryani.jpg": dealBiryani,
  "/src/assets/news-community.jpg": newsCommunity,
  "/src/assets/event-diwali.jpg": eventDiwali,
  "/src/assets/event-bollywood.jpg": eventBollywood,
};
const resolveImg = (src?: string | null) =>
  (src && imageMap[src]) || src || bizRestaurant;

type Hours = Record<string, string>;
type Social = { facebook?: string; instagram?: string; twitter?: string; [k: string]: string | undefined };

type Business = {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  category: string;
  subcategory: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  neighborhood: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  cover_image: string | null;
  logo: string | null;
  gallery: string[];
  hours: Hours;
  social_links: Social;
  tags: string[];
  rating: number | null;
  reviews_count: number | null;
  featured: boolean;
  plan: "free" | "featured" | "premium";
  price_range: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** schema.org openingHours strings built from the listing's real hours map. */
const openingHoursSpec = (hours?: Hours): string[] | undefined => {
  if (!hours) return undefined;
  const out = DAYS.map((d) => {
    const v = hours[d] ?? hours[d.toLowerCase()];
    if (!v || /closed/i.test(v)) return null;
    return `${d.slice(0, 2)} ${v.replace(/\s*[–—]\s*/g, "-").replace(/\s+/g, "")}`;
  }).filter(Boolean) as string[];
  return out.length ? out : undefined;
};


const BusinessDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [biz, setBiz] = useState<Business | null>(null);
  const [related, setRelated] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    (async () => {
      setLoading(true);
      setNotFound(false);
      const { data, error } = await supabase
        .from("businesses")
        .select("id,owner_id,name,slug,category,subcategory,description,address,city,neighborhood,state,zip,website,cover_image,logo,gallery,hours,social_links,tags,plan,featured,status,rating,reviews_count,price_range,created_at,updated_at,latitude,longitude,verified,plan_expires_at,geocode_status,geocode_precision,geocoded_at,formatted_address,primary_category_id")
        .eq("slug", slug!)
        .in("status", PUBLIC_LISTING_STATUSES)
        .maybeSingle();
      if (!active) return;
      if (error || !data) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const b = data as unknown as Business;
      setBiz(b);
      setLoading(false);

      track({
        type: "business_profile_view",
        business_id: b.id,
        surface: "business_profile",
        category: b.category,
        city: b.city,
        state: b.state,
      });



      const { data: rel } = await supabase
        .from("businesses")
        .select("id,owner_id,name,slug,category,subcategory,description,address,city,neighborhood,state,zip,website,cover_image,logo,gallery,hours,social_links,tags,rating,reviews_count,featured,plan,price_range")
        .in("status", PUBLIC_LISTING_STATUSES)
        .eq("category", b.category)
        .neq("id", b.id)
        .limit(3);
      if (active && rel) setRelated(rel as unknown as Business[]);
    })();
    return () => { active = false; };
  }, [slug]);

  const placeSuffix = biz
    ? [biz.city, biz.state].filter(Boolean).join(", ")
    : "";

  useDocumentMeta({media:{module:"directory",recordId:biz?.id,role:"cover"},
    title: biz
      ? `${biz.name} — ${biz.category}${placeSuffix ? ` in ${placeSuffix}` : ""} | DesiHerald`
      : "Business listing | DesiHerald",
    description: biz
      ? (biz.description?.slice(0, 155) ||
         `${biz.name} is a ${biz.category?.toLowerCase()} listing${placeSuffix ? ` in ${placeSuffix}` : ""} on the DesiHerald South Asian business directory.`)
      : undefined,
    canonicalPath: biz?.slug ? `/directory/${biz.slug}` : slug ? `/directory/${slug}` : undefined,
    image: biz?.cover_image ?? biz?.logo ?? undefined,
    noindex: !businessProfileIndexable({ found: !!biz && !notFound, hasName: !!biz?.name }),
    jsonLd: biz
      ? [
          {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            name: biz.name,
            description: biz.description ?? undefined,
            url: absoluteUrl(`/directory/${biz.slug}`),
            image: biz.cover_image ?? biz.logo ?? undefined,
            priceRange: biz.price_range ?? undefined,
            telephone: biz.phone ?? undefined,
            sameAs: biz.website ? [biz.website] : undefined,
            address: biz.address
              ? {
                  "@type": "PostalAddress",
                  streetAddress: biz.address,
                  addressLocality: biz.city ?? undefined,
                  addressRegion: biz.state ?? undefined,
                  postalCode: biz.zip ?? undefined,
                  addressCountry: "US",
                }
              : undefined,
            geo:
              biz.latitude != null && biz.longitude != null
                ? { "@type": "GeoCoordinates", latitude: Number(biz.latitude), longitude: Number(biz.longitude) }
                : undefined,
            openingHours: openingHoursSpec(biz.hours),
            aggregateRating:
              biz.rating && (biz.reviews_count ?? 0) > 0
                ? { "@type": "AggregateRating", ratingValue: Number(biz.rating), reviewCount: biz.reviews_count }
                : undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Directory", item: absoluteUrl("/directory") },
              biz.category
                ? {
                    "@type": "ListItem",
                    position: 2,
                    name: biz.category,
                    item: absoluteUrl(`/directory/category/${slugify(biz.category)}`),
                  }
                : null,
              biz.city
                ? {
                    "@type": "ListItem",
                    position: biz.category ? 3 : 2,
                    name: biz.city,
                    item: absoluteUrl(`/directory/city/${slugify(biz.city)}`),
                  }
                : null,
              {
                "@type": "ListItem",
                position: 2 + (biz.category ? 1 : 0) + (biz.city ? 1 : 0),
                name: biz.name,
                item: absoluteUrl(`/directory/${biz.slug}`),
              },
            ].filter(Boolean),
          },
        ]
      : null,
  });

  /** One helper for every intent CTA on this page. */
  const act = (type: Parameters<typeof track>[0]["type"], metadata?: Record<string, unknown>) => () => {
    if (!biz) return;
    track({
      type,
      business_id: biz.id,
      surface: "business_profile",
      category: biz.category,
      city: biz.city,
      state: biz.state,
      metadata,
    });
  };

  const directionsUrl = biz
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        [biz.address, biz.city, biz.state, biz.zip].filter(Boolean).join(", ") || biz.name,
      )}`
    : "#";


  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        {loading ? (
          <div className="container py-8 space-y-6">
            <Skeleton className="h-64 md:h-96 w-full rounded-2xl" />
            <div className="grid lg:grid-cols-[1fr_360px] gap-8">
              <div className="space-y-4">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-32 w-full" />
              </div>
              <Skeleton className="h-80 w-full rounded-2xl" />
            </div>
          </div>
        ) : notFound || !biz ? (
          <div className="container py-20 text-center">
            <h1 className="text-2xl font-bold text-secondary">Business not found</h1>
            <p className="text-muted-foreground mt-2">It may have been removed or is awaiting approval.</p>
            <Button asChild variant="hero" className="mt-6">
              <Link to="/directory"><ArrowLeft className="h-4 w-4" /> Back to Directory</Link>
            </Button>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <div className="container pt-4 pb-2">
              <nav className="flex items-center gap-1 text-xs text-muted-foreground">
                <Link to="/" className="hover:text-primary">Home</Link>
                <ChevronRight className="h-3 w-3" />
                <Link to="/directory" className="hover:text-primary">Directory</Link>
                <ChevronRight className="h-3 w-3" />
                <Link to="/directory" className="hover:text-primary">{biz.category}</Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-secondary font-medium truncate">{biz.name}</span>
              </nav>
            </div>

            {/* Hero / cover */}
            <section className="container">
              <div className="relative aspect-[21/9] md:aspect-[3/1] rounded-2xl overflow-hidden shadow-card">
                <ResolvedMedia module="directory" recordId={biz.id} role="cover" src={resolveImg(biz.cover_image)} alt={biz.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-secondary/80 via-secondary/20 to-transparent" />
                <div className="absolute top-4 left-4 flex gap-2">
                  {biz.featured && <Badge variant="featured">Featured</Badge>}
                  {biz.plan === "premium" && (
                    <span className="inline-flex items-center gap-1 bg-secondary text-secondary-foreground text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full">
                      <Sparkles className="h-3 w-3" /> Premium
                    </span>
                  )}
                </div>
                <div className="absolute top-4 right-4 flex gap-2">
                  <Button size="icon" variant="secondary" aria-label="Save listing" onClick={act("save_clicked")} className="h-9 w-9 rounded-full bg-white/95 hover:bg-white text-secondary">
                    <Bookmark className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="secondary"
                    aria-label="Share listing"
                    className="h-9 w-9 rounded-full bg-white/95 hover:bg-white text-secondary"
                    onClick={() => {
                      act("share_clicked")();
                      if (navigator.share) void navigator.share({ title: biz.name, url: window.location.href }).catch(() => {});
                      else void navigator.clipboard?.writeText(window.location.href);
                    }}
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="absolute bottom-0 inset-x-0 p-5 md:p-8 text-secondary-foreground">
                  <div className="flex items-end gap-4">
                    {(
                      <div className="hidden md:block h-20 w-20 rounded-2xl overflow-hidden bg-white shadow-elevated shrink-0">
                        <ResolvedMedia module="directory" recordId={biz.id} role="logo" variant="logo_square" fallback={null} src={resolveImg(biz.logo)} alt="" className="w-full h-full" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase tracking-widest opacity-80">
                        {biz.category}{biz.subcategory && ` • ${biz.subcategory}`}
                      </div>
                      <h1 className="mt-1 text-2xl md:text-4xl font-bold leading-tight">{biz.name}</h1>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs md:text-sm">
                        {biz.rating ? (
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Star className="h-4 w-4 fill-current text-warning" />
                            {Number(biz.rating).toFixed(1)}
                            <span className="opacity-80 font-normal">({biz.reviews_count ?? 0} reviews)</span>
                          </span>
                        ) : null}
                        {(biz.neighborhood || biz.city) && (
                          <span className="inline-flex items-center gap-1 opacity-90">
                            <MapPin className="h-3.5 w-3.5" />
                            {[biz.neighborhood, biz.city].filter(Boolean).join(", ")}
                          </span>
                        )}
                        {biz.price_range && <span className="opacity-90">{biz.price_range}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Content grid */}
            <section className="container py-8 grid lg:grid-cols-[1fr_360px] gap-8">
              {/* Main */}
              <div className="space-y-8">
                {biz.description && (
                  <div>
                    <h2 className="text-xl font-bold text-secondary">About</h2>
                    <p className="mt-3 text-sm md:text-base text-muted-foreground leading-relaxed whitespace-pre-line">
                      {biz.description}
                    </p>
                  </div>
                )}

                {biz.tags?.length > 0 && (
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-3">Tags</h3>
                    <div className="flex flex-wrap gap-2">
                      {biz.tags.map((t) => (
                        <span key={t} className="text-xs font-medium px-3 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {biz.gallery?.length > 0 && (
                  <div>
                    <h2 className="text-xl font-bold text-secondary mb-4">Gallery</h2>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {biz.gallery.map((g, i) => (
                        <div key={i} className="aspect-square rounded-xl overflow-hidden bg-muted">
                          <ResolvedMedia src={resolveImg(g)} alt="" className="w-full h-full object-cover hover:scale-105 transition-smooth" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <BusinessDealsStrip businessSlug={biz.slug} />

                <EntityReelsStrip kind="business" entityId={biz.id} title="Reels from this business" className="mb-8" />

                <BusinessCommunityLayer businessId={biz.id} businessName={biz.name} />

                <ReviewsSection businessId={biz.id} businessOwnerId={biz.owner_id} />

                {related.length > 0 && (
                  <div>
                    <h2 className="text-xl font-bold text-secondary mb-4">Similar businesses</h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {related.map((r) => (
                        <Link key={r.id} to={`/directory/${r.slug}`} className="group bg-card rounded-2xl overflow-hidden border border-border/60 hover:shadow-card transition-smooth">
                          <div className="aspect-[4/3] overflow-hidden">
                            <ResolvedMedia module="directory" recordId={r.id} role="cover" src={resolveImg(r.cover_image)} alt={r.name} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
                          </div>
                          <div className="p-3">
                            <div className="font-semibold text-secondary text-sm truncate group-hover:text-primary">{r.name}</div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">{[r.neighborhood, r.city].filter(Boolean).join(", ")}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar */}
              <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                <div className="bg-card rounded-2xl border border-border/60 p-5 space-y-4">
                  <h3 className="font-semibold text-secondary">Contact & Info</h3>

                  {biz.address && (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={act("directions_clicked")}
                      className="flex items-start gap-3 text-sm hover:text-primary"
                    >
                      <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <span className="text-muted-foreground">
                        {biz.address}
                        {(biz.city || biz.state || biz.zip) && (
                          <span className="block">{[biz.city, biz.state, biz.zip].filter(Boolean).join(", ")}</span>
                        )}
                        <span className="block text-xs text-primary mt-0.5">Get directions</span>
                      </span>
                    </a>
                  )}
                  {biz.phone && (
                    <a href={`tel:${biz.phone}`} onClick={act("phone_clicked")} className="flex items-center gap-3 text-sm hover:text-primary">
                      <Phone className="h-4 w-4 text-primary shrink-0" /> {biz.phone}
                    </a>
                  )}
                  {biz.website && (
                    <a href={biz.website} target="_blank" rel="noreferrer" onClick={act("website_clicked")} className="flex items-center gap-3 text-sm hover:text-primary truncate">
                      <Globe className="h-4 w-4 text-primary shrink-0" />
                      <span className="truncate">{biz.website.replace(/^https?:\/\//, "")}</span>
                    </a>
                  )}
                  {biz.email && (
                    <a href={`mailto:${biz.email}`} onClick={act("email_clicked")} className="flex items-center gap-3 text-sm hover:text-primary truncate">
                      <Mail className="h-4 w-4 text-primary shrink-0" />
                      <span className="truncate">{biz.email}</span>
                    </a>
                  )}

                  <div className="flex flex-col gap-2 pt-2">
                    <LeadFormsDialog businessId={biz.id} businessName={biz.name} defaultType="contact" surface="business_profile"
                      trigger={<Button variant="hero" className="w-full"><Mail className="h-4 w-4" /> Contact business</Button>} />
                    <div className="grid grid-cols-2 gap-2">
                      <LeadFormsDialog businessId={biz.id} businessName={biz.name} defaultType="quote" surface="business_profile"
                        trigger={<Button variant="outline" className="w-full"><FileText className="h-4 w-4" /> Quote</Button>} />
                      <LeadFormsDialog businessId={biz.id} businessName={biz.name} defaultType="consultation" surface="business_profile"
                        trigger={<Button variant="outline" className="w-full"><CalendarClock className="h-4 w-4" /> Book</Button>} />
                    </div>
                    {biz.phone && (
                      <Button asChild variant="ghost" className="w-full">
                        <a href={`tel:${biz.phone}`} onClick={act("phone_clicked")}><Phone className="h-4 w-4" /> Call directly</a>
                      </Button>
                    )}
                    {biz.website && (
                      <Button asChild variant="ghost" className="w-full">
                        <a href={biz.website} target="_blank" rel="noreferrer" onClick={act("website_clicked")}><Globe className="h-4 w-4" /> Visit website</a>
                      </Button>
                    )}
                  </div>


                  {(biz.social_links?.facebook || biz.social_links?.instagram || biz.social_links?.twitter) && (
                    <div className="flex items-center gap-2 pt-1">
                      {biz.social_links.facebook && (
                        <a href={biz.social_links.facebook} target="_blank" rel="noreferrer" onClick={act("social_clicked", { network: "facebook" })} className="h-9 w-9 grid place-items-center rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-smooth">
                          <Facebook className="h-4 w-4" />
                        </a>
                      )}
                      {biz.social_links.instagram && (
                        <a href={biz.social_links.instagram} target="_blank" rel="noreferrer" onClick={act("social_clicked", { network: "instagram" })} className="h-9 w-9 grid place-items-center rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-smooth">
                          <Instagram className="h-4 w-4" />
                        </a>
                      )}
                      {biz.social_links.twitter && (
                        <a href={biz.social_links.twitter} target="_blank" rel="noreferrer" onClick={act("social_clicked", { network: "twitter" })} className="h-9 w-9 grid place-items-center rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-smooth">
                          <Twitter className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {biz.hours && Object.keys(biz.hours).length > 0 && (
                  <div className="bg-card rounded-2xl border border-border/60 p-5">
                    <h3 className="font-semibold text-secondary flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" /> Hours
                    </h3>
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {DAYS.map((d) => (
                        <li key={d} className="flex justify-between gap-4">
                          <span className="text-muted-foreground">{d}</span>
                          <span className="text-secondary font-medium">{biz.hours[d] || biz.hours[d.toLowerCase()] || "Closed"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="bg-gradient-warm border border-primary/15 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-secondary font-semibold">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    {biz.owner_id ? "Verified Listing" : "Own this business?"}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {biz.owner_id
                      ? "This business is part of the DesiHerald trusted directory, claimed and managed by its owner."
                      : "Claim this listing to manage info, reply to reviews, and receive leads directly."}
                  </p>
                  <div onClickCapture={act("claim_clicked")}>
                    <ClaimBusinessDialog
                      businessId={biz.id}
                      businessName={biz.name}
                      alreadyClaimed={!!biz.owner_id}
                    />
                  </div>

                </div>
              </aside>
            </section>
          </>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default BusinessDetail;
