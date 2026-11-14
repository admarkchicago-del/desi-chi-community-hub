import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import type { LaunchReport, LaunchSnapshot } from "@/lib/directory/launch";

const METRICS: { key: keyof LaunchSnapshot; label: string }[] = [
  { key: "searches", label: "Directory searches" },
  { key: "profile_views", label: "Profile views" },
  { key: "customer_actions", label: "Customer actions" },
  { key: "leads", label: "Leads" },
  { key: "published_businesses", label: "Published listings" },
  { key: "claimed_businesses", label: "Claimed listings" },
  { key: "premium_active", label: "Premium active" },
  { key: "featured_campaigns", label: "Featured campaigns" },
];

/**
 * Launch targets and the pre-launch baseline. The baseline is captured from
 * real measured activity at a point in time, so post-launch results are
 * compared against what was actually happening — not a flattering estimate.
 */
export default function LaunchTargetsPanel() {
  const [report, setReport] = useState<LaunchReport | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc("admin_launch_report", { _days: 30 });
    if (error) toast.error(error.message);
    setReport((data as LaunchReport) ?? null);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (key: string) => {
    const raw = drafts[key];
    if (raw == null || raw === "") return;
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_set_launch_target", { _key: key, _target: Number(raw) });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Target updated");
    setDrafts((d) => ({ ...d, [key]: "" }));
    load();
  };

  const capture = async () => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_record_launch_baseline", {
      _label: "Commercial Launch Baseline", _days: 30,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Baseline captured from live measured activity");
    load();
  };

  if (!report) return <Skeleton className="h-64 rounded-xl" />;

  const base = report.baseline?.metrics;

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="font-semibold">Pre-launch baseline</div>
              <p className="text-sm text-muted-foreground">
                {report.baseline
                  ? `Captured ${new Date(report.baseline.captured_at).toLocaleString()} over ${report.baseline.window_days} days.`
                  : "No baseline recorded yet. Capture one before commerce goes live so results can be measured honestly."}
              </p>
            </div>
            <Button size="sm" onClick={capture} disabled={busy}>
              {report.baseline ? "Capture new baseline" : "Capture baseline"}
            </Button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {METRICS.map((m) => {
              const now = report.current[m.key] as number;
              const before = base ? (base[m.key] as number) : null;
              const delta = before == null ? null : now - before;
              return (
                <div key={m.key} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{m.label}</div>
                  <div className="text-xl font-bold">{now}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {before == null ? "no baseline" : `baseline ${before} · ${delta! >= 0 ? "+" : ""}${delta}`}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="font-semibold mb-1">Launch targets</div>
          <p className="text-sm text-muted-foreground mb-3">
            Targets are configurable and start at zero — the platform does not invent goals on the business's behalf.
          </p>
          <div className="space-y-2">
            {report.targets.map((t) => (
              <div key={t.key} className="flex items-center gap-3 border-t pt-2 first:border-0 first:pt-0">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{t.label}</div>
                  <div className="text-xs text-muted-foreground">{t.category} · per {t.period_days} days · current target {t.target_value}{t.unit === "percent" ? "%" : ""}</div>
                </div>
                <Input
                  className="w-28"
                  type="number"
                  min={0}
                  placeholder={String(t.target_value)}
                  value={drafts[t.key] ?? ""}
                  onChange={(e) => setDrafts((d) => ({ ...d, [t.key]: e.target.value }))}
                />
                <Button size="sm" variant="outline" disabled={busy || !drafts[t.key]} onClick={() => save(t.key)}>Save</Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
