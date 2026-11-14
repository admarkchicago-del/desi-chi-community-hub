import { useEffect, useState } from "react";
import { newsWorkspace, type ActivityRow, type EditorialNote, ACTIVITY_LABELS, relativeTime } from "@/lib/news/workspace";
import { Info, MessageSquare } from "lucide-react";

/**
 * Compact "why is this story in this state" strip for the article editor:
 * the last workflow action (with any reason recorded on it) plus the most
 * recent editorial note, so an editor never has to open another tab to
 * understand the current state.
 */
export default function EditorialContext({
  articleId,
  onOpenNotes,
  onOpenHistory,
}: {
  articleId: string;
  onOpenNotes?: () => void;
  onOpenHistory?: () => void;
}) {
  const [last, setLast] = useState<ActivityRow | null>(null);
  const [note, setNote] = useState<EditorialNote | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setReady(false);
      try {
        const [acts, notes] = await Promise.all([
          newsWorkspace.activity(articleId, 5).catch(() => [] as ActivityRow[]),
          newsWorkspace.notes(articleId).catch(() => [] as EditorialNote[]),
        ]);
        if (!alive) return;
        setLast(acts[0] || null);
        setNote(notes[0] || null);
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => { alive = false; };
  }, [articleId]);

  if (!ready || (!last && !note)) return null;

  const reason = last ? ((last.diff as any)?.note ?? (last.diff as any)?.reason ?? null) : null;

  return (
    <div className="rounded-md border bg-muted/40 p-3 space-y-2 text-sm">
      {last && (
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0">
            <span className="font-medium">{ACTIVITY_LABELS[last.action] || last.action}</span>{" "}
            <span className="text-muted-foreground">
              by {last.actor_name || "System"} ·{" "}
              <span title={new Date(last.created_at).toLocaleString()}>{relativeTime(last.created_at)}</span>
            </span>
            {reason && <span className="block text-xs italic text-muted-foreground mt-0.5">“{String(reason)}”</span>}
            {onOpenHistory && (
              <button type="button" onClick={onOpenHistory} className="ml-1 text-xs underline text-muted-foreground hover:text-foreground">
                View full history
              </button>
            )}
          </p>
        </div>
      )}

      {note && (
        <div className="flex items-start gap-2">
          <MessageSquare className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0">
            <span className="text-muted-foreground">Latest note from {note.author_name || "the newsroom"} · </span>
            <span title={new Date(note.created_at).toLocaleString()} className="text-muted-foreground">
              {relativeTime(note.created_at)}
            </span>
            <span className="block whitespace-pre-wrap">{note.body}</span>
            {onOpenNotes && (
              <button type="button" onClick={onOpenNotes} className="text-xs underline text-muted-foreground hover:text-foreground">
                Open notes thread
              </button>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
