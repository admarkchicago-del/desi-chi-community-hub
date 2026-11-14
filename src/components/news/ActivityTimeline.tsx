import { useEffect, useState } from "react";
import { newsWorkspace, type ActivityRow, ACTIVITY_LABELS, relativeTime } from "@/lib/news/workspace";
import { Loader2, History } from "lucide-react";

/** Read-only workflow history for one article (from the central audit trail). */
export default function ActivityTimeline({ articleId, compact = false }: { articleId: string; compact?: boolean }) {
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await newsWorkspace.activity(articleId);
        if (alive) setRows(data);
      } catch (e: any) {
        if (alive) { setError(e.message); setRows([]); }
      }
    })();
    return () => { alive = false; };
  }, [articleId]);

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex items-center gap-2 text-sm font-medium">
          <History className="h-4 w-4" /> Workflow history
        </div>
      )}
      {rows === null ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
        </div>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No workflow activity recorded yet.</p>
      ) : (
        <ol className="relative border-l pl-4 space-y-3 max-h-72 overflow-y-auto">
          {rows.map((r) => {
            const note = (r.diff as any)?.note ?? (r.diff as any)?.reason ?? null;
            return (
              <li key={r.id} className="text-sm">
                <span className="absolute -left-[5px] mt-1.5 h-2 w-2 rounded-full bg-primary" />
                <div className="font-medium">{ACTIVITY_LABELS[r.action] || r.action}</div>
                <div className="text-xs text-muted-foreground">
                  {r.actor_name || "System"} · <span title={new Date(r.created_at).toLocaleString()}>{relativeTime(r.created_at)}</span>
                </div>
                {note && <p className="text-xs mt-1 italic text-muted-foreground">“{String(note)}”</p>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
