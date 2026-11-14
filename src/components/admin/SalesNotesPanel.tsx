import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { StickyNote, Loader2 } from "lucide-react";
import { logAudit } from "@/lib/admin/audit";

/**
 * Internal sales notes for a business. The column is not readable through the
 * table API — staff read it through a role-gated RPC instead.
 */
export default function SalesNotesPanel({ businessId }: { businessId: string }) {
  const [notes, setNotes] = useState<string>("");
  const [draft, setDraft] = useState<string>("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("admin_business_internal_notes", { _ids: [businessId] });
    if (error) {
      setNotes("");
    } else {
      setNotes(((data as any[]) ?? [])[0]?.sales_notes ?? "");
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [businessId]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("businesses").update({ sales_notes: draft } as any).eq("id", businessId);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "sales_notes_updated", module: "directory", record_table: "businesses", record_id: businessId });
    toast.success("Sales notes saved");
    setNotes(draft);
    setEditing(false);
  };

  if (loading) return <div className="text-xs text-muted-foreground">Loading notes…</div>;

  if (editing) {
    return (
      <div className="space-y-2">
        <Textarea rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Last contacted, key contact, deal terms, follow-ups..." />
        <div className="flex gap-2">
          <Button size="sm" className="h-7 text-xs" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}Save
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditing(false)}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {notes
        ? <p className="text-xs whitespace-pre-wrap rounded-md bg-muted/50 p-2">{notes}</p>
        : <span className="text-muted-foreground text-xs">No internal notes</span>}
      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setDraft(notes); setEditing(true); }}>
        <StickyNote className="h-3 w-3 mr-1" />Edit notes
      </Button>
    </div>
  );
}
