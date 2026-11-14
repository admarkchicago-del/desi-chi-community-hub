import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, FlaskConical, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface Target {
  business_id: string;
  business_name: string;
  subscription_id: string;
  plan_code: string;
  billing_interval: string;
  billing_status: string;
  current_period_end: string | null;
  grace_until: string | null;
  effective_plan: string;
  listing_status: string;
}

const FAILING = new Set(["past_due", "grace", "unpaid"]);

const fmt = (v: string | null) =>
  v ? new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

/**
 * Test-mode payment-failure simulator (staff only).
 *
 * Flips a test-environment subscription into a failed-payment state so the
 * grace window and the eventual downgrade can be observed end to end. It never
 * changes a listing's moderation status, so the business stays visible in the
 * public directory throughout — only paid entitlements lapse.
 */
export default function BillingFailureSimulator() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("admin_billing_simulation_targets");
    if (error) {
      setDenied(true);
      setTargets([]);
    } else {
      const rows = (data as Target[]) ?? [];
      setTargets(rows);
      setSelected((prev) => (prev && rows.some((r) => r.business_id === prev) ? prev : rows[0]?.business_id ?? ""));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const current = targets.find((t) => t.business_id === selected) ?? null;
  const failing = current ? FAILING.has(current.billing_status) : false;

  const run = async (mode: "fail" | "exhaust_grace" | "recover") => {
    if (!current) return;
    setBusy(mode);
    const { data, error } = await (supabase as any).rpc("admin_billing_simulate_payment_failure", {
      _business_id: current.business_id,
      _mode: mode,
    });
    setBusy(null);
    if (error) {
      toast({ title: "Simulation failed", description: error.message, variant: "destructive" });
      return;
    }
    const r = data as any;
    toast({
      title:
        mode === "fail" ? "Payment failure simulated"
        : mode === "exhaust_grace" ? "Grace window exhausted"
        : "Payment recovered",
      description: `Billing ${r.billing_status} · plan ${r.effective_plan_before} → ${r.effective_plan_after} · listing stays ${r.listing_status}.`,
    });
    load();
  };

  if (denied) return null;

  return (
    <Card className="border-dashed">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FlaskConical className="h-4 w-4" /> Payment failure simulation
          <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30">Test mode only</Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Drives a test-mode subscription through failed payment, grace, and downgrade so the recovery path can be
          verified. Public directory visibility is never affected — only paid entitlements lapse.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : targets.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            No test-mode subscriptions exist yet. Complete a test checkout first, then return here.
          </div>
        ) : (
          <>
            <div className="grid gap-2 sm:max-w-md">
              <label className="text-xs font-medium text-muted-foreground">Test subscription</label>
              <Select value={selected} onValueChange={setSelected}>
                <SelectTrigger><SelectValue placeholder="Select a business" /></SelectTrigger>
                <SelectContent>
                  {targets.map((t) => (
                    <SelectItem key={t.subscription_id} value={t.business_id}>
                      {t.business_name} — {t.plan_code} / {t.billing_interval}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {current && (
              <div className="rounded-lg border p-3 grid gap-2 sm:grid-cols-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Billing status</span>
                  <Badge variant="outline" className={failing ? "bg-rose-500/15 text-rose-700 border-rose-500/30" : "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"}>
                    {current.billing_status}
                  </Badge>
                </div>
                <div><span className="text-muted-foreground">Effective plan</span> <span className="font-medium">{current.effective_plan}</span></div>
                <div><span className="text-muted-foreground">Grace until</span> <span className="font-medium">{fmt(current.grace_until)}</span></div>
                <div><span className="text-muted-foreground">Period end</span> <span className="font-medium">{fmt(current.current_period_end)}</span></div>
                <div className="sm:col-span-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Listing status stays <span className="font-medium text-foreground">{current.listing_status}</span> — the business remains publicly visible.
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-lg border p-3 flex-wrap">
              <div className="text-sm">
                <div className="font-medium">Simulate failed payment</div>
                <div className="text-xs text-muted-foreground">Moves the subscription to past due and opens the grace window.</div>
              </div>
              <Switch
                checked={failing}
                disabled={!current || busy !== null}
                onCheckedChange={(v) => run(v ? "fail" : "recover")}
                aria-label="Simulate failed payment"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" disabled={!current || !failing || busy !== null} onClick={() => run("exhaust_grace")}>
                {busy === "exhaust_grace" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <AlertTriangle className="h-4 w-4 mr-1.5" />}
                Expire grace &amp; downgrade
              </Button>
              <Button size="sm" variant="ghost" disabled={!current || busy !== null} onClick={() => run("recover")}>
                {busy === "recover" ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
                Restore paid state
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
