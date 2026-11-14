import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import RecordDrawer from "@/components/admin/RecordDrawer";
import StatusBadge from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink } from "lucide-react";
import { INQUIRY_STATUS_LABELS, INQUIRY_TYPE_LABELS } from "@/lib/marketplace/inquiries";

type Row = {
  id: string;
  listing_id: string;
  listing_title_snapshot: string | null;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  message: string;
  inquiry_type: string;
  status: string;
  source: string;
  seller_user_id: string;
  seller_read_at: string | null;
  seller_replied_at: string | null;
  created_at: string;
};

/** Staff oversight only — inquiry status transitions stay with the seller. */
export default function MarketplaceInquiriesTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [drawer, setDrawer] = useState<Row | null>(null);

  const load = async () => {
    setLoading(true);
    let q: any = supabase
      .from("marketplace_inquiries")
      .select("id,listing_id,listing_title_snapshot,buyer_name,buyer_email,buyer_phone,message,inquiry_type,status,source,seller_user_id,seller_read_at,seller_replied_at,created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (filter !== "all") q = q.eq("status", filter);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows((data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const columns: Column<Row>[] = useMemo(() => [
    { key: "listing_title_snapshot", label: "Listing", render: (r) => <span className="font-medium">{r.listing_title_snapshot || r.listing_id.slice(0, 8)}</span> },
    { key: "buyer_name", label: "Buyer", render: (r) => r.buyer_name },
    { key: "inquiry_type", label: "Type", render: (r) => (INQUIRY_TYPE_LABELS as any)[r.inquiry_type] || r.inquiry_type },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "response", label: "Seller response",
      render: (r) => r.seller_replied_at
        ? <span className="text-xs text-emerald-600">Replied</span>
        : r.seller_read_at
          ? <span className="text-xs text-amber-600">Read, no reply</span>
          : <span className="text-xs text-rose-600">Unread</span>,
    },
    { key: "created_at", label: "Received", render: (r) => new Date(r.created_at).toLocaleDateString() },
  ], []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Read-only oversight of buyer → seller contact. Sellers own the reply workflow.</p>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All inquiries</SelectItem>
            {Object.entries(INQUIRY_STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <AdminDataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchKeys={["listing_title_snapshot", "buyer_name", "buyer_email", "message"] as any}
        exportName="marketplace-inquiries"
        persistKey="marketplace-inquiries"
        onRowClick={(r) => setDrawer(r)}
        emptyState={{ title: "No inquiries yet", description: "Buyer messages sent from listing pages appear here." }}
        actions={(r) => (
          <Button asChild size="sm" variant="ghost" title="View listing">
            <Link to={`/marketplace/listing/${r.listing_id}`} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
          </Button>
        )}
      />

      <RecordDrawer
        open={!!drawer}
        onOpenChange={(v) => !v && setDrawer(null)}
        title={drawer?.listing_title_snapshot || "Inquiry"}
        subtitle="Marketplace inquiry"
        status={drawer?.status}
        fields={drawer ? [
          { label: "Buyer", value: drawer.buyer_name },
          { label: "Email", value: drawer.buyer_email },
          { label: "Phone", value: drawer.buyer_phone || "—" },
          { label: "Type", value: (INQUIRY_TYPE_LABELS as any)[drawer.inquiry_type] || drawer.inquiry_type },
          { label: "Source", value: drawer.source },
          { label: "Received", value: new Date(drawer.created_at).toLocaleString() },
          { label: "Read by seller", value: drawer.seller_read_at ? new Date(drawer.seller_read_at).toLocaleString() : "Not yet" },
          { label: "Replied", value: drawer.seller_replied_at ? new Date(drawer.seller_replied_at).toLocaleString() : "Not yet" },
          { label: "Message", value: drawer.message },
        ] : []}
      />
    </div>
  );
}
