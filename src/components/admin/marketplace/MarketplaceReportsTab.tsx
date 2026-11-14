import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import RecordDrawer from "@/components/admin/RecordDrawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink, Flag, Check, X } from "lucide-react";
import { REPORT_REASON_LABELS, resolveReport, resolveListingReports, resetReportCount } from "@/lib/marketplace/admin";
import type { StaffModerationAction } from "@/lib/marketplace/status";

type ReportRow = {
  id: string;
  listing_id: string;
  reason: string;
  details: string | null;
  status: string;
  reporter_email: string | null;
  reporter_user_id: string | null;
  resolution_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  classifieds_listings?: { title: string | null; status: string | null; report_count: number | null; seller_id: string | null } | null;
};

const LISTING_ACTIONS: { value: string; label: string }[] = [
  { value: "none", label: "No change to the listing" },
  { value: "reject", label: "Reject listing" },
  { value: "suspend", label: "Suspend listing" },
  { value: "spam", label: "Mark listing as spam" },
  { value: "restore", label: "Restore listing to active" },
];

export default function MarketplaceReportsTab() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("pending");
  const [drawer, setDrawer] = useState<ReportRow | null>(null);
  const [note, setNote] = useState("");
  const [listingAction, setListingAction] = useState("none");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    let q: any = supabase
      .from("classified_reports")
      .select("id,listing_id,reason,details,status,reporter_email,reporter_user_id,resolution_note,reviewed_at,created_at,classifieds_listings(title,status,report_count,seller_id)")
      .order("created_at", { ascending: false })
      .limit(500);
    if (filter !== "all") q = q.eq("status", filter);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows((data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const openDrawer = (r: ReportRow) => { setDrawer(r); setNote(r.resolution_note || ""); setListingAction("none"); };

  const act = async (r: ReportRow, action: "uphold" | "dismiss") => {
    setBusy(true);
    try {
      await resolveReport(r.id, action, {
        note: note || undefined,
        listingAction: listingAction === "none" ? null : (listingAction as StaffModerationAction),
      });
      toast.success(action === "uphold" ? "Report upheld" : "Report dismissed");
      setDrawer(null);
      await load();
    } catch (e: any) { toast.error(e?.message || "Could not resolve the report."); }
    finally { setBusy(false); }
  };

  const columns: Column<ReportRow>[] = useMemo(() => [
    {
      key: "listing",
      label: "Listing",
      render: (r) => (
        <span className="font-medium">{r.classifieds_listings?.title || r.listing_id.slice(0, 8)}</span>
      ),
    },
    { key: "reason", label: "Reason", render: (r) => REPORT_REASON_LABELS[r.reason] || r.reason },
    {
      key: "flags",
      label: "Flags on listing",
      render: (r) => (r.classifieds_listings?.report_count || 0) > 0
        ? <span className="inline-flex items-center gap-1 text-rose-600"><Flag className="h-3 w-3" />{r.classifieds_listings?.report_count}</span>
        : <span className="text-xs text-muted-foreground">0</span>,
    },
    { key: "listing_status", label: "Listing status", render: (r) => <StatusBadge status={r.classifieds_listings?.status || "unknown"} /> },
    { key: "status", label: "Report", render: (r) => <StatusBadge status={r.status} /> },
    { key: "created_at", label: "Filed", render: (r) => new Date(r.created_at).toLocaleDateString() },
  ], []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Trust &amp; safety queue. Upholding a report can also action the listing in one step.</p>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="h-9 w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Open reports</SelectItem>
            <SelectItem value="approved">Upheld</SelectItem>
            <SelectItem value="rejected">Dismissed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="all">All reports</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <AdminDataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchKeys={["reason", "details", "reporter_email"] as any}
        exportName="marketplace-reports"
        persistKey="marketplace-reports"
        onRowClick={openDrawer}
        emptyState={{ title: "No reports in this view", description: "Buyer reports on Marketplace listings land here for review." }}
        bulkActions={[
          {
            label: "Dismiss",
            icon: <X className="h-3.5 w-3.5 mr-1" />,
            run: async (sel) => {
              for (const r of sel) {
                try { await resolveReport(r.id, "dismiss", { note: "Dismissed in bulk review" }); }
                catch (e: any) { toast.error(e?.message || "Dismiss failed"); break; }
              }
              await load();
            },
          },
          {
            label: "Uphold",
            variant: "destructive",
            icon: <Check className="h-3.5 w-3.5 mr-1" />,
            run: async (sel) => {
              for (const r of sel) {
                try { await resolveReport(r.id, "uphold", { note: "Upheld in bulk review" }); }
                catch (e: any) { toast.error(e?.message || "Uphold failed"); break; }
              }
              await load();
            },
          },
        ]}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            <Button asChild size="sm" variant="ghost" title="View listing">
              <Link to={`/marketplace/listing/${r.listing_id}`} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => openDrawer(r)}>Review</Button>
          </div>
        )}
      />

      <RecordDrawer
        open={!!drawer}
        onOpenChange={(v) => !v && setDrawer(null)}
        title={drawer?.classifieds_listings?.title || "Reported listing"}
        subtitle="Marketplace report"
        status={drawer?.status}
        fields={drawer ? [
          { label: "Reason", value: REPORT_REASON_LABELS[drawer.reason] || drawer.reason },
          { label: "Reporter", value: drawer.reporter_email || (drawer.reporter_user_id ? "Signed-in user" : "Anonymous") },
          { label: "Filed", value: new Date(drawer.created_at).toLocaleString() },
          { label: "Listing status", value: drawer.classifieds_listings?.status || "—" },
          { label: "Total flags", value: String(drawer.classifieds_listings?.report_count ?? 0) },
          { label: "Details", value: drawer.details || "—" },
        ] : []}
        footer={drawer && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Resolution note (stored in the audit trail)</label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Why are you upholding or dismissing this report?" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Action on the listing</label>
              <Select value={listingAction} onValueChange={setListingAction}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{LISTING_ACTIONS.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={() => act(drawer, "uphold")}>Uphold report</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => act(drawer, "dismiss")}>Dismiss report</Button>
              <Button
                size="sm" variant="ghost" disabled={busy}
                onClick={async () => {
                  try { await resolveListingReports(drawer.listing_id, "dismiss", "Cleared all open reports"); await resetReportCount(drawer.listing_id); toast.success("All flags cleared"); setDrawer(null); await load(); }
                  catch (e: any) { toast.error(e?.message || "Could not clear flags."); }
                }}
              >
                Clear all flags on this listing
              </Button>
            </div>
          </div>
        )}
      />
    </div>
  );
}
