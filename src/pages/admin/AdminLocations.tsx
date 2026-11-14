import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { Plus, Pencil, Trash2, Star } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";

type TabKey = "states" | "cities" | "neighborhoods";

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function AdminLocations() {
  const [tab, setTab] = useState<TabKey>("states");
  const [states, setStates] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [hoods, setHoods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [form, setForm] = useState<any>({});

  const load = async () => {
    setLoading(true);
    const [s, c, n] = await Promise.all([
      supabase.from("states").select("*").order("name"),
      supabase.from("cities").select("*").order("name").limit(1000),
      supabase.from("neighborhoods").select("*, cities(name)").order("name").limit(1000),
    ]);
    setStates((s.data as any[]) || []);
    setCities((c.data as any[]) || []);
    setHoods((n.data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEdit(null);
    setForm(tab === "states" ? { name: "", code: "", is_featured: false }
      : tab === "cities" ? { name: "", state: "", slug: "", is_featured: false }
      : { name: "", city_id: cities[0]?.id || "", slug: "" });
    setOpen(true);
  };
  const openEdit = (r: any) => { setEdit(r); setForm({ ...r }); setOpen(true); };

  const submit = async () => {
    const table = tab;
    const payload: any = { ...form };
    if (tab !== "states" && !payload.slug) payload.slug = slugify(payload.name);
    delete payload.cities;
    const { error } = edit
      ? await (supabase.from(table) as any).update(payload).eq("id", edit.id)
      : await (supabase.from(table) as any).insert(payload);
    if (error) return toast.error(error.message);
    await logAudit({ action: edit ? "updated" : "created", module: "locations", record_table: table, record_id: edit?.id, diff: payload });
    setOpen(false); toast.success("Saved"); load();
  };

  const remove = async (r: any) => {
    if (!confirm(`Delete ${r.name}?`)) return;
    const { error } = await (supabase.from(tab) as any).delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "deleted", module: "locations", record_table: tab, record_id: r.id });
    load();
  };

  const stateCols: Column<any>[] = [
    { key: "name", label: "State", render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "code", label: "Code", render: (r) => <span className="font-mono text-xs uppercase">{r.code}</span> },
    { key: "is_featured", label: "Featured", render: (r) => r.is_featured ? <Star className="h-4 w-4 text-amber-500 fill-amber-500" /> : <span className="text-muted-foreground">—</span> },
    { key: "sort_order", label: "Sort", render: (r) => r.sort_order ?? "—" },
  ];
  const cityCols: Column<any>[] = [
    { key: "name", label: "City", render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "state", label: "State" },
    { key: "metro", label: "Metro", render: (r) => r.metro || "—" },
    { key: "is_featured", label: "Featured", render: (r) => r.is_featured ? <Star className="h-4 w-4 text-amber-500 fill-amber-500" /> : <span className="text-muted-foreground">—</span> },
  ];
  const hoodCols: Column<any>[] = [
    { key: "name", label: "Neighborhood", render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "city", label: "City", render: (r) => r.cities?.name || "—" },
    { key: "slug", label: "Slug", render: (r) => <span className="font-mono text-xs">{r.slug}</span> },
  ];

  const actions = (r: any) => (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
      <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Locations</h1>
          <p className="text-sm text-muted-foreground">Manage states, cities, and neighborhoods used across the site.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="hero" size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> New {tab.slice(0, -1)}</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{edit ? "Edit" : "New"} {tab.slice(0, -1)}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label className="text-xs">Name</Label><Input value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" /></div>
              {tab === "states" && (
                <>
                  <div><Label className="text-xs">Code (2-letter)</Label><Input maxLength={2} value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="mt-1" /></div>
                  <div className="flex items-center gap-2"><Switch checked={!!form.is_featured} onCheckedChange={(v) => setForm({ ...form, is_featured: v })} /><Label className="text-xs">Featured</Label></div>
                </>
              )}
              {tab === "cities" && (
                <>
                  <div><Label className="text-xs">State (code)</Label><Input value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value })} className="mt-1" /></div>
                  <div><Label className="text-xs">Slug</Label><Input value={form.slug || ""} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto from name" className="mt-1" /></div>
                  <div className="flex items-center gap-2"><Switch checked={!!form.is_featured} onCheckedChange={(v) => setForm({ ...form, is_featured: v })} /><Label className="text-xs">Featured</Label></div>
                </>
              )}
              {tab === "neighborhoods" && (
                <>
                  <div>
                    <Label className="text-xs">City</Label>
                    <Select value={form.city_id || ""} onValueChange={(v) => setForm({ ...form, city_id: v })}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent>{cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}, {c.state}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label className="text-xs">Slug</Label><Input value={form.slug || ""} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto from name" className="mt-1" /></div>
                </>
              )}
            </div>
            <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="hero" onClick={submit}>{edit ? "Save" : "Create"}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[{ k: "states", n: states.length }, { k: "cities", n: cities.length }, { k: "neighborhoods", n: hoods.length }].map((s) => (
          <Card key={s.k} className="p-3">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.k}</div>
            <div className="text-xl font-semibold">{s.n}</div>
          </Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList>
          <TabsTrigger value="states">States</TabsTrigger>
          <TabsTrigger value="cities">Cities</TabsTrigger>
          <TabsTrigger value="neighborhoods">Neighborhoods</TabsTrigger>
        </TabsList>
        <TabsContent value="states" className="mt-4">
          <AdminDataTable rows={states} columns={stateCols} loading={loading} searchKeys={["name", "code"] as any} empty="No states." actions={actions} />
        </TabsContent>
        <TabsContent value="cities" className="mt-4">
          <AdminDataTable rows={cities} columns={cityCols} loading={loading} searchKeys={["name", "state", "metro"] as any} empty="No cities." actions={actions} />
        </TabsContent>
        <TabsContent value="neighborhoods" className="mt-4">
          <AdminDataTable rows={hoods} columns={hoodCols} loading={loading} searchKeys={["name", "slug"] as any} empty="No neighborhoods." actions={actions} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
