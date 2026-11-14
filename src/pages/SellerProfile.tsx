import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SellerBadge from "@/components/marketplace/SellerBadge";
import MarketplaceCard, { type MarketplaceListing } from "@/components/marketplace/MarketplaceCard";
import { useSavedListings } from "@/hooks/useSavedListings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SellerProfile() {
  // The route param is the public seller reference (seller_profiles.id), never
  // an auth user id — account identifiers are no longer exposed to the client.
  const { userId: sellerRef } = useParams<{ userId: string }>();
  const [seller, setSeller] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [active, setActive] = useState<MarketplaceListing[]>([]);
  const [sold, setSold] = useState<MarketplaceListing[]>([]);
  const { savedIds, toggle } = useSavedListings();

  useEffect(() => {
    if (!sellerRef) return;
    (async () => {
      // Single gated authority: respects launch state, pilot scope and hides
      // test inventory. Raw table reads are no longer available to the public.
      const { data } = await supabase.rpc("marketplace_get_public_seller", { _ref: sellerRef });
      const payload = data as any;
      if (!payload) { setNotFound(true); return; }
      setSeller(payload);
      const all = (payload.listings || []) as any[];
      setActive(all.filter((l) => l.status === "active"));
      setSold(all.filter((l) => l.status === "sold"));
    })();
  }, [sellerRef]);

  if (notFound) {
    return (
      <div className="container py-20 text-center">
        <h1 className="text-xl font-semibold text-secondary">Seller unavailable</h1>
        <p className="text-muted-foreground mt-2">This seller profile isn’t available right now.</p>
        <Link to="/marketplace" className="text-primary text-sm mt-4 inline-block">Back to Marketplace</Link>
      </div>
    );
  }
  if (!seller) return <div className="container py-20 text-center text-muted-foreground">Loading seller...</div>;


  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <main>
        <div className="container py-4">
          <Link to="/marketplace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>

        <header className="container">
          <div className="bg-card border border-border/60 rounded-2xl p-6 shadow-soft flex flex-col md:flex-row gap-4 items-start md:items-center">
            {seller.avatar_url ? (
              <img src={seller.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <div className="h-20 w-20 rounded-full bg-muted grid place-items-center text-2xl font-bold text-muted-foreground">
                {(seller.display_name || "S")[0]}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold text-secondary">{seller.display_name || "Seller"}</h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
                <span>Member since {new Date(seller.member_since).getFullYear()}</span>
                {(seller.city || seller.state) && (
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {[seller.city, seller.state].filter(Boolean).join(", ")}</span>
                )}
              </div>
              <div className="mt-2"><SellerBadge badge={seller.badge} /></div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div><div className="text-xl font-bold text-secondary">{active.length}</div><div className="text-xs text-muted-foreground">Listings</div></div>
              <div><div className="text-xl font-bold text-secondary">{Number(seller.rating).toFixed(1)}</div><div className="text-xs text-muted-foreground">Rating</div></div>
              <div><div className="text-xl font-bold text-secondary">{seller.response_rate}%</div><div className="text-xs text-muted-foreground">Response</div></div>
            </div>
          </div>
        </header>

        <section className="container py-6">
          <Tabs defaultValue="active">
            <TabsList>
              <TabsTrigger value="active">Active ({active.length})</TabsTrigger>
              <TabsTrigger value="sold">Sold ({sold.length})</TabsTrigger>
              <TabsTrigger value="about">About</TabsTrigger>
              <TabsTrigger value="reviews">Reviews</TabsTrigger>
            </TabsList>
            <TabsContent value="active" className="mt-4">
              {active.length === 0 ? (
                <p className="text-muted-foreground p-6 bg-muted/40 rounded-xl">No active listings.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {active.map((l) => <MarketplaceCard key={l.id} listing={l} isSaved={savedIds.has(l.id)} onToggleSave={toggle} />)}
                </div>
              )}
            </TabsContent>
            <TabsContent value="sold" className="mt-4">
              {sold.length === 0 ? (
                <p className="text-muted-foreground p-6 bg-muted/40 rounded-xl">No sold listings yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {sold.map((l) => <MarketplaceCard key={l.id} listing={l} isSaved={savedIds.has(l.id)} onToggleSave={toggle} />)}
                </div>
              )}
            </TabsContent>
            <TabsContent value="about" className="mt-4">
              <div className="bg-card p-5 rounded-2xl border border-border/60">
                <p className="text-foreground/80 whitespace-pre-wrap">{seller.bio || "This seller has not added a bio."}</p>
              </div>
            </TabsContent>
            <TabsContent value="reviews" className="mt-4">
              <div className="bg-card p-5 rounded-2xl border border-border/60 text-muted-foreground text-sm">
                Reviews are coming soon.
              </div>
            </TabsContent>
          </Tabs>
        </section>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
