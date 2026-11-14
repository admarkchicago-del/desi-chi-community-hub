import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

export type FieldType = "text" | "textarea" | "url" | "datetime" | "select";
export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  fullWidth?: boolean;
  default?: string;
};

export type EntityConfig = {
  table: "deals" | "events" | "videos" | "news_articles";
  label: string; // singular
  listFields: { key: string; label: string }[]; // shown in list
  fields: FieldDef[];
  orderBy: string;
  titleKey: string;
};

type BizLite = { id: string; name: string };
type Row = Record<string, any> & { id: string };

const toDtLocal = (v?: string | null) => {
  if (!v) return "";
  const d = new Date(v);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
};
const fromDtLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export default function EntityManager({ config, businesses }: { config: EntityConfig; businesses: BizLite[] }) {
  const [businessId, setBusinessId] = useState<string>(businesses[0]?.id || "");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!businessId) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from(config.table)
        .select("*")
        .eq("business_id", businessId)
        .order(config.orderBy, { ascending: false });
      if (error) toast.error(`Could not load ${config.label}s`);
      setRows((data as Row[]) || []);
      setLoading(false);
    })();
  }, [businessId, config.table, config.label, config.orderBy]);

  const openCreate = () => {
    const init: Record<string, any> = {};
    config.fields.forEach((f) => { init[f.key] = f.default ?? ""; });
    setForm(init);
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (row: Row) => {
    const init: Record<string, any> = {};
    config.fields.forEach((f) => {
      const v = row[f.key];
      init[f.key] = f.type === "datetime" ? toDtLocal(v) : (v ?? "");
    });
    setForm(init);
    setEditing(row);
    setOpen(true);
  };

  const submit = async () => {
    if (!businessId) return toast.error("Select a business first");
    const payload: Record<string, any> = { business_id: businessId };
    for (const f of config.fields) {
      const v = form[f.key];
      if (f.required && !v) return toast.error(`${f.label} is required`);
      payload[f.key] = f.type === "datetime" ? fromDtLocal(v) : (v === "" ? null : v);
    }
    setSaving(true);
    const { error } = editing
      ? await supabase.from(config.table).update(payload as any).eq("id", editing.id)
      : await supabase.from(config.table).insert(payload as any);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(`${config.label} ${editing ? "updated" : "created"}`);
    setOpen(false);
    const { data } = await supabase.from(config.table).select("*").eq("business_id", businessId).order(config.orderBy, { ascending: false });
    setRows((data as Row[]) || []);
  };

  const remove = async (row: Row) => {
    if (!confirm(`Delete this ${config.label}?`)) return;
    const { error } = await supabase.from(config.table).delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    setRows((r) => r.filter((x) => x.id !== row.id));
    toast.success(`${config.label} deleted`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Business</Label>
          <Select value={businessId} onValueChange={setBusinessId}>
            <SelectTrigger className="w-72 h-9"><SelectValue placeholder="Select a business" /></SelectTrigger>
            <SelectContent>
              {businesses.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate} disabled={!businessId} variant="hero" size="sm" className="ml-auto">
              <Plus className="h-4 w-4" /> New {config.label}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? `Edit ${config.label}` : `New ${config.label}`}</DialogTitle>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-4">
              {config.fields.map((f) => (
                <div key={f.key} className={f.fullWidth ? "sm:col-span-2" : ""}>
                  <Label htmlFor={f.key} className="text-xs">{f.label}{f.required && " *"}</Label>
                  {f.type === "textarea" ? (
                    <Textarea id={f.key} value={form[f.key] || ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.placeholder} rows={4} className="mt-1" />
                  ) : f.type === "select" ? (
                    <Select value={form[f.key] || ""} onValueChange={(v) => setForm({ ...form, [f.key]: v })}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select..." /></SelectTrigger>
                      <SelectContent>
                        {f.options?.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id={f.key}
                      type={f.type === "datetime" ? "datetime-local" : f.type === "url" ? "url" : "text"}
                      value={form[f.key] || ""}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      className="mt-1"
                    />
                  )}
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={saving} variant="hero">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} {editing ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card border border-border/60 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No {config.label}s yet. Create the first one.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {config.listFields.map((c) => <th key={c.key} className="text-left px-4 py-2.5 font-semibold">{c.label}</th>)}
                <th className="px-4 py-2.5 w-32"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border/60 hover:bg-muted/30">
                  {config.listFields.map((c) => (
                    <td key={c.key} className="px-4 py-3 align-top">
                      {c.key === "starts_at" || c.key === "ends_at" || c.key === "published_at" || c.key === "created_at"
                        ? (r[c.key] ? new Date(r[c.key]).toLocaleString() : "—")
                        : c.key === "url"
                          ? (r[c.key] ? <a href={r[c.key]} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" /> Open</a> : "—")
                          : (r[c.key] ?? "—")}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
