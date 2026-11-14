import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { AlertTriangle, Check, X, Clock, Archive, Star, ExternalLink, RefreshCw } from "lucide-react";
import {
  DEAL_LIFECYCLE_LABEL, adminDealsApprove, adminDealsArchive, adminDealsExpire,
  adminDealsReject, adminDealsSetFeatured, dealsErrorMessage,
} from "@/lib/deals/api";

type Row = Record<string, any>;

const QUEUES = [
  { key: "pending", label: "Awaiting review" },
  { key: "active", label: "Live" },
  { key: "rejected", label: "Rejected" },
  { key: "expired", label: "Expired" },
  { key: "draft", label: "Drafts" },
  { key: "archived", label: "Archived" },
] as const;

const fmtPrice = (c?: number | null) => (c == null ? null : `$${(c / 100).toFixed(2)}`);
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleString() : "—");

const statusTone: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  rejected: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  expired: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  draft: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
};

function validationIssues(r: Row): string[] {
  const out: string[] = [];
  if (!r.category_slug) out.push("No category");
  if (!r.ends_at) out.push("No end date");
  if (r.ends_at && new Date(r.ends_at) <= new Date()) out.push("End date is in the past");
  if (r.starts_at && r.ends_at && new Date(r.ends_at) <= new Date(r.starts_at)) out.push("End before start");
  if (!r.discount_label && r.price_cents == null && r.discount_pct == null) out.push("No offer value");
  if (!r.description || r.description.trim().length < 20) out.push("Description too short");
  if (!r.image_path) out.push("No image");
  return out;
}

