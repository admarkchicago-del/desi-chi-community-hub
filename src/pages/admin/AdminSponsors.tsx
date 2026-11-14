import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { Plus, Pencil, Trash2, Megaphone } from "lucide-react";

const SPONSOR_CATEGORIES = ["sponsor", "advertiser", "partner", "media_partner"];
const empty = { organization: "", contact_name: "", phone: "", email: "", city: "", category: "sponsor", notes: "", listing_status: "lead", payment_status: "unpaid" };

export default function AdminSponsors() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [form, setForm] = useState<any>(empty);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("crm_contacts").select("*")
      .in("category", SPONSOR_CATEGORIES as any).order("created_at", { ascending: false });
    setRows((data as any[]) || []); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEdit(null); setForm(empty); setOpen(true); };
  const openEdit = (r: any) => { setEdit(r); setForm({ ...empty, ...r }); setOpen(true); };

  const submit = async () => {
    if (!form.organization) return toast.error("Organization is required");
    const payload: any = { ...form };
    delete payload.id; delete payload.created_at; delete payload.updated_at; delete payload.assigned_to; delete payload.related_ids; delete payload.last_contacted_at;
    if (!SPONSOR_CATEGORIES.includes(payload.category)) payload.category = "sponsor";
    const { error } = edit
      ? await supabase.from("crm_contacts").update(payload).eq("id", edit.id)
      : await supabase.from("crm_contacts").insert(payload);
    if (error) return toast.error(error.message);
    await logAudit({ action: edit ? "updated" : "created", module: "sponsors", record_table: "crm_contacts", record_id: edit?.id });
    toast.success("Saved"); setOpen(false); load();
  };

  const remove = async (r: any) => {
    if (!confirm("Delete this sponsor?")) return;
    const { error } = await supabase.from("crm_contacts").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "deleted", module: "sponsors", record_table: "crm_contacts", record_id: r.id });
    setRows((p) => p.filter((x) => x.id !== r.id));
  };

  const stats = {
    total: rows.length,
    paid: rows.filter((r) => r.payment_status === "paid").length,
    leads: rows.filter((r) => r.listing_status === "lead").length,
    active: rows.filter((r) => r.listing_status === "active").length,
  };

  const columns: Column<any>[] = [
    { key: "organization", label: "Organization", render: (r) => <span className="font-medium">{r.organization}</span> },
    { key: "category", label: "Type", render: (r) => <span className="text-xs uppercase tracking-wider text-muted-foreground">{r.category}</span> },
    { key: "contact_name", label: "Contact" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
    { key: "listing_status", label: "Stage", render: (r) => <StatusBadge status={r.listing_status} /> },
    { key: "payment_status", label: "Payment", render: (r) => <StatusBadge status={r.payment_status} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2"><Megaphone className="h-6 w-6 text-primary" /> Sponsors & Advertisers</h1>
          <p className="text-sm text-muted-foreground">Brand partners, advertisers, and media partners. Use CRM for everyday business contacts.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="hero" size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> New Sponsor</Button></DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>{edit ? "Edit Sponsor" : "New Sponsor"}</DialogTitle></DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label className="text-xs">Organization *</Label><Input value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} className="mt-1" /></div>
              <div><Label className="text-xs">Type</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{SPONSOR_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {[["contact_name", "Contact name"], ["phone", "Phone"], ["email", "Email"], ["city", "City"], ["listing_status", "Stage"], ["payment_status", "Payment"]].map(([k, l]) => (
                <div key={k}><Label className="text-xs">{l}</Label><Input value={form[k] || ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1" /></div>
              ))}
              <div className="sm:col-span-2"><Label className="text-xs">Notes</Label><Textarea value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1" rows={3} /></div>
            </div>
            <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="hero" onClick={submit}>{edit ? "Save" : "Create"}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total partners", value: stats.total },
          { label: "Active", value: stats.active },
          { label: "Open leads", value: stats.leads },
          { label: "Paid", value: stats.paid },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className="mt-1 text-2xl font-semibold">{s.value}</div>
          </Card>
        ))}
      </div>

      <AdminDataTable rows={rows} columns={columns} loading={loading} searchKeys={["organization", "contact_name", "city", "email"] as any} empty="No sponsors yet." exportName="sponsors"
        actions={(r) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button>
          </div>
        )}
      />
    </div>
  );
}
