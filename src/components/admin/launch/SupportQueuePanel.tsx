import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_KINDS, type SupportTicket } from "@/lib/directory/launch";

const PRIORITY_STYLES: Record<string, string> = {
  urgent: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  high: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  normal: "bg-muted text-muted-foreground border-border",
  low: "bg-muted text-muted-foreground border-border",
};

/**
 * Commercial support queue. Billing, Featured, claim and analytics problems are
 * tracked where the commercial context already lives, so staff answer "what is
 * this business paying for and what is broken" without leaving the console.
 */
export default function SupportQueuePanel() {
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [filter, setFilter] = useState<"open" | "all" | "resolved">("open");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ kind: "billing_question", subject: "", detail: "", priority: "normal" });

  const load = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc("admin_support_queue", { _status: filter });
    if (error) toast.error(error.message);
    setTickets((data as SupportTicket[]) ?? []);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!draft.subject.trim()) return toast.error("Add a subject so the queue stays readable");
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_create_support_ticket", {
      _business_id: null, _kind: draft.kind, _subject: draft.subject,
      _detail: draft.detail || null, _priority: draft.priority, _requester: null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Logged");
    setDraft({ kind: "billing_question", subject: "", detail: "", priority: "normal" });
    load();
  };

  const update = async (id: string, status: string) => {
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_update_support_ticket", { _id: id, _status: status });
    setBusy(false);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="font-semibold">Log a commercial support request</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Select value={draft.kind} onValueChange={(v) => setDraft((d) => ({ ...d, kind: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {SUPPORT_KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={draft.priority} onValueChange={(v) => setDraft((d) => ({ ...d, priority: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Subject" value={draft.subject}
              onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} />
          </div>
          <Textarea rows={2} placeholder="What the business reported, in their words"
            value={draft.detail} onChange={(e) => setDraft((d) => ({ ...d, detail: e.target.value }))} />
          <Button size="sm" onClick={create} disabled={busy}>Log request</Button>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        {(["open", "resolved", "all"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "secondary" : "outline"} onClick={() => setFilter(f)}>
            {f === "open" ? "Open" : f === "resolved" ? "Resolved" : "All"}
          </Button>
        ))}
      </div>

      {!tickets ? <Skeleton className="h-40 rounded-xl" /> : tickets.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">
          Nothing in this queue. Billing, Featured, claim and analytics requests logged here stay attached to the business.
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="font-medium">{t.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      {SUPPORT_KINDS.find((k) => k.value === t.kind)?.label ?? t.kind}
                      {t.business_name ? ` · ${t.business_name}` : ""} · {new Date(t.created_at).toLocaleString()}
                    </div>
                    {t.detail && <p className="text-sm mt-1">{t.detail}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={PRIORITY_STYLES[t.priority]}>{t.priority}</Badge>
                    <Badge variant="outline">{t.status.replace("_", " ")}</Badge>
                  </div>
                </div>
                {t.status !== "resolved" && t.status !== "closed" && (
                  <div className="flex gap-1 mt-3">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => update(t.id, "in_progress")}>Working</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => update(t.id, "waiting")}>Waiting on business</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => update(t.id, "resolved")}>Resolved</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
