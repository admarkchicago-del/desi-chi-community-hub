import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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
  Building2,
  ShieldCheck,
  Star,
  Crown,
  Newspaper,
  Video,
  Calendar,
  Briefcase,
  Tag,
  ShoppingBag,
  Image as ImageIcon,
  Layers,
  MapPin,
  Mail,
  Sparkles,
} from "lucide-react";

// ------------------------------------------------------------
// Catalog of supported package kinds
// ------------------------------------------------------------
const KIND_CATALOG: {
  kind: string;
  label: string;
  module: string;
  icon: any;
  defaultBilling: string;
  defaultDuration: number | null;
  defaultVisibility: string;
  defaultFeatures: string[];
}[] = [
  {
    kind: "free_listing",
    label: "Free business listing",
    module: "directory",
    icon: Building2,
    defaultBilling: "one_time",
    defaultDuration: null,
    defaultVisibility: "standard",
    defaultFeatures: ["Basic profile", "Map pin", "Reviews"],
  },
  {
    kind: "verified_listing",
    label: "Verified listing",
    module: "directory",
    icon: ShieldCheck,
    defaultBilling: "yearly",
    defaultDuration: 365,
    defaultVisibility: "standard",
    defaultFeatures: ["Verified badge", "Priority in search", "Owner reply to reviews"],
  },
  {
    kind: "featured_listing",
    label: "Featured listing",
    module: "directory",
    icon: Star,
    defaultBilling: "monthly",
    defaultDuration: 30,
    defaultVisibility: "featured",
    defaultFeatures: ["Top of category", "Hero image", "Featured badge"],
  },
  {
    kind: "premium_business",
    label: "Premium business profile",
    module: "directory",
    icon: Crown,
    defaultBilling: "yearly",
    defaultDuration: 365,
    defaultVisibility: "premium",
    defaultFeatures: [
      "Full media gallery",
      "Menu link",
      "Booking link",
      "Lead capture form",
      "Analytics",
    ],
  },
  {
    kind: "sponsored_article",
    label: "Sponsored article",
    module: "news",
    icon: Newspaper,
    defaultBilling: "one_time",
    defaultDuration: 30,
    defaultVisibility: "sponsored",
    defaultFeatures: ["Native article", "Author byline", "Newsletter mention"],
  },
  {
    kind: "sponsored_reel",
    label: "Sponsored reel",
    module: "reels",
    icon: Video,
    defaultBilling: "one_time",
    defaultDuration: 14,
    defaultVisibility: "sponsored",
    defaultFeatures: ["Top of feed", "Sponsored badge", "Click-out link"],
  },
  {
    kind: "event_promotion",
    label: "Event promotion",
    module: "events",
    icon: Calendar,
    defaultBilling: "one_time",
    defaultDuration: 30,
    defaultVisibility: "featured",
    defaultFeatures: ["Featured slot", "Newsletter mention", "Push notification"],
  },
  {
    kind: "job_posting",
    label: "Job posting",
    module: "jobs",
    icon: Briefcase,
    defaultBilling: "one_time",
    defaultDuration: 30,
    defaultVisibility: "standard",
    defaultFeatures: ["30-day post", "Search visibility", "Email applicants"],
  },
  {
    kind: "classified_boost",
    label: "Classified boost",
    module: "classifieds",
    icon: Tag,
    defaultBilling: "one_time",
    defaultDuration: 7,
    defaultVisibility: "featured",
    defaultFeatures: ["Top of category", "Boost badge", "Bumped daily"],
  },
  {
    kind: "marketplace_boost",
    label: "Marketplace boost",
    module: "marketplace",
    icon: ShoppingBag,
    defaultBilling: "one_time",
    defaultDuration: 7,
    defaultVisibility: "featured",
    defaultFeatures: ["Top placement", "Boost badge", "Featured row"],
  },
  {
    kind: "homepage_banner",
    label: "Homepage banner",
    module: "ads",
    icon: ImageIcon,
    defaultBilling: "monthly",
    defaultDuration: 30,
    defaultVisibility: "premium",
    defaultFeatures: ["Hero banner", "All cities", "Click tracking"],
  },
  {
    kind: "category_sponsorship",
    label: "Category sponsorship",
    module: "ads",
    icon: Layers,
    defaultBilling: "monthly",
    defaultDuration: 30,
    defaultVisibility: "sponsored",
    defaultFeatures: ["Exclusive category sponsor", "Logo in nav", "Category page banner"],
  },
  {
    kind: "city_sponsorship",
    label: "City sponsorship",
    module: "ads",
    icon: MapPin,
    defaultBilling: "monthly",
    defaultDuration: 30,
    defaultVisibility: "sponsored",
    defaultFeatures: ["Exclusive city sponsor", "City page banner", "Newsletter mention"],
  },
  {
    kind: "newsletter_sponsorship",
    label: "Newsletter sponsorship",
    module: "newsletter",
    icon: Mail,
    defaultBilling: "one_time",
    defaultDuration: 7,
    defaultVisibility: "sponsored",
    defaultFeatures: ["Top slot in newsletter", "150-word blurb", "Click tracking"],
  },
];

