import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ExternalLink, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listingIndexable, listingPath, categoryPath,
  MIN_SUBCATEGORY_LISTINGS, MIN_GEO_LISTINGS,
} from "@/lib/seo/marketplaceSeo";

/**
 * Admin SEO visibility (M8).
 *
 * Reports what the Marketplace is actually publishing to search engines and,
 * more usefully, what is being withheld and why — so quality problems are
 * visible instead of silently costing organic reach.
 */
export default function MarketplaceSeoTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "marketplace", "seo-coverage"],
    staleTime: 60_000,
    queryFn: async () => {
      const [{ data: listings }, { data: cats }] = await Promise.all([
        supabase
          .from("classifieds_listings")
          .select("id,title,description,status,expires_at,category_id,city,state")
          .eq("status", "active")
          .limit(1000),
        supabase.from("marketplace_categories").select("id,slug,name,parent_id,is_active").eq("is_active", true),
      ]);
      return { listings: listings ?? [], cats: cats ?? [] };
    },
  });

  if (isLoading || !data) return <Skeleton className="h-64 w-full rounded-2xl" />;

  const rows = data.listings.map((l) => ({
    ...l,
    indexable: listingIndexable({
      status: l.status,
      expiresAt: l.expires_at,
      title: l.title,
      description: l.description,
    }),
  }));
  const eligible = rows.filter((r) => r.indexable);
  const blocked = rows.filter((r) => !r.indexable);

  const reason = (l: (typeof rows)[number]) =>
    !l.title || l.title.trim().length < 8
      ? "Title too short"
      : !l.description || l.description.trim().length < 40
        ? "Description under 40 characters"
        : "Expired or not active";

  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const catCounts = new Map<string, number>();
  eligible.forEach((l) => {
    const c = catById.get(l.category_id ?? "");
    if (c) catCounts.set(c.id, (catCounts.get(c.id) ?? 0) + 1);
  });

  const geoCounts = new Map<string, number>();
  eligible.forEach((l) => {
    if (l.city) {
      const k = [l.city, l.state].filter(Boolean).join(", ");
      geoCounts.set(k, (geoCounts.get(k) ?? 0) + 1);
    }
  });
  const nearGeo = [...geoCounts.entries()]
    .filter(([, n]) => n < MIN_GEO_LISTINGS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const stat = (label: string, value: string | number, hint: string) => (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle></CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{hint}</p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {stat("Index-eligible listings", eligible.length, "Live, complete and advertised in sitemap.xml")}
        {stat("Withheld listings", blocked.length, "Active but too thin to index — fix content to unlock")}
        {stat("Indexed categories", [...catCounts.values()].filter((n) => n >= 1).length, `Subcategories need ${MIN_SUBCATEGORY_LISTINGS}+ listings`)}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Listings withheld from search</CardTitle>
          <Badge variant="secondary">{blocked.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {blocked.length === 0 && (
            <p className="text-sm text-muted-foreground">Every active listing meets the indexation quality bar.</p>
          )}
          {blocked.slice(0, 25).map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{l.title || "Untitled listing"}</p>
                <p className="text-xs text-muted-foreground">{reason(l)}</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to={listingPath(l.id, l.title)} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Geographic pages close to eligibility</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-muted-foreground">
            A city page is published only at {MIN_GEO_LISTINGS}+ index-eligible listings, which prevents thin
            programmatic pages. These markets need more supply.
          </p>
          {nearGeo.length === 0 && <p className="text-sm text-muted-foreground">No partial markets.</p>}
          {nearGeo.map(([place, n]) => (
            <div key={place} className="flex items-center justify-between text-sm">
              <span>{place}</span>
              <span className="text-muted-foreground">{n} / {MIN_GEO_LISTINGS}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Published taxonomy pages</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {[...catCounts.entries()].map(([id, n]) => {
            const c = catById.get(id)!;
            return (
              <Link
                key={id}
                to={categoryPath(c.slug)}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-full border border-border/60 px-3 py-1 text-xs hover:border-primary hover:text-primary"
              >
                <Search className="h-3 w-3" /> {c.name} · {n}
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
