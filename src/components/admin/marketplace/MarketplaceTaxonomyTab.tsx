import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { logAudit } from "@/lib/admin/audit";
import { Input } from "@/components/ui/input";
import { setCategoryDuration } from "@/lib/marketplace/moderation";

type Cat = {
  id: string;
  slug: string;
  name: string;
  parent_id: string | null;
  sort_order: number | null;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
  /** M6: how long an approved listing in this category stays public. */
  listing_duration_days: number | null;
};

export default function MarketplaceTaxonomyTab() {
  const [rows, setRows] = useState<Cat[]>([]);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [cat, lis] = await Promise.all([
      supabase.from("marketplace_categories").select("id,slug,name,parent_id,sort_order,is_active,seo_title,seo_description,listing_duration_days").order("sort_order").limit(500),
      supabase.from("classifieds_listings").select("category_id,subcategory_id,category,subcategory,status,expires_at").limit(4000),
    ]);
    if (cat.error) toast.error(cat.error.message);
    const cats = ((cat.data as any[]) || []) as Cat[];
    const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
    const m = new Map<string, number>();
    const bump = (id?: string | null) => { if (id) m.set(id, (m.get(id) || 0) + 1); };
    for (const l of (lis.data as any[]) || []) {
      // Same public eligibility as marketplace_search: expired inventory is never counted.
      if (l.status !== "active") continue;
      if (l.expires_at && new Date(l.expires_at) <= new Date()) continue;
      bump(l.category_id ?? bySlug.get(l.category));
      bump(l.subcategory_id ?? bySlug.get(l.subcategory));
    }
    setCounts(m);
    setRows((cat.data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const parents = useMemo(() => new Map(rows.filter((r) => !r.parent_id).map((r) => [r.id, r.name])), [rows]);

  const toggleActive = async (row: Cat) => {
    const next = !row.is_active;
    const { error } = await supabase.from("marketplace_categories").update({ is_active: next }).eq("id", row.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: next ? "taxonomy:activated" : "taxonomy:deactivated", module: "marketplace", record_table: "marketplace_categories", record_id: row.id, diff: { is_active: next } });
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, is_active: next } : r)));
    toast.success(next ? "Category is live" : "Category hidden from the Marketplace");
  };

  // Duration changes apply to FUTURE publications and renewals only — existing
  // expires_at values are never rewritten, so live inventory does not shift underneath sellers.
  const saveDuration = async (row: Cat, raw: string) => {
    const days = parseInt(raw, 10);
    if (!Number.isFinite(days) || days < 1 || days > 365) return toast.error("Enter 1-365 days");
    if (days === (row.listing_duration_days ?? null)) return;
    try {
      await setCategoryDuration(row.id, days);
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, listing_duration_days: days } : r)));
      toast.success(`New listings in ${row.name} will run for ${days} days`);
    } catch (e: any) {
      toast.error(e?.message || "Could not update the listing duration");
    }
  };

  const columns: Column<Cat>[] = useMemo(() => [
    {
      key: "name", label: "Category",
      render: (r) => (
        <span className={r.parent_id ? "pl-4 text-muted-foreground" : "font-medium"}>
          {r.parent_id ? `↳ ${r.name}` : r.name}
        </span>
      ),
    },
    { key: "parent", label: "Parent", render: (r) => (r.parent_id ? parents.get(r.parent_id) || "—" : <Badge variant="outline">Top level</Badge>) },
    { key: "slug", label: "Slug", render: (r) => <code className="text-xs">{r.slug}</code> },
    { key: "listings", label: "Active listings", render: (r) => String(counts.get(r.id) || 0) },
    { key: "seo", label: "SEO", render: (r) => (r.seo_title && r.seo_description ? <span className="text-xs text-emerald-600">Complete</span> : <span className="text-xs text-amber-600">Incomplete</span>) },
    {
      key: "listing_duration_days",
      label: "Listing days",
      render: (r) => (
        <Input
          type="number" min={1} max={365}
          defaultValue={r.listing_duration_days ?? ""}
          placeholder="default"
          className="h-8 w-24"
          onBlur={(e) => e.target.value && saveDuration(r, e.target.value)}
        />
      ),
    },
    { key: "sort_order", label: "Order", render: (r) => String(r.sort_order ?? 0) },
    { key: "is_active", label: "Live", render: (r) => <Switch checked={r.is_active} onCheckedChange={() => toggleActive(r)} /> },
  ], [parents, counts]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Canonical Marketplace taxonomy. Turning a category off hides it from browse, search and the post form — existing listings keep their assignment. Listing days set how long a newly approved or renewed listing stays public — existing expiry dates are never changed.
      </p>
      <AdminDataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchKeys={["name", "slug"] as any}
        exportName="marketplace-taxonomy"
        persistKey="marketplace-taxonomy"
        pageSize={50}
        emptyState={{ title: "No categories", description: "Marketplace taxonomy has not been seeded." }}
        actions={(r) => (
          !r.parent_id ? (
            <Button asChild size="sm" variant="ghost" title="View category page">
              <Link to={`/marketplace/c/${r.slug}`} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
            </Button>
          ) : null
        )}
      />
    </div>
  );
}
