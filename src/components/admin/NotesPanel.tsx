import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Pin, Trash2, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

type Note = {
  id: string;
  body: string;
  pinned: boolean;
  author_id: string | null;
  created_at: string;
};

export default function NotesPanel({ recordTable, recordId }: { recordTable: string; recordId: string }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase.from("admin_notes" as any) as any)
      .select("id, body, pinned, author_id, created_at")
      .eq("record_table", recordTable)
      .eq("record_id", recordId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false });
    if (error && error.code !== "PGRST116") toast.error(error.message);
    setNotes((data as Note[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [recordTable, recordId]);

  const add = async () => {
    if (!body.trim() || !user) return;
    setSaving(true);
    const { error } = await (supabase.from("admin_notes" as any) as any).insert({
      record_table: recordTable, record_id: recordId, body: body.trim(), author_id: user.id,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    setBody(""); load();
  };

  const togglePin = async (n: Note) => {
    const { error } = await (supabase.from("admin_notes" as any) as any).update({ pinned: !n.pinned }).eq("id", n.id);
    if (error) return toast.error(error.message);
    load();
  };
  const remove = async (n: Note) => {
    if (!confirm("Delete this note?")) return;
    const { error } = await (supabase.from("admin_notes" as any) as any).delete().eq("id", n.id);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Internal notes</div>
      <div className="space-y-2">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add an internal note (only staff can see)…" rows={2} className="text-sm" />
        <div className="flex justify-end">
          <Button size="sm" onClick={add} disabled={!body.trim() || saving}>
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : null} Add note
          </Button>
        </div>
      </div>
      {loading ? (
        <div className="text-xs text-muted-foreground">Loading notes…</div>
      ) : notes.length === 0 ? (
        <div className="text-xs text-muted-foreground italic">No notes yet.</div>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className={`rounded-md border p-2.5 text-sm ${n.pinned ? "border-amber-300 bg-amber-50/50 dark:bg-amber-950/20" : "border-border bg-muted/20"}`}>
              <div className="whitespace-pre-wrap">{n.body}</div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{new Date(n.created_at).toLocaleString()}</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => togglePin(n)} className="hover:text-foreground" title={n.pinned ? "Unpin" : "Pin"}>
                    <Pin className={`h-3 w-3 ${n.pinned ? "fill-amber-400 text-amber-500" : ""}`} />
                  </button>
                  <button onClick={() => remove(n)} className="hover:text-rose-600" title="Delete">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
