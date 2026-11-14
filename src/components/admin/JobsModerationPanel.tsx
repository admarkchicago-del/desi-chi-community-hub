import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getAdminJobQueue, reviewJob, type AdminQueueJob } from "@/lib/jobs/api";
import { toast } from "sonner";
import { Building2, MapPin, ShieldCheck } from "lucide-react";

const STATUSES = ["pending", "draft", "approved", "rejected", "archived"];

const JobsModerationPanel = () => {
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState<AdminQueueJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    getAdminJobQueue(status)
      .then(setRows)
      .catch((e) => toast.error(e instanceof Error ? e.message : "Could not load queue"))
      .finally(() => setLoading(false));
  };

  useEffect(load, [status]);

  const act = async (id: string, action: "approve" | "reject") => {
    if (action === "reject" && !notes[id]?.trim()) {
      toast.error("Add a reason so the employer knows what to fix");
      return;
    }
    try {
      setBusy(id);
      await reviewJob(id, action, notes[id] ?? null);
      toast.success(`Job ${action}d`);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={load}>Refresh</Button>
        <span className="text-sm text-muted-foreground">{rows.length} in queue</span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-card p-10 text-center">
          <h3 className="font-semibold">Nothing here</h3>
          <p className="text-sm text-muted-foreground mt-1">No jobs with status “{status}”.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <article key={r.id} className="rounded-xl border border-border/60 bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{r.title}</div>
                  <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-4">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3 w-3" />{r.employer_name ?? "Unknown employer"}
                      {r.employer_verified && <ShieldCheck className="h-3 w-3 text-primary" />}
                    </span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{[r.city, r.state].filter(Boolean).join(", ") || "—"}</span>
                    <span>{r.category_slug ?? "uncategorised"}</span>
                    <span>{new Date(r.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <Badge variant="secondary">{r.status}</Badge>
                {r.slug && (
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/jobs/${r.slug}`} target="_blank">Preview</Link>
                  </Button>
                )}
              </div>
              {r.description && (
                <p className="text-sm text-foreground/80 line-clamp-3 whitespace-pre-line">{r.description}</p>
              )}
              <Textarea
                rows={2}
                placeholder="Moderation note / rejection reason"
                value={notes[r.id] ?? ""}
                onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => act(r.id, "approve")}>Approve & publish</Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => act(r.id, "reject")}>Request changes</Button>
                      </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default JobsModerationPanel;
