import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import {
  Plus,
  Pencil,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Tag,
  Clock,
  ChevronRight,
  Globe,
  Calendar,
  Briefcase,
  Building2,
  Megaphone,
  Newspaper,
  Sparkles,
  AlertCircle,
  Star,
  UserCheck,
  Inbox,
} from "lucide-react";

// ------------------------------------------------------------
// Sales stages
// ------------------------------------------------------------
const STAGES = [
  { key: "new_lead", label: "New Lead", tint: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30" },
  { key: "contacted", label: "Contacted", tint: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  { key: "interested", label: "Interested", tint: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30" },
  { key: "proposal_sent", label: "Proposal Sent", tint: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  { key: "won", label: "Won", tint: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  { key: "lost", label: "Lost", tint: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30" },
  { key: "renewal_needed", label: "Renewal Needed", tint: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30" },
] as const;

type StageKey = (typeof STAGES)[number]["key"];

// ------------------------------------------------------------
// Organization types
// ------------------------------------------------------------
const ORG_TYPES = [
  { key: "business", label: "Business", icon: Building2 },
  { key: "restaurant", label: "Restaurant", icon: Tag },
  { key: "community_org", label: "Community organization", icon: UserCheck },
  { key: "religious", label: "Religious institution", icon: Star },
  { key: "event_organizer", label: "Event organizer", icon: Calendar },
  { key: "employer", label: "Employer", icon: Briefcase },
  { key: "sponsor", label: "Sponsor", icon: Sparkles },
  { key: "advertiser", label: "Advertiser", icon: Megaphone },
  { key: "media_partner", label: "Media partner", icon: Newspaper },
];

const ORG_LOOKUP = new Map(ORG_TYPES.map((o) => [o.key, o]));

const PAYMENT_STATUSES = ["unpaid", "invoiced", "paid", "overdue", "refunded", "comped"];

// High-value threshold (USD)
const HIGH_VALUE_USD = 1000;

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
const empty = {
  organization: "",
  contact_name: "",
  phone: "",
  email: "",
  website: "",
  city: "",
  category: "",
  org_type: "business",
  sales_stage: "new_lead",
  payment_status: "unpaid",
  notes: "",
  next_followup_at: "",
  est_value_cents: 0,
  related_business_id: "",
  related_event_id: "",
  related_deal_id: "",
  related_job_id: "",
};

const isStale = (r: any) => {
  if (!r.last_contacted_at) return true;
  return Date.now() - new Date(r.last_contacted_at).getTime() > 14 * 86400_000;
};

const isFollowUpDue = (r: any) => {
  if (!r.next_followup_at) return false;
  return new Date(r.next_followup_at).getTime() <= Date.now();
};

const isExpiringSoon = (r: any) => {
  if (!r.next_followup_at) return false;
  const d = new Date(r.next_followup_at).getTime() - Date.now();
  return d > 0 && d <= 30 * 86400_000;
};

const stageOf = (r: any): StageKey => {
  const k = r.sales_stage || r.listing_status;
  return STAGES.some((s) => s.key === k) ? (k as StageKey) : "new_lead";
};

const stageMeta = (k: string) => STAGES.find((s) => s.key === k);

const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);

// ------------------------------------------------------------
// Component
// ------------------------------------------------------------
export default function AdminCRM() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [form, setForm] = useState<any>(empty);
  const [filterOrgType, setFilterOrgType] = useState<string>("all");
  const [filterCity, setFilterCity] = useState<string>("all");
  const [view, setView] = useState<string>("pipeline");
  const [businesses, setBusinesses] = useState<Map<string, any>>(new Map());

  const load = async () => {
    setLoading(true);
    const [{ data: contacts }, { data: bizList }] = await Promise.all([
      supabase
        .from("crm_contacts")
        .select("*")
        .order("updated_at", { ascending: false }),
      supabase.from("businesses").select("id, name, owner_id, plan, plan_expires_at, city"),
    ]);
    setRows((contacts as any[]) || []);
    setBusinesses(new Map((bizList || []).map((b: any) => [b.id, b])));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEdit(null);
    setForm(empty);
    setOpen(true);
  };

  const openEdit = (r: any) => {
    setEdit(r);
    setForm({
      ...empty,
      ...r,
      next_followup_at: r.next_followup_at
        ? new Date(r.next_followup_at).toISOString().slice(0, 10)
        : "",
      est_value_cents: r.est_value_cents || 0,
      related_business_id: r.related_business_id || "",
      related_event_id: r.related_event_id || "",
      related_deal_id: r.related_deal_id || "",
      related_job_id: r.related_job_id || "",
    });
    setOpen(true);
  };

  const submit = async () => {
    if (!form.organization) return toast.error("Organization is required");

    const payload: any = {
      organization: form.organization,
      contact_name: form.contact_name || null,
      phone: form.phone || null,
      email: form.email || null,
      website: form.website || null,
      city: form.city || null,
      category: form.category || null,
      org_type: form.org_type,
      sales_stage: form.sales_stage,
      payment_status: form.payment_status,
      notes: form.notes || null,
      next_followup_at: form.next_followup_at
        ? new Date(form.next_followup_at).toISOString()
        : null,
      est_value_cents: Math.round(Number(form.est_value_cents) || 0),
      related_business_id: form.related_business_id || null,
      related_event_id: form.related_event_id || null,
      related_deal_id: form.related_deal_id || null,
      related_job_id: form.related_job_id || null,
      // keep legacy listing_status mirrored for backward compatibility
      listing_status: form.sales_stage,
    };

    const { error } = edit
      ? await supabase.from("crm_contacts").update(payload).eq("id", edit.id)
      : await supabase.from("crm_contacts").insert(payload);
    if (error) return toast.error(error.message);
    await logAudit({
      action: edit ? "updated" : "created",
      module: "crm",
      record_table: "crm_contacts",
      record_id: edit?.id,
    });
    toast.success("Saved");
    setOpen(false);
    load();
  };

  const remove = async (r: any) => {
    if (!confirm(`Delete "${r.organization}"?`)) return;
    const { error } = await supabase.from("crm_contacts").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    await logAudit({
      action: "deleted",
      module: "crm",
      record_table: "crm_contacts",
      record_id: r.id,
    });
    setRows((p) => p.filter((x) => x.id !== r.id));
  };

  const moveStage = async (r: any, stage: StageKey) => {
    setRows((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, sales_stage: stage, listing_status: stage } : x)),
    );
    const { error } = await supabase
      .from("crm_contacts")
      .update({
        sales_stage: stage,
        listing_status: stage,
        last_contacted_at: new Date().toISOString(),
      } as any)
      .eq("id", r.id);
    if (error) {
      toast.error(error.message);
      load();
      return;
    }
    await logAudit({
      action: "stage_changed",
      module: "crm",
      record_table: "crm_contacts",
      record_id: r.id,
      diff: { sales_stage: stage },
    });
    toast.success(`Moved to ${stageMeta(stage)?.label}`);
  };

  const touch = async (r: any) => {
    const now = new Date().toISOString();
    setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, last_contacted_at: now } : x)));
    await supabase
      .from("crm_contacts")
      .update({ last_contacted_at: now } as any)
      .eq("id", r.id);
    await logAudit({
      action: "contacted",
      module: "crm",
      record_table: "crm_contacts",
      record_id: r.id,
    });
    toast.success("Marked as contacted");
  };

  // ----- Filtering -----
  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.city && set.add(r.city));
    return Array.from(set).sort();
  }, [rows]);

  const baseFiltered = useMemo(() => {
    return rows.filter((r) => {
      if (filterOrgType !== "all" && r.org_type !== filterOrgType) return false;
      if (filterCity !== "all" && r.city !== filterCity) return false;
      return true;
    });
  }, [rows, filterOrgType, filterCity]);

  // ----- Saved views -----
  const isUnclaimedBusiness = (r: any) => {
    if (r.org_type !== "business" && r.org_type !== "restaurant") return false;
    if (!r.related_business_id) return true;
    const b = businesses.get(r.related_business_id);
    return b && !b.owner_id;
  };

  const VIEWS: {
    key: string;
    label: string;
    icon: any;
    filter: (r: any) => boolean;
    description: string;
  }[] = [
    {
      key: "new_leads",
      label: "New leads",
      icon: Inbox,
      filter: (r) => stageOf(r) === "new_lead",
      description: "Untouched leads waiting on first contact",
    },
    {
      key: "follow_up_due",
      label: "Follow-up due",
      icon: Clock,
      filter: (r) => isFollowUpDue(r) && !["won", "lost"].includes(stageOf(r)),
      description: "Next follow-up date is today or in the past",
    },
    {
      key: "active_sponsors",
      label: "Active sponsors",
      icon: Sparkles,
      filter: (r) => r.org_type === "sponsor" && stageOf(r) === "won",
      description: "Sponsors currently engaged",
    },
    {
      key: "expiring_advertisers",
      label: "Expiring advertisers",
      icon: AlertCircle,
      filter: (r) =>
        (r.org_type === "advertiser" || r.org_type === "media_partner") &&
        (stageOf(r) === "renewal_needed" || isExpiringSoon(r)),
      description: "Advertisers with renewal needed or follow-up within 30 days",
    },
    {
      key: "unclaimed_businesses",
      label: "Unclaimed businesses",
      icon: Building2,
      filter: isUnclaimedBusiness,
      description: "Businesses/restaurants without a linked or claimed listing",
    },
    {
      key: "high_value",
      label: "High-value prospects",
      icon: Star,
      filter: (r) =>
        (r.est_value_cents || 0) >= HIGH_VALUE_USD * 100 && !["won", "lost"].includes(stageOf(r)),
      description: `Estimated value ≥ ${money(HIGH_VALUE_USD * 100)} and still in pipeline`,
    },
  ];

  const filteredForView = useMemo(() => {
    if (view === "pipeline" || view === "table") return baseFiltered;
    const v = VIEWS.find((x) => x.key === view);
    if (!v) return baseFiltered;
    return baseFiltered.filter(v.filter);
  }, [baseFiltered, view]);

  const grouped = useMemo(() => {
    const g: Record<string, any[]> = {};
    STAGES.forEach((s) => (g[s.key] = []));
    baseFiltered.forEach((r) => g[stageOf(r)].push(r));
    return g;
  }, [baseFiltered]);

  const viewCounts = useMemo(() => {
    const m: Record<string, number> = {};
    VIEWS.forEach((v) => (m[v.key] = baseFiltered.filter(v.filter).length));
    return m;
  }, [baseFiltered, businesses]);

  // ----- Columns -----
  const columns: Column<any>[] = [
    {
      key: "organization",
      label: "Organization",
      render: (r) => {
        const meta = ORG_LOOKUP.get(r.org_type || "business");
        const Icon = meta?.icon || Building2;
        return (
          <div className="flex items-start gap-2">
            <Icon className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <div className="font-medium truncate">{r.organization}</div>
              <div className="text-[11px] text-muted-foreground truncate">{meta?.label}</div>
            </div>
          </div>
        );
      },
    },
    { key: "contact_name", label: "Contact" },
    {
      key: "phone",
      label: "Contact info",
      render: (r) => (
        <div className="flex flex-col text-xs">
          {r.email && (
            <a href={`mailto:${r.email}`} className="hover:underline inline-flex items-center gap-1">
              <Mail className="h-3 w-3" />
              {r.email}
            </a>
          )}
          {r.phone && (
            <a href={`tel:${r.phone}`} className="hover:underline inline-flex items-center gap-1">
              <Phone className="h-3 w-3" />
              {r.phone}
            </a>
          )}
        </div>
      ),
    },
    { key: "city", label: "City" },
    { key: "category", label: "Category" },
    {
      key: "sales_stage",
      label: "Stage",
      render: (r) => {
        const m = stageMeta(stageOf(r));
        return (
          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${m?.tint}`}>
            {m?.label}
          </span>
        );
      },
    },
    {
      key: "est_value_cents",
      label: "Value",
      render: (r) =>
        r.est_value_cents ? (
          <span className="font-mono text-xs">{money(r.est_value_cents)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "next_followup_at",
      label: "Follow-up",
      render: (r) =>
        r.next_followup_at ? (
          <span className={`text-xs ${isFollowUpDue(r) ? "text-rose-600 font-semibold" : ""}`}>
            {new Date(r.next_followup_at).toLocaleDateString()}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        ),
    },
    {
      key: "last_contacted_at",
      label: "Last touch",
      render: (r) =>
        r.last_contacted_at ? (
          new Date(r.last_contacted_at).toLocaleDateString()
        ) : (
          <span className="text-rose-600 text-xs">never</span>
        ),
    },
  ];

  // ------------------------------------------------------------
  // Render
  // ------------------------------------------------------------
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">CRM</h1>
          <p className="text-sm text-muted-foreground">
            Manage businesses, restaurants, organizations, organizers, employers, sponsors, advertisers, and media partners.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={filterOrgType} onValueChange={setFilterOrgType}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {ORG_TYPES.map((t) => (
                <SelectItem key={t.key} value={t.key}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterCity} onValueChange={setFilterCity}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="All cities" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">All cities</SelectItem>
              {cityOptions.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="hero" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" /> New contact
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>{edit ? "Edit CRM contact" : "New CRM contact"}</DialogTitle>
              </DialogHeader>
              <div className="grid sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto pr-1">
                <div className="sm:col-span-2">
                  <Label className="text-xs">Organization name *</Label>
                  <Input
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Organization type</Label>
                  <Select
                    value={form.org_type}
                    onValueChange={(v) => setForm({ ...form, org_type: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ORG_TYPES.map((t) => (
                        <SelectItem key={t.key} value={t.key}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Sales stage</Label>
                  <Select
                    value={form.sales_stage}
                    onValueChange={(v) => setForm({ ...form, sales_stage: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGES.map((s) => (
                        <SelectItem key={s.key} value={s.key}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Contact person</Label>
                  <Input
                    value={form.contact_name || ""}
                    onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Phone</Label>
                  <Input
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Email</Label>
                  <Input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Website</Label>
                  <Input
                    value={form.website || ""}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    className="mt-1"
                    placeholder="https://"
                  />
                </div>
                <div>
                  <Label className="text-xs">City</Label>
                  <Input
                    value={form.city || ""}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Category</Label>
                  <Input
                    value={form.category || ""}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Next follow-up</Label>
                  <Input
                    type="date"
                    value={form.next_followup_at || ""}
                    onChange={(e) => setForm({ ...form, next_followup_at: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Estimated value (USD)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={(form.est_value_cents || 0) / 100}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        est_value_cents: Math.round(+e.target.value * 100),
                      })
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Payment status</Label>
                  <Select
                    value={form.payment_status}
                    onValueChange={(v) => setForm({ ...form, payment_status: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2 grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Related business ID</Label>
                    <Input
                      value={form.related_business_id || ""}
                      onChange={(e) =>
                        setForm({ ...form, related_business_id: e.target.value })
                      }
                      className="mt-1 font-mono text-xs"
                      placeholder="uuid"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Related event ID</Label>
                    <Input
                      value={form.related_event_id || ""}
                      onChange={(e) =>
                        setForm({ ...form, related_event_id: e.target.value })
                      }
                      className="mt-1 font-mono text-xs"
                      placeholder="uuid"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Related deal ID</Label>
                    <Input
                      value={form.related_deal_id || ""}
                      onChange={(e) =>
                        setForm({ ...form, related_deal_id: e.target.value })
                      }
                      className="mt-1 font-mono text-xs"
                      placeholder="uuid"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Related job ID</Label>
                    <Input
                      value={form.related_job_id || ""}
                      onChange={(e) =>
                        setForm({ ...form, related_job_id: e.target.value })
                      }
                      className="mt-1 font-mono text-xs"
                      placeholder="uuid"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs">Notes</Label>
                  <Textarea
                    value={form.notes || ""}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="mt-1"
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button variant="hero" onClick={submit}>
                  {edit ? "Save changes" : "Create contact"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stage counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {STAGES.map((s) => (
          <Card key={s.key} className="p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {s.label}
            </div>
            <div className="text-xl font-semibold tabular-nums">
              {grouped[s.key]?.length || 0}
            </div>
          </Card>
        ))}
      </div>

      {/* View tabs */}
      <Tabs value={view} onValueChange={setView}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="table">Table</TabsTrigger>
          {VIEWS.map((v) => (
            <TabsTrigger key={v.key} value={v.key} className="gap-1.5">
              <v.icon className="h-3.5 w-3.5" />
              {v.label}
              <Badge variant="secondary" className="ml-1 text-[10px] px-1 py-0">
                {viewCounts[v.key] || 0}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="pipeline" className="mt-4">
          {loading ? (
            <Card className="p-10 text-sm text-muted-foreground text-center">
              Loading pipeline…
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7 gap-3">
              {STAGES.map((s, i) => (
                <div key={s.key} className="flex flex-col min-h-[200px]">
                  <div
                    className={`text-xs uppercase tracking-wider px-2 py-1.5 rounded-t-md border-b font-semibold flex items-center justify-between ${s.tint}`}
                  >
                    <span>{s.label}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {grouped[s.key]?.length || 0}
                    </Badge>
                  </div>
                  <div className="flex-1 space-y-2 p-2 bg-muted/20 rounded-b-md min-h-[120px]">
                    {(grouped[s.key] || []).length === 0 && (
                      <div className="text-[11px] text-muted-foreground italic px-1 py-3 text-center">
                        Empty
                      </div>
                    )}
                    {(grouped[s.key] || []).map((r) => {
                      const next = STAGES[Math.min(i + 1, STAGES.length - 1)];
                      const orgMeta = ORG_LOOKUP.get(r.org_type || "business");
                      const OrgIcon = orgMeta?.icon || Building2;
                      return (
                        <Card
                          key={r.id}
                          className="p-2.5 hover:shadow-sm cursor-pointer group"
                          onClick={() => openEdit(r)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm truncate flex items-center gap-1">
                                <OrgIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                {r.organization}
                              </div>
                              {r.contact_name && (
                                <div className="text-[11px] text-muted-foreground truncate">
                                  {r.contact_name}
                                </div>
                              )}
                            </div>
                            {isStale(r) && (
                              <span
                                className="shrink-0 text-[9px] uppercase tracking-wider text-rose-600 bg-rose-500/10 px-1 py-px rounded"
                                title="Not contacted in 14+ days"
                              >
                                stale
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                            {r.city && (
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="h-3 w-3" />
                                {r.city}
                              </span>
                            )}
                            {r.email && <Mail className="h-3 w-3" />}
                            {r.phone && <Phone className="h-3 w-3" />}
                            {r.website && <Globe className="h-3 w-3" />}
                          </div>
                          {r.est_value_cents > 0 && (
                            <div className="mt-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                              {money(r.est_value_cents)}
                            </div>
                          )}
                          {r.next_followup_at && (
                            <div
                              className={`mt-1 text-[10px] inline-flex items-center gap-1 ${
                                isFollowUpDue(r) ? "text-rose-600 font-semibold" : "text-muted-foreground"
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              Follow-up{" "}
                              {new Date(r.next_followup_at).toLocaleDateString()}
                            </div>
                          )}
                          <div className="mt-2 flex items-center justify-end opacity-0 group-hover:opacity-100 transition" onClick={(e) => e.stopPropagation()}>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5 text-[10px]"
                              onClick={() => touch(r)}
                              title="Mark contacted"
                            >
                              <Clock className="h-3 w-3" />
                            </Button>
                            {next.key !== s.key && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-1.5 text-[10px]"
                                onClick={() => moveStage(r, next.key)}
                                title={`Move to ${next.label}`}
                              >
                                <ChevronRight className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* All non-pipeline views share the table layout */}
        {(["table", ...VIEWS.map((v) => v.key)] as string[]).map((vk) => (
          <TabsContent key={vk} value={vk} className="mt-4">
            {vk !== "table" && (
              <div className="text-xs text-muted-foreground mb-2">
                {VIEWS.find((v) => v.key === vk)?.description}
              </div>
            )}
            <AdminDataTable
              rows={filteredForView}
              columns={columns}
              loading={loading}
              searchKeys={
                ["organization", "contact_name", "city", "category", "email"] as any
              }
              empty="No contacts match this view."
              actions={(r) => (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onClick={() => touch(r)} title="Mark contacted">
                    <Clock className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(r)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600"
                    onClick={() => remove(r)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