export default function AdminDealsNew() {
  const [rows, setRows] = useState<Row[]>([]);
  const [bizs, setBizs] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [rejecting, setRejecting] = useState<Row | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [d, b] = await Promise.all([
      supabase
        .from("deals")
        .select(
          "id,title,slug,status,business_id,submitter_id,category_slug,deal_type,description,discount_label,discount_pct,price_cents,original_price_cents,coupon_code,image_path,starts_at,ends_at,submitted_at,reviewed_at,published_at,expired_at,rejection_reason,is_featured,created_at",
        )
        .order("submitted_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }),
      supabase.from("businesses").select("id, name, slug, city, status"),
    ]);
    if (d.error) setError(dealsErrorMessage(d.error));
    setRows((d.data as Row[]) || []);
    setBizs(new Map(((b.data as any[]) || []).map((r) => [r.id, r])));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) =>
      [r.title, r.coupon_code, r.category_slug, bizs.get(r.business_id)?.name]
        .filter(Boolean)
        .some((s: string) => String(s).toLowerCase().includes(needle)),
    );
  }, [rows, q, bizs]);

  const group = (key: string) => filtered.filter((r) => r.status === key);

  const run = async (id: string, fn: () => Promise<any>, ok: string) => {
    setBusy(id);
    try {
      await fn();
      toast.success(ok);
      await load();
    } catch (e: any) {
      toast.error(e.message || "Action failed");
    } finally {
      setBusy(null);
    }
  };

  const DealRow = ({ r }: { r: Row }) => {
    const biz = bizs.get(r.business_id);
    const issues = validationIssues(r);
    const disabled = busy === r.id;
    return (
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className={statusTone[r.status] || ""}>
                  {DEAL_LIFECYCLE_LABEL[r.status] || r.status}
                </Badge>
                {r.is_featured && <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge>}
                <span className="text-xs text-muted-foreground">{r.category_slug || "no category"}</span>
              </div>
              <h3 className="font-semibold mt-1 truncate">{r.title}</h3>
              <div className="text-xs text-muted-foreground">
                {biz ? (
                  <Link to={`/admin/directory?id=${biz.id}`} className="text-primary underline">{biz.name}</Link>
                ) : (
                  <span>Unknown business</span>
                )}
                {biz?.city ? ` · ${biz.city}` : ""} · submitted {fmtDate(r.submitted_at)}
              </div>
              <div className="text-xs mt-1">
                <span className="font-medium">
                  {r.discount_label ||
                    (r.original_price_cents && r.price_cents != null
                      ? `${fmtPrice(r.original_price_cents)} → ${fmtPrice(r.price_cents)}`
                      : r.discount_pct != null ? `${r.discount_pct}% off` : "—")}
                </span>
                {" · "}Valid {r.starts_at ? new Date(r.starts_at).toLocaleDateString() : "immediately"} –{" "}
                {r.ends_at ? new Date(r.ends_at).toLocaleDateString() : "no end date"}
              </div>
              {r.rejection_reason && (
                <p className="text-xs text-rose-600 mt-1">Rejected: {r.rejection_reason}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {r.slug && r.status === "active" && (
                <Button asChild size="sm" variant="ghost">
                  <Link to={`/deals/${r.slug}`}><ExternalLink className="h-3.5 w-3.5 mr-1" />View</Link>
                </Button>
              )}
              {r.status === "pending" && (
                <>
                  <Button size="sm" disabled={disabled} onClick={() => run(r.id, () => adminDealsApprove(r.id), "Deal approved and published")}>
                    <Check className="h-3.5 w-3.5 mr-1" />Approve
                  </Button>
                  <Button size="sm" variant="outline" disabled={disabled} onClick={() => { setRejecting(r); setReason(""); }}>
                    <X className="h-3.5 w-3.5 mr-1" />Reject
                  </Button>
                </>
              )}
              {r.status === "active" && (
                <>
                  <Button size="sm" variant="outline" disabled={disabled} onClick={() => run(r.id, () => adminDealsExpire(r.id, "Expired by staff"), "Deal expired")}>
                    <Clock className="h-3.5 w-3.5 mr-1" />Expire
                  </Button>
                  <Button size="sm" variant="ghost" disabled={disabled} onClick={() => run(r.id, () => adminDealsSetFeatured(r.id, !r.is_featured), r.is_featured ? "Feature removed" : "Deal featured")}>
                    <Star className="h-3.5 w-3.5 mr-1" />{r.is_featured ? "Unfeature" : "Feature"}
                  </Button>
                </>
              )}
              {r.status !== "archived" && (
                <Button size="sm" variant="ghost" disabled={disabled} onClick={() => run(r.id, () => adminDealsArchive(r.id, "Archived by staff"), "Deal archived")}>
                  <Archive className="h-3.5 w-3.5 mr-1" />Archive
                </Button>
              )}
            </div>
          </div>

          {issues.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              {issues.map((i) => (
                <Badge key={i} variant="outline" className="text-amber-700 border-amber-500/40">{i}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Deals moderation</h1>
          <p className="text-sm text-muted-foreground">
            Review merchant submissions. Every action runs through the server-side lifecycle contracts and is audit logged.
          </p>
        </div>
        <div className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search deals or businesses" className="w-56" />
          <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Tabs defaultValue="pending">
        <TabsList className="flex-wrap h-auto">
          {QUEUES.map((qd) => (
            <TabsTrigger key={qd.key} value={qd.key}>
              {qd.label} <span className="ml-1.5 text-[11px] text-muted-foreground">{group(qd.key).length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {QUEUES.map((qd) => (
          <TabsContent key={qd.key} value={qd.key} className="mt-4 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />)}
              </div>
            ) : group(qd.key).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Nothing in {qd.label.toLowerCase()}.
              </div>
            ) : (
              group(qd.key).map((r) => <DealRow key={r.id} r={r} />)
            )}
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject deal</DialogTitle>
            <DialogDescription>
              The merchant will see this reason and can edit and resubmit the deal.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} placeholder="Explain what needs to change…" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!reason.trim()}
              onClick={async () => {
                const r = rejecting!;
                setRejecting(null);
                await run(r.id, () => adminDealsReject(r.id, reason.trim()), "Deal rejected");
              }}
            >
              Reject deal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
