import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDownRight, ArrowUpRight, LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import { dateOnly, type RetentionRow } from "@/lib/directory/commercial";

/**
 * Renewal and rescue queue. A renewal conversation is only honest if we can
 * show what the business actually received, so every row carries the last 30
 * days of measured performance against the 30 days before it.
 */
export default function RetentionQueue() {
  const [rows, setRows] = useState<RetentionRow[]>([]);
  const [recovery, setRecovery] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const [r, p] = await Promise.all([
      (supabase as any).rpc("admin_retention_queue", { _days_ahead: 45 }),
      (supabase as any).rpc("admin_performance_recovery", { _days: 30 }),
    ]);
    if (r.error || p.error) setError((r.error || p.error).message);
    setRows((r.data as RetentionRow[]) ?? []);
    setRecovery((p.data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const grantRecovery = async (businessId: string) => {
    setBusy(businessId);
    const { error } = await (supabase as any).rpc("admin_grant_service_recovery", {
      _business_id: businessId, _days: 7,
      _reason: "Underperformance credit issued from the retention queue",
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Service recovery credit applied");
    await load();
  };

  if (loading) return <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-800">
          Could not load the retention queue: {error}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Renewals in the next 45 days</CardTitle></CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No renewals are due in this window.</div>
          ) : (
            <ul className="divide-y">
              {rows.map((r) => {
                const now = Number(r.profile_views_30d ?? 0);
                const prev = Number(r.profile_views_prev_30d ?? 0);
                const up = now >= prev;
                return (
                  <li key={r.subscription_id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{r.business_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {[r.category, r.city].filter(Boolean).join(" · ")} · {r.plan_code} {r.billing_interval}
                        {" · renews "}{dateOnly(r.renews_at)}
                        {r.cancel_at_period_end && " · cancelling at period end"}
                      </div>
                      <div className="text-xs mt-1 inline-flex items-center gap-1 text-muted-foreground">
                        {up ? <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />}
                        {now} profile views in 30 days (was {prev})
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {r.cancel_at_period_end && <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30">At risk</Badge>}
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/admin/directory?business=${r.business_id}`}>Open</Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <LifeBuoy className="h-4 w-4" />Paying but underperforming
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {recovery.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Every paying listing is getting measurable value. Nothing to make right.
            </div>
          ) : (
            <ul className="divide-y">
              {recovery.map((r: any) => (
                <li key={r.business_id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{r.business_name ?? r.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.reason ?? "Low measured return for a paid listing"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" disabled={busy === r.business_id}
                      onClick={() => grantRecovery(r.business_id)}>
                      Add 7 days
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/admin/directory?business=${r.business_id}`}>Open</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
