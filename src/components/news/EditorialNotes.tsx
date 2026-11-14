import { useEffect, useState } from "react";
import { newsWorkspace, type EditorialNote, relativeTime } from "@/lib/news/workspace";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";

/**
 * Editorial notes thread shared by the newsroom (admin) and the contributor
 * workspace. Internal notes are only visible to — and creatable by — staff.
 */
export default function EditorialNotes({
  articleId,
  canBeInternal = false,
  compact = false,
}: {
  articleId: string;
  canBeInternal?: boolean;
  compact?: boolean;
}) {
  const [notes, setNotes] = useState<EditorialNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setError(null);
      setNotes(await newsWorkspace.notes(articleId));
    } catch (e: any) {
      setError(e.message);
      setNotes([]);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [articleId]);

  const send = async () => {
    if (!body.trim()) return;
    setBusy(true);
    try {
      await newsWorkspace.addNote(articleId, body.trim(), internal);
      setBody("");
      setInternal(false);
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex items-center gap-2 text-sm font-medium">
          <MessageSquare className="h-4 w-4" /> Editorial notes
        </div>
      )}

      {notes === null ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading notes…
        </div>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No notes yet. Use this thread to explain changes, request edits or record decisions.
        </p>
      ) : (
        <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {notes.map((n) => (
            <li key={n.id} className="rounded-md border p-3 bg-card">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {n.author_name || "Staff"}
                  {n.author_is_staff && <Badge variant="secondary" className="ml-2 text-[10px]">Editorial</Badge>}
                  {n.is_internal && <Badge variant="outline" className="ml-2 text-[10px]">Internal</Badge>}
                </span>
                <span title={new Date(n.created_at).toLocaleString()}>{relativeTime(n.created_at)}</span>
              </div>
              <p className="mt-1.5 text-sm whitespace-pre-wrap">{n.body}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <Textarea
          rows={compact ? 2 : 3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a note for the other side of this story…"
        />
        <div className="flex items-center justify-between gap-3">
          {canBeInternal ? (
            <div className="flex items-center gap-2">
              <Switch id={`internal-${articleId}`} checked={internal} onCheckedChange={setInternal} />
              <Label htmlFor={`internal-${articleId}`} className="text-xs cursor-pointer">
                Internal only (hidden from the contributor)
              </Label>
            </div>
          ) : <span className="text-xs text-muted-foreground">Visible to the newsroom.</span>}
          <Button size="sm" onClick={send} disabled={busy || !body.trim()}>
            <Send className="h-4 w-4 mr-1" /> Add note
          </Button>
        </div>
      </div>
    </div>
  );
}
