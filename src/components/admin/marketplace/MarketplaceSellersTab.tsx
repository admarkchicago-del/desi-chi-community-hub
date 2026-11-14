import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import RecordDrawer from "@/components/admin/RecordDrawer";
import StatusBadge from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { setSellerTrust } from "@/lib/marketplace/admin";

type SellerRow = {
  user_id: string;
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  city: string | null;
  state: string | null;
  rating: number | null;
  listings_count: number | null;
  badge: string | null;
  email_verified: boolean | null;
  phone_verified: boolean | null;
  identity_verified: boolean | null;
  business_verified: boolean | null;
  created_at: string;
};

const BADGES = ["none", "verified_seller", "verified_business", "trusted_member"];

export default function MarketplaceSellersTab() {
  const [rows, setRows] = useState<SellerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState<SellerRow | null>(null);
  const [stats, setStats] = useState<Map<string, { listings: number; flags: number; inquiries: number }>>(new Map());
  const [verifications, setVerifications] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const [sp, lt, vr] = await Promise.all([
      supabase.from("seller_profiles").select("id,user_id,display_name,avatar_url,city,state,rating,listings_count,badge,email_verified,phone_verified,identity_verified,business_verified,created_at").limit(1000),
      supabase.from("classifieds_listings").select("seller_id,report_count,inquiry_count").limit(4000),
      supabase.from("seller_verification_requests").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    if (sp.error) toast.error(sp.error.message);
    const m = new Map<string, { listings: number; flags: number; inquiries: number }>();
    for (const l of (lt.data as any[]) || []) {
      if (!l.seller_id) continue;
      const cur = m.get(l.seller_id) || { listings: 0, flags: 0, inquiries: 0 };
      cur.listings += 1;
      cur.flags += l.report_count || 0;
      cur.inquiries += l.inquiry_count || 0;
      m.set(l.seller_id, cur);
    }
    setStats(m);
    setVerifications((vr.data as any[]) || []);
    setRows(((sp.data as any[]) || []).map((r) => ({ ...r })));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const applyTrust = async (row: SellerRow, patch: Parameters<typeof setSellerTrust>[1]) => {
    setBusy(true);
    try {
      await setSellerTrust(row.user_id, patch);
      toast.success("Seller trust updated");
      await load();
      setDrawer((d) => (d ? { ...d, ...(patch.badge ? { badge: patch.badge } : {}), ...(patch.identityVerified != null ? { identity_verified: patch.identityVerified } : {}), ...(patch.businessVerified != null ? { business_verified: patch.businessVerified } : {}) } : d));
    } catch (e: any) { toast.error(e?.message || "Update failed"); }
    finally { setBusy(false); }
  };

  const pendingVerifications = verifications.filter((v) => v.status === "pending");

  const columns: Column<SellerRow>[] = useMemo(() => [
    {
      key: "display_name",
      label: "Seller",
      render: (r) => (
        <span className="inline-flex items-center gap-2">
          {r.avatar_url ? <img src={r.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" /> : <span className="h-6 w-6 rounded-full bg-muted" />}
          <span className="font-medium">{r.display_name || "Unnamed seller"}</span>
        </span>
      ),
    },
    { key: "location", label: "Location", render: (r) => [r.city, r.state].filter(Boolean).join(", ") || "—" },
    { key: "listings", label: "Listings", render: (r) => String(stats.get(r.user_id)?.listings ?? r.listings_count ?? 0) },
    { key: "inquiries", label: "Inquiries", render: (r) => String(stats.get(r.user_id)?.inquiries ?? 0) },
    {
      key: "flags", label: "Flags",
      render: (r) => {
        const f = stats.get(r.user_id)?.flags ?? 0;
        return f > 0 ? <Badge className="bg-rose-500 hover:bg-rose-500">{f}</Badge> : <span className="text-xs text-muted-foreground">0</span>;
      },
    },
    {
      key: "badge", label: "Trust",
      render: (r) => (
        <span className="inline-flex items-center gap-1">
          <Badge variant={r.badge && r.badge !== "none" ? "secondary" : "outline"} className="capitalize">{(r.badge || "none").replace(/_/g, " ")}</Badge>
          {r.identity_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}
        </span>
      ),
    },
    { key: "created_at", label: "Joined", render: (r) => new Date(r.created_at).toLocaleDateString() },
  ], [stats]);

  return (
    <div className="space-y-4">
      {pendingVerifications.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-300">{pendingVerifications.length} verification request{pendingVerifications.length === 1 ? "" : "s"} waiting</h3>
          <ul className="mt-2 space-y-1 text-xs">
            {pendingVerifications.slice(0, 5).map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2">
                <span>{v.kind} · {new Date(v.created_at).toLocaleDateString()}{v.proof_url ? "" : " · no proof attached"}</span>
                {v.proof_url && <a className="underline" href={v.proof_url} target="_blank" rel="noreferrer">Proof</a>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <AdminDataTable
        rows={rows as any}
        columns={columns}
        loading={loading}
        searchKeys={["display_name", "city", "state"] as any}
        exportName="marketplace-sellers"
        persistKey="marketplace-sellers"
        getRowKey={(r: any) => r.user_id}
        onRowClick={(r: any) => setDrawer(r)}
        emptyState={{ title: "No sellers yet", description: "Seller profiles are created the first time someone posts a Marketplace listing." }}
        actions={(r: any) => (
          <div className="flex justify-end gap-1">
            <Button asChild size="sm" variant="ghost" title="Public seller profile">
              <Link to={`/marketplace/seller/${r.user_id}`} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDrawer(r)}>Manage</Button>
          </div>
        )}
      />

      <RecordDrawer
        open={!!drawer}
        onOpenChange={(v) => !v && setDrawer(null)}
        title={drawer?.display_name || "Seller"}
        subtitle="Marketplace seller"
        fields={drawer ? [
          { label: "Location", value: [drawer.city, drawer.state].filter(Boolean).join(", ") || "—" },
          { label: "Listings", value: String(stats.get(drawer.user_id)?.listings ?? 0) },
          { label: "Inquiries received", value: String(stats.get(drawer.user_id)?.inquiries ?? 0) },
          { label: "Total flags", value: String(stats.get(drawer.user_id)?.flags ?? 0) },
          { label: "Email verified", value: drawer.email_verified ? "Yes" : "No" },
          { label: "Phone verified", value: drawer.phone_verified ? "Yes" : "No" },
          { label: "Joined", value: new Date(drawer.created_at).toLocaleString() },
        ] : []}
        footer={drawer && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Trust badge</label>
              <Select value={drawer.badge || "none"} onValueChange={(v) => applyTrust(drawer, { badge: v })}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{BADGES.map((b) => <SelectItem key={b} value={b}>{b.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => applyTrust(drawer, { identityVerified: !drawer.identity_verified })}>
                {drawer.identity_verified ? "Remove identity verification" : "Mark identity verified"}
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => applyTrust(drawer, { businessVerified: !drawer.business_verified })}>
                {drawer.business_verified ? "Remove business verification" : "Mark business verified"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">Trust changes are written to the admin audit trail.</p>
          </div>
        )}
      />
    </div>
  );
}
