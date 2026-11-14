import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  CHECKLIST_STATUS_LABELS, CHECKLIST_STATUS_STYLES, LAUNCH_SWITCHES,
  type ChecklistStatus, type LaunchOverview,
} from "@/lib/directory/launch";

/**
 * Launch readiness: the recorded approvals, and the switches those approvals
 * unlock. The page never decides that the product is ready — a human does, and
 * the database refuses live billing until they have.
 */
export default function LaunchReadinessPanel({ onChanged }: { onChanged?: () => void }) {
  const [data, setData] = useState<LaunchOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("admin_launch_overview");
    if (error) toast.error(error.message);
    setData((data as LaunchOverview) ?? null);
    setPauseReason((data as LaunchOverview)?.settings?.pause_reason ?? "");
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const setItem = async (key: string, status: ChecklistStatus) => {
    setBusy(key);
    const { error } = await (supabase as any).rpc("admin_set_launch_checklist_item", { _key: key, _status: status });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${CHECKLIST_STATUS_LABELS[status].toLowerCase()}`);
    await load(); onChanged?.();
  };

  const setSwitch = async (key: string, value: boolean) => {
    setBusy(key);
    const { error } = await (supabase as any).rpc("admin_set_launch_switch", {
      _key: key, _value: value, _reason: key === "commercial_pause" && value ? (pauseReason || null) : null,
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    await load(); onChanged?.();
  };

  if (loading || !data) {
    return <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;
  }

  const s = data.settings;
  const groups = Array.from(new Set(data.checklist.map((c) => c.category)));

  return (
    <div className="space-y-6">
      {/* Gate summary */}
      <Card className={s.live_billing_enabled ? "border-emerald-500/40" : "border-amber-500/40"}>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start gap-3 flex-wrap justify-between">
            <div className="flex items-start gap-3">
              {s.live_billing_enabled
                ? <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5" />
                : <Lock className="h-5 w-5 text-amber-600 mt-0.5" />}
              <div>
                <div className="font-semibold">
                  {s.live_billing_enabled ? "Live billing is ON — real money is being taken" : "Live billing is OFF — no real money can be taken"}
                </div>
                <p className="text-sm text-muted-foreground">
                  {data.required_approved} of {data.required_total} required approvals recorded
                  {data.blocked > 0 ? ` · ${data.blocked} blocked` : ""} ·{" "}
                  {data.live_price_book_ready ? "live price book complete" : "live price book incomplete"}
                </p>
              </div>
            </div>
            <Badge variant="outline" className={data.may_activate && data.live_price_book_ready
              ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
              : "bg-amber-500/15 text-amber-700 border-amber-500/30"}>
              {data.may_activate && data.live_price_book_ready ? "Eligible to activate" : "Not eligible yet"}
            </Badge>
          </div>
          {data.blockers.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <div className="font-medium flex items-center gap-1.5 mb-1">
                <AlertTriangle className="h-4 w-4" /> Outstanding before launch
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
                {data.blockers.map((b) => <li key={b}>{b}</li>)}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Switches */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="font-semibold">Commercial controls</div>
          {LAUNCH_SWITCHES.map((sw) => {
            const value = (s as any)[sw.key] as boolean;
            return (
              <div key={sw.key} className="flex items-start justify-between gap-4 border-t pt-3 first:border-0 first:pt-0">
                <div className="min-w-0">
                  <div className="text-sm font-medium flex items-center gap-1.5">
                    {sw.danger && <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />}{sw.label}
                  </div>
                  <p className="text-xs text-muted-foreground">{sw.description}</p>
                  {sw.key === "commercial_pause" && value && s.pause_reason && (
                    <p className="text-xs text-rose-700 mt-1">Shown to owners: “{s.pause_reason}”</p>
                  )}
                </div>
                <Switch
                  checked={value}
                  disabled={busy === sw.key}
                  onCheckedChange={(v) => setSwitch(sw.key, v)}
                />
              </div>
            );
          })}
          {!s.commercial_pause && (
            <div className="border-t pt-3">
              <label className="text-xs text-muted-foreground">Message owners see if you pause purchases</label>
              <Textarea
                className="mt-1"
                rows={2}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="New purchases are paused while we resolve a billing issue."
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Checklist */}
      {groups.map((group) => (
        <Card key={group}>
          <CardContent className="p-4 space-y-3">
            <div className="font-semibold">{group}</div>
            {data.checklist.filter((c) => c.category === group).map((item) => (
              <div key={item.key} className="border-t pt-3 first:border-0 first:pt-0">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      {item.title}
                      {!item.required && <span className="ml-2 text-xs text-muted-foreground">(optional)</span>}
                    </div>
                    {item.detail && <p className="text-xs text-muted-foreground">{item.detail}</p>}
                    {item.status === "approved" && item.approved_at && (
                      <p className="text-xs text-emerald-700 mt-0.5">
                        Approved by {item.approved_by_name ?? "staff"} on {new Date(item.approved_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={CHECKLIST_STATUS_STYLES[item.status]}>
                      {CHECKLIST_STATUS_LABELS[item.status]}
                    </Badge>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" disabled={busy === item.key}
                        onClick={() => setItem(item.key, "approved")}>Approve</Button>
                      <Button size="sm" variant="ghost" disabled={busy === item.key}
                        onClick={() => setItem(item.key, "blocked")}>Block</Button>
                      <Button size="sm" variant="ghost" disabled={busy === item.key}
                        onClick={() => setItem(item.key, "pending")}>Reset</Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
