import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import AdminMarketplaceListings from "@/pages/admin/AdminMarketplaceNew";
import MarketplaceOverviewTab from "@/components/admin/marketplace/MarketplaceOverviewTab";
import MarketplaceReportsTab from "@/components/admin/marketplace/MarketplaceReportsTab";
import MarketplaceSellersTab from "@/components/admin/marketplace/MarketplaceSellersTab";
import MarketplaceInquiriesTab from "@/components/admin/marketplace/MarketplaceInquiriesTab";
import MarketplaceTaxonomyTab from "@/components/admin/marketplace/MarketplaceTaxonomyTab";
import MarketplaceAnalyticsTab from "@/components/admin/marketplace/MarketplaceAnalyticsTab";
import MarketplaceSeoTab from "@/components/admin/marketplace/MarketplaceSeoTab";
import MarketplaceCommercialTab from "@/components/admin/marketplace/MarketplaceCommercialTab";
import MarketplaceLaunchTab from "@/components/admin/marketplace/MarketplaceLaunchTab";
import MarketplacePilotTab from "@/components/admin/marketplace/MarketplacePilotTab";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "listings", label: "Listings" },
  { value: "reports", label: "Reports" },
  { value: "sellers", label: "Sellers" },
  { value: "inquiries", label: "Inquiries" },
  { value: "analytics", label: "Analytics" },
  { value: "seo", label: "SEO" },
  { value: "commercial", label: "Commercial" },
  { value: "taxonomy", label: "Taxonomy" },
  { value: "launch", label: "Launch" },
  { value: "pilot", label: "Pilot cohort" },
  { value: "audit", label: "Audit trail" },
];


function MarketplaceAuditTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("admin_audit_log")
        .select("id,action,record_table,record_id,diff,created_at,actor_id")
        .eq("module", "marketplace")
        .order("created_at", { ascending: false })
        .limit(300);
      setRows((data as any[]) || []);
      setLoading(false);
    })();
  }, []);

  const columns: Column<any>[] = useMemo(() => [
    { key: "action", label: "Action", render: (r) => <span className="font-medium">{String(r.action).replace(/^marketplace_/, "").replace(/_/g, " ")}</span> },
    { key: "record_table", label: "Record", render: (r) => <span className="text-xs text-muted-foreground">{r.record_table} · {String(r.record_id || "").slice(0, 8)}</span> },
    { key: "diff", label: "Details", render: (r) => <code className="text-[11px]">{r.diff ? JSON.stringify(r.diff).slice(0, 90) : "—"}</code> },
    { key: "created_at", label: "When", render: (r) => new Date(r.created_at).toLocaleString() },
  ], []);

  return (
    <AdminDataTable
      rows={rows}
      columns={columns}
      loading={loading}
      searchKeys={["action", "record_table", "record_id"] as any}
      exportName="marketplace-audit"
      persistKey="marketplace-audit"
      emptyState={{ title: "No Marketplace actions logged yet", description: "Moderation, featured and trust changes are recorded here." }}
    />
  );
}

export default function AdminMarketplaceCenter() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") && TABS.some((t) => t.value === params.get("tab")) ? (params.get("tab") as string) : "overview";
  const setTab = (v: string) => setParams((p) => { p.set("tab", v); return p; }, { replace: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Marketplace Operations</h1>
        <p className="text-sm text-muted-foreground">
          One place to review listings, resolve reports, manage seller trust, oversee buyer inquiries and control taxonomy.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex w-full flex-wrap justify-start">
          {TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="overview" className="mt-6"><MarketplaceOverviewTab onGoto={setTab} /></TabsContent>
        <TabsContent value="listings" className="mt-6"><AdminMarketplaceListings /></TabsContent>
        <TabsContent value="reports" className="mt-6"><MarketplaceReportsTab /></TabsContent>
        <TabsContent value="sellers" className="mt-6"><MarketplaceSellersTab /></TabsContent>
        <TabsContent value="inquiries" className="mt-6"><MarketplaceInquiriesTab /></TabsContent>
        <TabsContent value="analytics" className="mt-6"><MarketplaceAnalyticsTab /></TabsContent>
        <TabsContent value="seo" className="mt-6"><MarketplaceSeoTab /></TabsContent>
        <TabsContent value="commercial" className="mt-6"><MarketplaceCommercialTab /></TabsContent>
        <TabsContent value="taxonomy" className="mt-6"><MarketplaceTaxonomyTab /></TabsContent>
        <TabsContent value="launch" className="mt-6"><MarketplaceLaunchTab /></TabsContent>
        <TabsContent value="pilot" className="mt-6"><MarketplacePilotTab /></TabsContent>

        <TabsContent value="audit" className="mt-6"><MarketplaceAuditTab /></TabsContent>
      </Tabs>
    </div>
  );
}