const KIND_LOOKUP = new Map(KIND_CATALOG.map((k) => [k.kind, k]));

const BILLING_TYPES = [
  { value: "one_time", label: "One-time" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
  { value: "recurring", label: "Recurring" },
];

const MODULES = [
  "directory",
  "deals",
  "jobs",
  "events",
  "news",
  "reels",
  "classifieds",
  "marketplace",
  "ads",
  "newsletter",
];

const VISIBILITY_LEVELS = [
  { value: "standard", label: "Standard", tone: "bg-muted text-muted-foreground" },
  { value: "featured", label: "Featured", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  { value: "sponsored", label: "Sponsored", tone: "bg-purple-500/15 text-purple-700 dark:text-purple-400" },
  { value: "premium", label: "Premium", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
];

const visibilityTone = (v: string) =>
  VISIBILITY_LEVELS.find((x) => x.value === v)?.tone || "bg-muted text-muted-foreground";

type Pkg = {
  id: string;
  kind: string;
  name: string;
  description?: string | null;
  price_cents: number;
  duration_days?: number | null;
  billing_type: string;
  module?: string | null;
  visibility_level: string;
  internal_notes?: string | null;
  features?: any;
  active: boolean;
  created_at?: string;
};

const emptyForm = (): Pkg => ({
  id: "",
  kind: KIND_CATALOG[0].kind,
  name: KIND_CATALOG[0].label,
  description: "",
  price_cents: 0,
  duration_days: KIND_CATALOG[0].defaultDuration,
  billing_type: KIND_CATALOG[0].defaultBilling,
  module: KIND_CATALOG[0].module,
  visibility_level: KIND_CATALOG[0].defaultVisibility,
  internal_notes: "",
  features: KIND_CATALOG[0].defaultFeatures,
  active: true,
});

const featuresAsList = (features: any): string[] => {
  if (!features) return [];
  if (Array.isArray(features)) return features.filter((f) => typeof f === "string");
  if (typeof features === "object" && Array.isArray(features.list)) return features.list;
  return [];
};

const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);

export default function AdminPackages() {
  const [rows, setRows] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [visFilter, setVisFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Pkg | null>(null);
  const [form, setForm] = useState<Pkg>(emptyForm());
  const [featuresText, setFeaturesText] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("packages")
      .select("id, kind, name, price_cents, duration_days, features, active, created_at, updated_at, description, billing_type, module, visibility_level")
      .order("created_at", { ascending: false });
    // internal_notes is staff-only and not readable through the table API
    const { data: notes } = await (supabase as any).rpc("admin_packages_internal");
    const noteMap = new Map<string, string | null>(
      ((notes as { id: string; internal_notes: string | null }[]) || []).map((n) => [n.id, n.internal_notes]),
    );
    setRows(((data as any[]) || []).map((r) => ({ ...r, internal_notes: noteMap.get(r.id) ?? null })));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  // Apply kind defaults when kind changes (only when creating)
  const onKindChange = (k: string) => {
    const meta = KIND_LOOKUP.get(k);
    if (!meta) return;
    setForm((f) => ({
      ...f,
      kind: k,
      ...(edit
        ? {}
        : {
            name: meta.label,
            module: meta.module,
            billing_type: meta.defaultBilling,
            duration_days: meta.defaultDuration,
            visibility_level: meta.defaultVisibility,
            features: meta.defaultFeatures,
          }),
    }));
    if (!edit) setFeaturesText(meta.defaultFeatures.join("\n"));
  };

  const openCreate = (kind?: string) => {
    setEdit(null);
    const base = emptyForm();
    if (kind) {
      const meta = KIND_LOOKUP.get(kind);
      if (meta) {
        base.kind = meta.kind;
        base.name = meta.label;
        base.module = meta.module;
        base.billing_type = meta.defaultBilling;
        base.duration_days = meta.defaultDuration;
        base.visibility_level = meta.defaultVisibility;
        base.features = meta.defaultFeatures;
      }
    }
    setForm(base);
    setFeaturesText(featuresAsList(base.features).join("\n"));
    setOpen(true);
  };

  const openEdit = (r: Pkg) => {
    setEdit(r);
    setForm({ ...r });
    setFeaturesText(featuresAsList(r.features).join("\n"));
    setOpen(true);
  };

  const submit = async () => {
    const features = featuresText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: any = {
      kind: form.kind,
      name: form.name,
      description: form.description || null,
      price_cents: Number(form.price_cents) || 0,
      duration_days: form.duration_days ? Number(form.duration_days) : null,
      billing_type: form.billing_type,
      module: form.module || null,
      visibility_level: form.visibility_level,
      internal_notes: form.internal_notes || null,
      features,
      active: !!form.active,
    };

    const { error } = edit
      ? await supabase.from("packages").update(payload).eq("id", edit.id!)
      : await supabase.from("packages").insert(payload);
    if (error) return toast.error(error.message);
    await logAudit({
      action: edit ? "updated" : "created",
      module: "packages",
      record_table: "packages",
      record_id: edit?.id,
      diff: payload,
    });
    setOpen(false);
    toast.success(edit ? "Package updated" : "Package created");
    load();
  };

  const toggleActive = async (r: Pkg) => {
    const { error } = await supabase
      .from("packages")
      .update({ active: !r.active } as any)
      .eq("id", r.id!);
    if (error) return toast.error(error.message);
    await logAudit({
      action: r.active ? "archived" : "activated",
      module: "packages",
      record_table: "packages",
      record_id: r.id,
    });
    load();
  };

  const remove = async (r: Pkg) => {
    if (!confirm(`Delete "${r.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("packages").delete().eq("id", r.id!);
    if (error) return toast.error(error.message);
    await logAudit({
      action: "deleted",
      module: "packages",
      record_table: "packages",
      record_id: r.id,
    });
    setRows((p) => p.filter((x) => x.id !== r.id));
  };

  // ----- Filtered + stats -----
  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (activeFilter === "active" && !r.active) return false;
      if (activeFilter === "archived" && r.active) return false;
      if (moduleFilter !== "all" && r.module !== moduleFilter) return false;
      if (visFilter !== "all" && r.visibility_level !== visFilter) return false;
      return true;
    });
  }, [rows, activeFilter, moduleFilter, visFilter]);

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.active);
    return {
      total: rows.length,
      active: active.length,
      archived: rows.length - active.length,
      avg: active.length
        ? Math.round(active.reduce((s, r) => s + (r.price_cents || 0), 0) / active.length / 100)
        : 0,
      kinds: new Set(rows.map((r) => r.kind)).size,
    };
  }, [rows]);

  // Missing kinds — quick-add chips
  const missingKinds = KIND_CATALOG.filter(
    (k) => !rows.some((r) => r.kind === k.kind),
  );

  const columns: Column<Pkg>[] = [
    {
      key: "name",
      label: "Package",
      render: (r) => {
        const meta = KIND_LOOKUP.get(r.kind);
        const Icon = meta?.icon || Sparkles;
        return (
          <div className="flex items-start gap-2">
            <Icon className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <div className="font-medium truncate">{r.name}</div>
              {r.description && (
                <div className="text-[11px] text-muted-foreground line-clamp-1">{r.description}</div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "module",
      label: "Module",
      render: (r) =>
        r.module ? (
          <Badge variant="outline" className="capitalize">
            {r.module}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "kind",
      label: "Kind",
      render: (r) => (
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {r.kind?.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "visibility_level",
      label: "Visibility",
      render: (r) => (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${visibilityTone(r.visibility_level)}`}
        >
          {r.visibility_level}
        </span>
      ),
    },
    {
      key: "price_cents",
      label: "Price",
      render: (r) => <span className="font-mono">{money(r.price_cents)}</span>,
    },
    {
      key: "billing_type",
      label: "Billing",
      render: (r) => (
        <span className="text-xs capitalize">{(r.billing_type || "one_time").replace(/_/g, " ")}</span>
      ),
    },
    {
      key: "duration_days",
      label: "Duration",
      render: (r) =>
        r.duration_days ? (
          `${r.duration_days}d`
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "features",
      label: "Features",
      render: (r) => {
        const list = featuresAsList(r.features);
        if (!list.length) return <span className="text-muted-foreground text-xs">—</span>;
        return (
          <span className="text-xs text-muted-foreground">
            {list.length} {list.length === 1 ? "feature" : "features"}
          </span>
        );
      },
    },
    {
      key: "active",
      label: "Status",
      render: (r) => (
        <Badge variant={r.active ? "default" : "secondary"}>
          {r.active ? "Active" : "Archived"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Package & Pricing Manager</h1>
          <p className="text-sm text-muted-foreground">
            Listing, featured, sponsored, ad, and promotion packages across every module.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="hero" size="sm" onClick={() => openCreate()}>
              <Plus className="h-4 w-4" /> New package
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{edit ? "Edit package" : "New package"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Kind</Label>
                  <Select value={form.kind} onValueChange={onKindChange}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {KIND_CATALOG.map((k) => (
                        <SelectItem key={k.kind} value={k.kind}>
                          {k.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Module</Label>
                  <Select
                    value={form.module || ""}
                    onValueChange={(v) => setForm({ ...form, module: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select module" />
                    </SelectTrigger>
                    <SelectContent>
                      {MODULES.map((m) => (
                        <SelectItem key={m} value={m} className="capitalize">
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Package name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1"
                  placeholder="e.g. Premium business profile"
                />
              </div>

              <div>
                <Label className="text-xs">Description (customer-facing)</Label>
                <Textarea
                  value={form.description || ""}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 min-h-[60px]"
                  placeholder="Short marketing description shown on pricing page"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Price (USD)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={(form.price_cents || 0) / 100}
                    onChange={(e) =>
                      setForm({ ...form, price_cents: Math.round(+e.target.value * 100) })
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Billing</Label>
                  <Select
                    value={form.billing_type}
                    onValueChange={(v) => setForm({ ...form, billing_type: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BILLING_TYPES.map((b) => (
                        <SelectItem key={b.value} value={b.value}>
                          {b.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Duration (days)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.duration_days ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        duration_days: e.target.value === "" ? null : +e.target.value,
                      })
                    }
                    className="mt-1"
                    placeholder="∞"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs">Visibility level</Label>
                <Select
                  value={form.visibility_level}
                  onValueChange={(v) => setForm({ ...form, visibility_level: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_LEVELS.map((v) => (
                      <SelectItem key={v.value} value={v.value}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">Included features (one per line)</Label>
                <Textarea
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  className="mt-1 min-h-[100px] font-mono text-xs"
                  placeholder={"Top of category\nFeatured badge\nNewsletter mention"}
                />
              </div>

              <div>
                <Label className="text-xs flex items-center gap-1">
                  Internal notes <Badge variant="outline" className="text-[10px]">Admins only</Badge>
                </Label>
                <Textarea
                  value={form.internal_notes || ""}
                  onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
                  className="mt-1 min-h-[60px]"
                  placeholder="Sales notes, margin, target customer, expiration plans…"
                />
              </div>

              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <div>
                  <Label className="text-xs">Active</Label>
                  <div className="text-[11px] text-muted-foreground">
                    Active packages are offered to customers on the pricing page.
                  </div>
                </div>
                <Switch
                  checked={!!form.active}
                  onCheckedChange={(v) => setForm({ ...form, active: v })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="hero" onClick={submit}>
                {edit ? "Save changes" : "Create package"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
        {[
          { label: "Total", value: stats.total },
          { label: "Active", value: stats.active },
          { label: "Archived", value: stats.archived },
          { label: "Distinct kinds", value: `${stats.kinds}/${KIND_CATALOG.length}` },
          { label: "Avg active price", value: `$${stats.avg}` },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className="mt-1 text-2xl font-semibold">{s.value}</div>
          </Card>
        ))}
      </div>

      {/* Missing kinds quick-add */}
      {missingKinds.length > 0 && (
        <Card className="p-4 border-dashed">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
            Catalog gaps — {missingKinds.length} package {missingKinds.length === 1 ? "kind" : "kinds"} not yet defined
          </div>
          <div className="flex flex-wrap gap-2">
            {missingKinds.map((k) => {
              const Icon = k.icon;
              return (
                <Button
                  key={k.kind}
                  size="sm"
                  variant="outline"
                  onClick={() => openCreate(k.kind)}
                  className="h-8"
                >
                  <Icon className="h-3.5 w-3.5 mr-1.5" />
                  {k.label}
                  <Plus className="h-3 w-3 ml-1.5 text-muted-foreground" />
                </Button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={activeFilter} onValueChange={setActiveFilter}>
          <SelectTrigger className="w-36 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All packages</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="w-44 h-9">
            <SelectValue placeholder="Module" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All modules</SelectItem>
            {MODULES.map((m) => (
              <SelectItem key={m} value={m} className="capitalize">
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={visFilter} onValueChange={setVisFilter}>
          <SelectTrigger className="w-40 h-9">
            <SelectValue placeholder="Visibility" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All visibility</SelectItem>
            {VISIBILITY_LEVELS.map((v) => (
              <SelectItem key={v.value} value={v.value}>
                {v.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AdminDataTable
        rows={filtered}
        columns={columns}
        loading={loading}
        searchKeys={["name", "kind", "description", "internal_notes", "module"] as any}
        empty="No packages match the current filters."
        exportName="packages"
        actions={(r) => (
          <div className="flex justify-end gap-1 items-center">
            <Switch checked={!!r.active} onCheckedChange={() => toggleActive(r)} />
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
    </div>
  );
}
