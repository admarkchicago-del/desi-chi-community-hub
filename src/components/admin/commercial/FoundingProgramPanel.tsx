import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Award } from "lucide-react";
import { COMMERCIAL_POLICY, dateOnly } from "@/lib/directory/commercial";

interface Program {
  enabled: boolean; target_slots: number; min_slots: number;
  require_claimed: boolean; require_published: boolean;
  min_completeness: number; closes_at: string | null; public_badge: boolean;
}
interface Member {
  business_id: string; enrolled_at: string; offer_code: string | null;
  status: string; intro_ends_at: string | null; reason: string | null;
}

/**
 * Founding Business programme. Slots are finite on purpose — the point is that
 * early businesses take a real risk with us, so the recognition and the price
 * are both honoured for the agreed term.
 */
export default function FoundingProgramPanel() {
  const [program, setProgram] = useState<Program | null>(null);
  const [members, setMembers] = useState<(Member & { name?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [slots, setSlots] = useState("150");
  const [minComp, setMinComp] = useState("60");

  const load = useCallback(async () => {
    setLoading(true);
    const [p, m, notes] = await Promise.all([
      (supabase as any).from("founding_program").select("*").maybeSingle(),
      (supabase as any)
        .from("founding_members")
        .select("business_id, enrolled_at, offer_code, status, intro_ends_at, businesses(name)")
        .order("enrolled_at", { ascending: false })
        .limit(200),
      // reason / internal_note are staff-only and not readable through the table API
      (supabase as any).rpc("admin_founding_members_internal"),
    ]);
    if (p.data) {
      setProgram(p.data as Program);
      setSlots(String((p.data as Program).target_slots));
      setMinComp(String((p.data as Program).min_completeness));
    }
    const reasons = new Map<string, string | null>(
      ((notes?.data as { business_id: string; reason: string | null }[]) ?? []).map((n) => [n.business_id, n.reason]),
    );
    setMembers(((m.data as any[]) ?? []).map((r) => ({ ...r, reason: reasons.get(r.business_id) ?? null, name: r.businesses?.name })));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_set_founding_program", patch);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Founding programme updated");
    await load();
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  const enrolled = members.filter((m) => m.status !== "removed").length;
  const target = program?.target_slots ?? 150;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="h-4 w-4" />Founding Business programme
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">{COMMERCIAL_POLICY.founding}</p>

          <div>
            <div className="flex justify-between text-sm">
              <span>{enrolled} enrolled</span><span>{target} slots</span>
            </div>
            <Progress value={target ? Math.min(100, (enrolled / target) * 100) : 0} className="h-2 mt-1.5" />
            <p className="text-[11px] text-muted-foreground mt-1">
              {enrolled >= target
                ? "The programme is full. Further businesses go on standard pricing."
                : `${target - enrolled} founding places remain.`}
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <div className="text-sm font-medium">Programme open</div>
              <p className="text-[11px] text-muted-foreground">
                While off, staff cannot enrol new founding businesses. Existing members keep their terms.
              </p>
            </div>
            <Switch checked={!!program?.enabled} disabled={busy}
              onCheckedChange={(v) => save({ _enabled: v })} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Target slots</Label>
              <Input type="number" min={1} max={1000} value={slots} onChange={(e) => setSlots(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Minimum profile completeness</Label>
              <Input type="number" min={0} max={100} value={minComp} onChange={(e) => setMinComp(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button size="sm" disabled={busy}
                onClick={() => save({ _target_slots: Number(slots) || 150, _min_completeness: Number(minComp) || 0 })}>
                Save programme
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Completeness and claim requirements exist so founding members are listings a customer would actually be
            happy to land on.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Founding members</CardTitle></CardHeader>
        <CardContent className="p-0">
          {members.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No founding businesses yet. Enrol them from the sales queue.
            </div>
          ) : (
            <ul className="divide-y">
              {members.map((m) => (
                <li key={m.business_id} className="p-3 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{m.name ?? m.business_id}</div>
                    <div className="text-xs text-muted-foreground">
                      Joined {dateOnly(m.enrolled_at)}
                      {m.offer_code && ` · ${m.offer_code}`}
                      {m.intro_ends_at && ` · founding price until ${dateOnly(m.intro_ends_at)}`}
                      {m.reason && ` · ${m.reason}`}
                    </div>
                  </div>
                  <Badge variant="outline" className="capitalize shrink-0">{m.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
