import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";

type FieldType = "text" | "number" | "textarea" | "boolean" | "parent" | "select";
type Field = {
  key: string;
  label: string;
  required?: boolean;
  type?: FieldType;
  options?: { value: string; label: string }[];
  hint?: string;
};

type TabCfg = {
  value: string;
  label: string;
  table: string;
  group: "Locations" | "Categories" | "Attributes";
  searchKeys: string[];
  fields: Field[];
  hasParent?: boolean;
  hasActive?: boolean;
  hasSort?: boolean;
  hasSeo?: boolean;
  parentLabel?: string;
};

const SEO_FIELDS: Field[] = [
  { key: "seo_title", label: "SEO Title", hint: "Used in <title> tag and search results (50–60 chars)." },
  { key: "seo_description", label: "SEO Description", type: "textarea", hint: "Meta description (140–160 chars)." },
];

const TABS: TabCfg[] = [
  // Locations
  {
    value: "states", label: "States", table: "states", group: "Locations",
    searchKeys: ["name", "code"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "code", label: "Code", required: true },
      { key: "is_featured", label: "Featured", type: "boolean" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "cities", label: "Cities", table: "cities", group: "Locations",
    searchKeys: ["name", "state", "metro"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "state", label: "State", required: true },
      { key: "metro", label: "Metro" },
      { key: "is_featured", label: "Featured", type: "boolean" },
      { key: "latitude", label: "Latitude", type: "number" },
      { key: "longitude", label: "Longitude", type: "number" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "neighborhoods", label: "Neighborhoods", table: "neighborhoods", group: "Locations",
    searchKeys: ["name"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "city_id", label: "City ID", required: true, hint: "UUID of the parent city." },
      ...SEO_FIELDS,
    ],
  },
  // Categories — all support parent/child + sort + active + SEO
  {
    value: "categories", label: "Business Categories", table: "categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    parentLabel: "Parent category",
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "subcategories", label: "Business Subcategories", table: "subcategories", group: "Categories",
    searchKeys: ["name", "slug"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "category_id", label: "Parent Category ID", required: true },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "event_categories", label: "Event Categories", table: "event_categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "deal_categories", label: "Deal Categories", table: "deal_categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "job_categories", label: "Job Categories", table: "job_categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "marketplace_categories", label: "Marketplace Categories", table: "marketplace_categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "classified_categories", label: "Classified Categories", table: "classified_categories", group: "Categories",
    searchKeys: ["name", "slug"], hasParent: true, hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      { key: "parent_id", label: "Parent", type: "parent" },
      ...SEO_FIELDS,
    ],
  },
  // Attributes — flat lookups
  {
    value: "cuisine_types", label: "Cuisine Types", table: "cuisine_types", group: "Attributes",
    searchKeys: ["name", "slug"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "community_types", label: "Community Types", table: "community_types", group: "Attributes",
    searchKeys: ["name", "slug"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "icon", label: "Icon" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "languages", label: "Languages", table: "languages", group: "Attributes",
    searchKeys: ["name", "slug", "code"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "code", label: "ISO Code", hint: "e.g. en, hi, pa, ta" },
      ...SEO_FIELDS,
    ],
  },
  {
    value: "tags", label: "Tags", table: "tags", group: "Attributes",
    searchKeys: ["name", "slug", "group_name"], hasActive: true, hasSort: true, hasSeo: true,
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "slug", label: "Slug", required: true },
      { key: "group_name", label: "Group", hint: "Optional grouping label, e.g. 'audience', 'mood'." },
      ...SEO_FIELDS,
    ],
  },
];

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function Editor({ cfg }: { cfg: TabCfg }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [form, setForm] = useState<any>({});
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");

  const load = async () => {
    setLoading(true);
    let q: any = supabase.from(cfg.table as any).select("*");
    if (cfg.hasSort) q = q.order("sort_order" as any, { ascending: true });
    q = q.order("name" as any, { ascending: true }).limit(2000);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows((data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [cfg.table]);

  const parentOptions = useMemo(
    () => rows.filter((r) => !edit || r.id !== edit.id).map((r) => ({ value: r.id, label: r.name })),
    [rows, edit]
  );

  const visibleRows = useMemo(() => {
    if (filter === "all" || !cfg.hasActive) return rows;
    return rows.filter((r) => (filter === "active" ? r.is_active !== false : r.is_active === false));
  }, [rows, filter, cfg.hasActive]);

  const openCreate = () => {
    setEdit(null);
    const init: any = {};
    cfg.fields.forEach((f) => (init[f.key] = f.type === "boolean" ? false : ""));
    if (cfg.hasActive) init.is_active = true;
    if (cfg.hasSort) init.sort_order = (rows[rows.length - 1]?.sort_order ?? 0) + 10;
    setForm(init);
    setOpen(true);
  };
  const openEdit = (r: any) => { setEdit(r); setForm({ ...r }); setOpen(true); };

  const submit = async () => {
    const missing = cfg.fields.filter((f) => f.required && !form[f.key]).map((f) => f.label);
    if (missing.length) return toast.error(`Missing: ${missing.join(", ")}`);
    const payload: any = {};
    cfg.fields.forEach((f) => {
      let v = form[f.key];
      if (f.type === "boolean") { payload[f.key] = !!v; return; }
      if (v === "" || v === null || v === undefined) return;
      if (f.type === "number") v = Number(v);
      payload[f.key] = v;
    });
    if (cfg.hasSort) payload.sort_order = Number(form.sort_order ?? 0) || 0;
    if (cfg.hasActive) payload.is_active = form.is_active !== false;

    // auto-fill slug if empty
    if ("slug" in payload === false && form.name && cfg.fields.some((f) => f.key === "slug")) {
      payload.slug = slugify(form.name);
    }

    const { error } = edit
      ? await supabase.from(cfg.table as any).update(payload).eq("id", edit.id)
      : await supabase.from(cfg.table as any).insert(payload);
    if (error) return toast.error(error.message);
    await logAudit({ action: edit ? "updated" : "created", module: "taxonomy", record_table: cfg.table, record_id: edit?.id, diff: payload });
    toast.success("Saved"); setOpen(false); load();
  };

  const remove = async (r: any) => {
    if (!confirm(`Delete "${r.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from(cfg.table as any).delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "deleted", module: "taxonomy", record_table: cfg.table, record_id: r.id });
    setRows((p) => p.filter((x) => x.id !== r.id));
  };

  const toggleActive = async (r: any) => {
    if (!cfg.hasActive) return;
    const next = r.is_active === false;
    const { error } = await supabase.from(cfg.table as any).update({ is_active: next }).eq("id", r.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: next ? "activated" : "deactivated", module: "taxonomy", record_table: cfg.table, record_id: r.id });
    setRows((p) => p.map((x) => (x.id === r.id ? { ...x, is_active: next } : x)));
  };

  const move = async (r: any, dir: -1 | 1) => {
    if (!cfg.hasSort) return;
    const next = (r.sort_order ?? 0) + dir * 10;
    const { error } = await supabase.from(cfg.table as any).update({ sort_order: next }).eq("id", r.id);
    if (error) return toast.error(error.message);
    setRows((p) => [...p.map((x) => (x.id === r.id ? { ...x, sort_order: next } : x))].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)));
  };

  const cols: Column<any>[] = [];
  if (cfg.hasSort) cols.push({ key: "sort_order", label: "#", render: (r) => <span className="text-xs tabular-nums">{r.sort_order ?? 0}</span> });
  cols.push({ key: "name", label: "Name", render: (r) => (
    <div className="flex items-center gap-2">
      <span className="font-medium">{r.name}</span>
      {cfg.hasActive && r.is_active === false && <Badge variant="outline" className="text-xs">inactive</Badge>}
    </div>
  ) });
  if (cfg.fields.some((f) => f.key === "slug")) cols.push({ key: "slug", label: "Slug", render: (r) => <code className="text-xs text-muted-foreground">{r.slug}</code> });
  if (cfg.hasParent) cols.push({
    key: "parent_id", label: "Parent",
    render: (r) => <span className="text-xs text-muted-foreground">{rows.find((x) => x.id === r.parent_id)?.name || "—"}</span>,
  });
  if (cfg.fields.some((f) => f.key === "icon")) cols.push({ key: "icon", label: "Icon", render: (r) => <span className="text-xs">{r.icon || "—"}</span> });
  if (cfg.fields.some((f) => f.key === "code")) cols.push({ key: "code", label: "Code", render: (r) => <span className="text-xs">{r.code || "—"}</span> });
  if (cfg.fields.some((f) => f.key === "state")) cols.push({ key: "state", label: "State" });
  if (cfg.fields.some((f) => f.key === "group_name")) cols.push({ key: "group_name", label: "Group" });
  cols.push({ key: "seo_title", label: "SEO", render: (r) => <span className="text-xs text-muted-foreground">{r.seo_title ? "✓" : "—"}</span> });

  const renderField = (f: Field) => {
    const v = form[f.key];
    if (f.type === "boolean") {
      return (
        <div className="flex items-center justify-between border rounded-md px-3 py-2">
          <span className="text-sm">{f.label}</span>
          <Switch checked={!!v} onCheckedChange={(c) => setForm({ ...form, [f.key]: c })} />
        </div>
      );
    }
    if (f.type === "textarea") {
      return (
        <div>
          <Label className="text-xs">{f.label}{f.required && " *"}</Label>
          <Textarea value={v ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className="mt-1" rows={2} />
          {f.hint && <p className="text-[11px] text-muted-foreground mt-1">{f.hint}</p>}
        </div>
      );
    }
    if (f.type === "parent") {
      return (
        <div>
          <Label className="text-xs">{f.label}</Label>
          <Select value={v || "__none"} onValueChange={(val) => setForm({ ...form, [f.key]: val === "__none" ? null : val })}>
            <SelectTrigger className="mt-1"><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">— None (top level) —</SelectItem>
              {parentOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      );
    }
    return (
      <div>
        <Label className="text-xs">{f.label}{f.required && " *"}</Label>
        <Input
          type={f.type === "number" ? "number" : "text"}
          value={v ?? ""}
          onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
          className="mt-1"
        />
        {f.hint && <p className="text-[11px] text-muted-foreground mt-1">{f.hint}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {cfg.hasActive ? (
          <div className="flex gap-1">
            {(["all", "active", "inactive"] as const).map((f) => (
              <Button key={f} size="sm" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)} className="capitalize">{f}</Button>
            ))}
            <span className="text-xs text-muted-foreground self-center ml-2">{visibleRows.length} of {rows.length}</span>
          </div>
        ) : <div className="text-xs text-muted-foreground">{rows.length} entries</div>}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm" variant="hero" onClick={openCreate}><Plus className="h-4 w-4" /> New {cfg.label.replace(/s$/, "")}</Button></DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{edit ? "Edit" : "New"} {cfg.label.replace(/s$/, "")}</DialogTitle>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              {cfg.fields.map((f) => <div key={f.key}>{renderField(f)}</div>)}
              {cfg.hasSort && (
                <div>
                  <Label className="text-xs">Sort Order</Label>
                  <Input type="number" value={form.sort_order ?? 0} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="mt-1" />
                </div>
              )}
              {cfg.hasActive && (
                <div className="flex items-center justify-between border rounded-md px-3 py-2 sm:col-span-2">
                  <div>
                    <div className="text-sm font-medium">Active</div>
                    <p className="text-[11px] text-muted-foreground">Inactive entries are hidden from the public site.</p>
                  </div>
                  <Switch checked={form.is_active !== false} onCheckedChange={(c) => setForm({ ...form, is_active: c })} />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="hero" onClick={submit}>{edit ? "Save" : "Create"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <AdminDataTable
        rows={visibleRows}
        columns={cols}
        loading={loading}
        searchKeys={cfg.searchKeys as any}
        empty={`No ${cfg.label.toLowerCase()} yet.`}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            {cfg.hasSort && (
              <>
                <Button size="sm" variant="ghost" onClick={() => move(r, -1)} title="Move up"><ArrowUp className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => move(r, 1)} title="Move down"><ArrowDown className="h-4 w-4" /></Button>
              </>
            )}
            {cfg.hasActive && (
              <Button size="sm" variant="ghost" onClick={() => toggleActive(r)} title="Toggle active">
                <Switch checked={r.is_active !== false} className="pointer-events-none" />
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => openEdit(r)} title="Edit"><Pencil className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => remove(r)} title="Delete"><Trash2 className="h-4 w-4" /></Button>
          </div>
        )}
      />
    </div>
  );
}

export default function AdminTaxonomy() {
  const groups = useMemo(() => {
    const g: Record<string, TabCfg[]> = {};
    TABS.forEach((t) => { (g[t.group] ||= []).push(t); });
    return g;
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Taxonomy &amp; Locations</h1>
        <p className="text-sm text-muted-foreground">Manage cities, neighborhoods, states, category trees, cuisines, communities, languages, and tags. Each entry supports slug, sort order, active/inactive state, and SEO metadata.</p>
      </div>
      <Card className="p-4">
        <Tabs defaultValue={TABS[0].value}>
          <div className="space-y-2 mb-4">
            {Object.entries(groups).map(([group, tabs]) => (
              <div key={group} className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wide text-muted-foreground w-20">{group}</span>
                <TabsList className="flex flex-wrap h-auto bg-transparent p-0 gap-1">
                  {tabs.map((t) => (
                    <TabsTrigger key={t.value} value={t.value} className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground border">
                      {t.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
            ))}
          </div>
          {TABS.map((t) => (
            <TabsContent key={t.value} value={t.value} className="mt-4"><Editor cfg={t} /></TabsContent>
          ))}
        </Tabs>
      </Card>
    </div>
  );
}
