import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import OwnerSaveBar from "./OwnerSaveBar";
import { saveOwnerBusiness, friendlyError, type SaveState } from "@/lib/directory/ownerSave";
import { DAYS, dayLabel, parseHours, serializeHours, type Day, type DayHours } from "@/lib/directory/ownerPortal";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";

export default function OwnerHoursEditor({
  business,
  onSaved,
}: {
  business: OwnerBusiness;
  onSaved: (row: any) => void;
}) {
  const initial = useMemo(() => parseHours(business.hours), [business.hours]);
  const [state1, setState] = useState<SaveState>("idle");
  const [hours, setHours] = useState<Record<Day, DayHours>>(initial);
  const [err, setErr] = useState<string | null>(null);

  const dirty = JSON.stringify(hours) !== JSON.stringify(initial);
  const update = (d: Day, patch: Partial<DayHours>) => setHours((h) => ({ ...h, [d]: { ...h[d], ...patch } }));

  const copyToAll = (d: Day) => {
    const src = hours[d];
    setHours((h) => Object.fromEntries(DAYS.map((k) => [k, { ...src }])) as Record<Day, DayHours>);
  };

  const handleSave = async () => {
    if (state1 === "saving") return;
    const bad = DAYS.find((d) => !hours[d].closed && hours[d].open >= hours[d].close);
    if (bad) {
      setState("error");
      setErr(`${dayLabel(bad)}: closing time must be after opening time.`);
      return;
    }
    setState("saving");
    setErr(null);
    const { data, error } = await saveOwnerBusiness(business.id, { hours: serializeHours(hours) });
    if (error || !data) {
      setState("error");
      setErr(friendlyError(error));
      toast.error(friendlyError(error));
      return;
    }
    onSaved(data);
    setState("saved");
    toast.success("Hours saved");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Weekly hours</CardTitle>
          <p className="text-xs text-muted-foreground">Shown on your public listing. Turn a day off to mark it closed.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {DAYS.map((d) => (
            <div key={d} className="flex flex-wrap items-center gap-3 border rounded-lg p-3">
              <div className="w-24 text-sm font-medium">{dayLabel(d)}</div>
              <div className="flex items-center gap-2">
                <Switch checked={!hours[d].closed} onCheckedChange={(v) => update(d, { closed: !v })} aria-label={`${dayLabel(d)} open`} />
                <span className="text-xs text-muted-foreground w-14">{hours[d].closed ? "Closed" : "Open"}</span>
              </div>
              {!hours[d].closed && (
                <div className="flex items-center gap-2">
                  <Input type="time" className="w-32" value={hours[d].open} onChange={(e) => update(d, { open: e.target.value })} />
                  <span className="text-muted-foreground text-xs">to</span>
                  <Input type="time" className="w-32" value={hours[d].close} onChange={(e) => update(d, { close: e.target.value })} />
                </div>
              )}
              <button type="button" onClick={() => copyToAll(d)} className="ml-auto text-xs text-primary hover:underline">
                Copy to all days
              </button>
            </div>
          ))}
        </CardContent>
      </Card>
      <OwnerSaveBar state={state1} dirty={dirty} errorText={err} onSave={handleSave} onReset={() => { setHours(initial); setState("idle"); }} />
    </div>
  );
}
