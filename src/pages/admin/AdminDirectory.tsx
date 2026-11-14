import { useEffect, useMemo, useState } from "react";
import ModuleManager from "@/components/admin/ModuleManager";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "react-router-dom";
import { ExternalLink, UserPlus, Star, StarOff, BadgeCheck, ShieldCheck, Package, XCircle, CalendarClock, StickyNote, MapPin } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import SalesNotesPanel from "@/components/admin/SalesNotesPanel";
import { LISTING_STATUSES } from "@/lib/directory/status";
import BusinessCommercialPanel from "@/components/admin/directory/BusinessCommercialPanel";
import DirectoryImages from '@/components/media/DirectoryImages';
import { directoryStatusError } from '@/lib/media/directoryImages';


type Biz = Record<string, any>;

const COMPLETENESS_FIELDS: { key: string; label: string; weight: number; check?: (r: Biz) => boolean }[] = [
  { key: "name", label: "Name", weight: 1 },
  { key: "category", label: "Category", weight: 1 },
  { key: "subcategory", label: "Subcategory", weight: 1 },
  { key: "description", label: "Description", weight: 1, check: (r) => (r.description || "").length >= 40 },
  { key: "address", label: "Address", weight: 1 },
  { key: "city", label: "City", weight: 1 },
  { key: "neighborhood", label: "Neighborhood", weight: 1 },
  { key: "phone", label: "Phone", weight: 1 },
  { key: "email", label: "Email", weight: 1 },
  { key: "website", label: "Website", weight: 1 },
  { key: "logo", label: "Logo", weight: 1 },
  { key: "cover_image", label: "Cover image", weight: 1 },
  { key: "gallery", label: "Gallery photos", weight: 1, check: (r) => Array.isArray(r.gallery) && r.gallery.length > 0 },
  { key: "hours", label: "Hours", weight: 1, check: (r) => r.hours && Object.keys(r.hours || {}).length > 0 },
  { key: "social_links", label: "Social links", weight: 1, check: (r) => r.social_links && Object.keys(r.social_links || {}).length > 0 },
];

const completeness = (r: Biz) => {
  const total = COMPLETENESS_FIELDS.reduce((a, f) => a + f.weight, 0);
  const got = COMPLETENESS_FIELDS.reduce((a, f) => {
    const ok = f.check ? f.check(r) : !!r[f.key];
    return a + (ok ? f.weight : 0);
  }, 0);
  return Math.round((got / total) * 100);
};

const dupKey = (r: Biz) =>
  `${(r.name || "").toLowerCase().replace(/[^a-z0-9]/g, "")}|${(r.city || "").toLowerCase()}`;

function RelatedCounts({ businessId }: { businessId: string }) {
  const [c, setC] = useState<{ deals: number; events: number; jobs: number } | null>(null);
  useEffect(() => {
    (async () => {
      const [d, e, j] = await Promise.all([
        supabase.from("deals").select("id", { count: "exact", head: true }).eq("business_id", businessId),
        supabase.from("events").select("id", { count: "exact", head: true }).eq("business_id", businessId),
        supabase.from("jobs" as any).select("id", { count: "exact", head: true }).eq("business_id", businessId as any),
      ]);
      setC({ deals: d.count || 0, events: e.count || 0, jobs: (j as any).count || 0 });
    })();
  }, [businessId]);
  if (!c) return <span className="text-muted-foreground text-xs">Loading…</span>;
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      <Link to={`/admin/deals?business=${businessId}`} className="px-2 py-1 rounded-md bg-muted hover:bg-muted/70 inline-flex items-center gap-1">Deals: <strong>{c.deals}</strong> <ExternalLink className="h-3 w-3" /></Link>
      <Link to={`/admin/events?business=${businessId}`} className="px-2 py-1 rounded-md bg-muted hover:bg-muted/70 inline-flex items-center gap-1">Events: <strong>{c.events}</strong> <ExternalLink className="h-3 w-3" /></Link>
      <Link to={`/admin/jobs?business=${businessId}`} className="px-2 py-1 rounded-md bg-muted hover:bg-muted/70 inline-flex items-center gap-1">Jobs: <strong>{c.jobs}</strong> <ExternalLink className="h-3 w-3" /></Link>
    </div>
  );
}

export default function AdminDirectory() {
  const [dupIndex, setDupIndex] = useState<Map<string, number>>(new Map());
  const [claimedMap, setClaimedMap] = useState<Map<string, any>>(new Map());
  const [ownerNames, setOwnerNames] = useState<Map<string, string>>(new Map());

  // Bulk dialog state
  const [ownerDlg, setOwnerDlg] = useState<{ ids: string[]; reload: () => Promise<void> } | null>(null);
  const [ownerInput, setOwnerInput] = useState("");
  const [planDlg, setPlanDlg] = useState<{ ids: string[]; reload: () => Promise<void> } | null>(null);
  const [planValue, setPlanValue] = useState<"free" | "featured" | "premium">("premium");
  const [planExpires, setPlanExpires] = useState<string>("");
  const [notesDlg, setNotesDlg] = useState<{ row: any; reload: () => Promise<void> } | null>(null);
  const [notesValue, setNotesValue] = useState("");
  const [imageListing, setImageListing] = useState<Biz | null>(null);
  const [reloadKey,setReloadKey]=useState(0);

  const bulkUpdate = async (ids: string[], patch: Record<string, any>, action: string, listings?: Biz[]): Promise<void> => {
    if (ids.length === 0) return;
    const { error } = await supabase.from("businesses").update(patch as any).in("id", ids);
    if (error) {
      const first = listings?.[0];
      toast.error(directoryStatusError(listings?.map(r => r.name).join(', ') || 'Selected listings', error.message),
        first && /media/i.test(error.message) ? { action: { label: 'Review images', onClick: () => setImageListing(first) } } : undefined);
      return;
    }
    await Promise.all(
      ids.map((id) => logAudit({ action, module: "directory", record_table: "businesses", record_id: id, diff: patch }))
    );
    toast.success(`Updated ${ids.length} business${ids.length === 1 ? "" : "es"}`);
  };

  const submitOwner = async () => {
    if (!ownerDlg) return;
    const v = ownerInput.trim();
    if (!v) return toast.error("Enter a user UUID");
    // Naive UUID check
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
      return toast.error("Must be a valid user UUID");
    }
    await bulkUpdate(ownerDlg.ids, { owner_id: v }, "owner_assigned");
    await ownerDlg.reload();
    setOwnerDlg(null);
    setOwnerInput("");
  };

  // Plan assignment is server-controlled: the RPC validates authority, records
  // plan history and writes the audit entry. The browser never updates the
  // protected commercial columns directly.
  const submitPlan = async () => {
    if (!planDlg) return;
    const expires = planExpires ? new Date(planExpires).toISOString() : null;
    let failed = 0;
    for (const id of planDlg.ids) {
      const { error } = await (supabase as any).rpc("admin_set_business_plan", {
        _business_id: id, _plan: planValue, _expires_at: expires, _reason: "Assigned from Directory admin",
      });
      if (error) failed += 1;
    }
    if (failed) toast.error(`${failed} listing(s) could not be updated — check your permissions.`);
    else toast.success(`Plan set to ${planValue} for ${planDlg.ids.length} listing(s)`);
    await planDlg.reload();
    setPlanDlg(null);
    setPlanExpires("");
  };

  const setFeatured = async (ids: string[], featured: boolean, reload: () => Promise<void>) => {
    let failed = 0;
    for (const id of ids) {
      const { error } = await (supabase as any).rpc("admin_set_business_featured", {
        _business_id: id, _featured: featured, _ends_at: null,
        _reason: featured ? "Featured from Directory admin" : "Unfeatured from Directory admin", _source: "admin",
      });
      if (error) failed += 1;
    }
    if (failed) toast.error(`${failed} listing(s) could not be updated — check your permissions.`);
    else toast.success(featured ? "Featured" : "Featured removed");
    await reload();
  };

  const submitNotes = async () => {
    if (!notesDlg) return;
    const { error } = await supabase
      .from("businesses")
      .update({ sales_notes: notesValue } as any)
      .eq("id", notesDlg.row.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: "sales_notes_updated", module: "directory", record_table: "businesses", record_id: notesDlg.row.id });
    toast.success("Sales notes saved");
    await notesDlg.reload();
    setNotesDlg(null);
  };

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("businesses").select("id, name, city, owner_id");
      const map = new Map<string, number>();
      (data || []).forEach((r: any) => {
        const k = dupKey(r);
        map.set(k, (map.get(k) || 0) + 1);
      });
      setDupIndex(map);
      const { data: claims } = await supabase
        .from("business_claims")
        .select("business_id, user_id, status, created_at, reviewed_at")
        .in("status", ["approved", "pending"]);
      const cm = new Map<string, any>();
      (claims || []).forEach((c: any) => { cm.set(c.business_id, c); });
      setClaimedMap(cm);
      const ownerIds = Array.from(new Set([
        ...(claims || []).map((c: any) => c.user_id),
        ...((data || []) as any[]).map((r: any) => r.owner_id),
      ].filter(Boolean)));
      if (ownerIds.length) {
        const { data: profs } = await supabase.from("profiles").select("user_id, display_name").in("user_id", ownerIds);
        setOwnerNames(new Map(((profs as any[]) || []).map((p) => [p.user_id, p.display_name || "Member"])));
      }

    })();
  }, []);

  return (
    <>
    <ModuleManager
      key={reloadKey}
      config={{
        bulkActions: (reload) => [
          {
            label: "Assign owner",
            icon: <UserPlus className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { setOwnerDlg({ ids: rows.map((r) => r.id), reload }); },
          },
          {
            label: "Approve",
            icon: <BadgeCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { status: "approved" }, "status:approved", rows); await reload(); },
          },
          {
            label: "Publish",
            icon: <ShieldCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { status: "published" }, "status:published", rows); await reload(); },
          },
          {
            label: "Suspend",
            variant: "outline",
            icon: <XCircle className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { status: "suspended" }, "status:suspended"); await reload(); },
          },
          {
            label: "Restore",
            variant: "outline",
            icon: <BadgeCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { status: "published" }, "status:restored", rows); await reload(); },
          },
          {
            // Verification is a trust attribute, never a publishing status.
            label: "Mark verified",
            icon: <ShieldCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { verified: true }, "verified"); await reload(); },
          },
          {
            label: "Unverify",
            variant: "outline",
            icon: <ShieldCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { verified: false }, "unverified"); await reload(); },
          },

          {
            // Ownership can no longer be granted in bulk: each claim needs a
            // verified decision, so this hands off to the claim queue.
            label: "Review claims",
            icon: <BadgeCheck className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              const name = rows[0]?.name ? `?q=${encodeURIComponent(rows[0].name)}` : "";
              window.location.href = `/admin/claims${name}`;
            },
          },
          {
            label: "Set package",
            icon: <Package className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { setPlanDlg({ ids: rows.map((r) => r.id), reload }); },
          },
          {
            label: "Feature",
            icon: <Star className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await setFeatured(rows.map((r) => r.id), true, reload); },
          },
          {
            label: "Unfeature",
            icon: <StarOff className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await setFeatured(rows.map((r) => r.id), false, reload); },
          },
          {
            label: "Archive",
            variant: "outline",
            icon: <XCircle className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => { await bulkUpdate(rows.map((r) => r.id), { status: "archived" }, "status:archived"); await reload(); },
          },
          {
            label: "Geocode addresses",
            variant: "outline",
            icon: <MapPin className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              const { data, error } = await supabase.functions.invoke("geocode-businesses", {
                body: { businessIds: rows.map((r) => r.id) },
              });
              if (error) { toast.error(error.message); return; }
              const r = data as { geocoded: number; skipped: number; processed: number };
              toast.success(`Geocoded ${r.geocoded} of ${r.processed} (${r.skipped} need better addresses)`);
              await reload();
            },
          },
        ],

        table: "businesses",
        setStatusOverride: async (row, status) => {
          const validStatus = LISTING_STATUSES.find(s => s === status);
          if (!validStatus) throw new Error('Unknown listing status');
          const { error } = await supabase.from('businesses').update({ status: validStatus }).eq('id', row.id);
          if (error) {
            if (/media/i.test(error.message)) setImageListing(row);
            throw new Error(directoryStatusError(row.name, error.message));
          }
          await logAudit({ action: `status:${status}`, module: 'directory', record_table: 'businesses', record_id: row.id, diff: { status } });
        },
        module: "directory",
        title: "Directory",
        description: "Manage business listings, claims, verification, packages and quality.",
        selectFields:
          "id, name, slug, status, city, neighborhood, state, address, category, subcategory, phone, email, website, logo, cover_image, gallery, hours, social_links, tags, plan, plan_expires_at, verified, featured, owner_id, rating, reviews_count, description, created_at, updated_at",
        titleKey: "name",
        searchKeys: ["name", "city", "category", "phone", "email"],
        orderBy: { column: "created_at" },
        statuses: [...LISTING_STATUSES],
        featureColumn: "featured",
        publicPath: (r) => (r.slug ? `/directory/${r.slug}` : null),
        extraColumns: [
          { key: '_images', label: 'Images', render: r => <Button variant="outline" size="sm" onClick={e => { e.stopPropagation(); setImageListing(r); }}>Review images</Button> },
          {
            key: "_complete",
            label: "Complete",
            render: (r) => {
              const v = completeness(r);
              const tone = v >= 80 ? "text-emerald-600" : v >= 50 ? "text-amber-600" : "text-rose-600";
              return (
                <div className="w-28">
                  <div className={`text-xs font-semibold ${tone}`}>{v}%</div>
                  <Progress value={v} className="h-1.5 mt-1" />
                </div>
              );
            },
          },
          { key: "city", label: "City", render: (r) => r.city || "—" },
          { key: "category", label: "Category", render: (r) => r.category || "—" },
          {
            key: "_claim",
            label: "Claim",
            render: (r) => {
              const cl = claimedMap.get(r.id);
              if (r.owner_id) {
                return (
                  <div className="space-y-0.5">
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Claimed</Badge>
                    <div className="text-[11px] text-muted-foreground leading-tight">
                      <div>{ownerNames.get(r.owner_id) || "Owner account"}</div>
                      {cl?.created_at && <div>Claimed {new Date(cl.reviewed_at || cl.created_at).toLocaleDateString()}</div>}
                      {r.updated_at && <div>Updated {new Date(r.updated_at).toLocaleDateString()}</div>}
                    </div>
                  </div>
                );
              }
              if (cl?.status === "pending") return (
                <div className="space-y-0.5">
                  <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">Pending</Badge>
                  <div className="text-[11px] text-muted-foreground leading-tight">
                    {ownerNames.get(cl.user_id) || "Claimant"} · {new Date(cl.created_at).toLocaleDateString()}
                  </div>
                </div>
              );
              return <Badge variant="outline">Unclaimed</Badge>;
            },
          },
          {
            key: "_verified",
            label: "Verified",
            render: (r) => r.verified
              ? <Badge variant="secondary" className="bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300"><ShieldCheck className="h-3 w-3 mr-1" />Verified</Badge>
              : <span className="text-xs text-muted-foreground">—</span>,
          },
          {
            key: "plan",
            label: "Package",
            render: (r) => {
              if (!r.plan || r.plan === "free") return <span className="text-xs text-muted-foreground">Free</span>;
              const exp = r.plan_expires_at ? new Date(r.plan_expires_at) : null;
              const expired = exp && exp.getTime() < Date.now();
              return (
                <div className="flex flex-col gap-0.5">
                  <Badge className={`capitalize ${expired ? "bg-rose-500 hover:bg-rose-500" : ""}`}>{r.plan}{expired ? " · expired" : ""}</Badge>
                  {exp && <span className="text-[10px] text-muted-foreground">{expired ? "Expired" : "Until"} {exp.toLocaleDateString()}</span>}
                </div>
              );
            },
          },
        ],
        detailFields: [
          { label: "Completeness", render: (r) => {
            const v = completeness(r);
            const missing = COMPLETENESS_FIELDS.filter((f) => !(f.check ? f.check(r) : !!r[f.key])).map((f) => f.label);
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{v}%</span>
                  <span className="text-xs text-muted-foreground">{COMPLETENESS_FIELDS.length - missing.length}/{COMPLETENESS_FIELDS.length} fields</span>
                </div>
                <Progress value={v} className="h-1.5" />
                {missing.length > 0 && <div className="text-xs text-muted-foreground">Missing: {missing.join(", ")}</div>}
              </div>
            );
          }},
          { label: "Claim", render: (r) => {
            if (r.owner_id) return <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">Claimed · owner {String(r.owner_id).slice(0, 8)}</Badge>;
            const cl = claimedMap.get(r.id);
            if (cl?.status === "pending") return <Badge variant="secondary" className="bg-amber-100 text-amber-700">Claim pending</Badge>;
            return <Badge variant="outline">Unclaimed</Badge>;
          }},
          { label: "Verified", render: (r) => r.verified
            ? <Badge variant="secondary" className="bg-sky-100 text-sky-700"><ShieldCheck className="h-3 w-3 mr-1" />Verified</Badge>
            : <span className="text-muted-foreground">Not verified</span> },
          { label: "Package", render: (r) => {
            const exp = r.plan_expires_at ? new Date(r.plan_expires_at) : null;
            const expired = exp && exp.getTime() < Date.now();
            return (
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={`capitalize ${expired ? "bg-rose-500 hover:bg-rose-500" : ""}`}>{r.plan || "free"}{expired ? " · expired" : ""}</Badge>
                {r.featured && <Badge className="bg-amber-500 hover:bg-amber-500">Featured</Badge>}
                {exp ? (
                  <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <CalendarClock className="h-3 w-3" />{expired ? "Expired" : "Expires"} {exp.toLocaleDateString()}
                  </span>
                ) : (
                  r.plan && r.plan !== "free" && <span className="text-xs text-muted-foreground">No expiration set</span>
                )}
              </div>
            );
          }},
          { label: "Commercial", render: (r) => <BusinessCommercialPanel businessId={r.id} /> },
          { label: "Slug", render: (r) => <code className="text-xs">{r.slug}</code> },
          { label: "Category", render: (r) => [r.category, r.subcategory].filter(Boolean).join(" · ") || "—" },
          { label: "Location", render: (r) => [r.address, r.neighborhood, r.city, r.state].filter(Boolean).join(", ") || "—" },
          { label: "Phone", render: (r) => r.phone || "—" },
          { label: "Email", render: (r) => r.email || "—" },
          { label: "Website", render: (r) => r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="text-primary underline break-all">{r.website}</a> : "—" },
          { label: "Images", render: (r) => <Button variant="outline" onClick={() => setImageListing(r)}>Review images</Button> },
          { label: "Photos", render: (r) => Array.isArray(r.gallery) && r.gallery.length > 0
            ? <span>{r.gallery.length} image{r.gallery.length === 1 ? "" : "s"}</span>
            : <span className="text-muted-foreground">None</span> },
          { label: "Hours", render: (r) => r.hours && Object.keys(r.hours).length > 0
            ? <span>{Object.keys(r.hours).length} days configured</span>
            : <span className="text-muted-foreground">Not set</span> },
          { label: "Menu link", render: (r) => {
            const menu = r.social_links?.menu || r.tags?.find?.((t: string) => t?.startsWith?.("menu:"))?.slice(5);
            return menu ? <a href={menu} className="text-primary underline" target="_blank" rel="noreferrer">Open</a> : <span className="text-muted-foreground">—</span>;
          }},
          { label: "Social", render: (r) => {
            const s = r.social_links || {};
            const entries = Object.entries(s).filter(([, v]) => !!v);
            if (entries.length === 0) return <span className="text-muted-foreground">—</span>;
            return <div className="flex flex-wrap gap-1.5">{entries.map(([k, v]) => (
              <a key={k} href={String(v)} target="_blank" rel="noreferrer" className="text-xs px-2 py-0.5 rounded bg-muted hover:bg-muted/70 capitalize">{k}</a>
            ))}</div>;
          }},
          { label: "Rating", render: (r) => r.rating ? `${Number(r.rating).toFixed(1)} ★ (${r.reviews_count || 0})` : "—" },
          { label: "Related", render: (r) => <RelatedCounts businessId={r.id} /> },
          { label: "Sales notes", render: (r) => <SalesNotesPanel businessId={r.id} /> },
          { label: "Created", render: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
          { label: "Updated", render: (r) => r.updated_at ? new Date(r.updated_at).toLocaleString() : "—" },
        ],
        qualityChecks: (r) => {
          const i: { label: string; severity?: "warn" | "error" }[] = [];
          if (!r.phone) i.push({ label: "Missing phone", severity: "error" });
          if (!r.address) i.push({ label: "Missing address", severity: "error" });
          if (!r.category) i.push({ label: "Missing category", severity: "error" });
          if (!Array.isArray(r.gallery) || r.gallery.length === 0) i.push({ label: "No photos" });
          if (!r.logo) i.push({ label: "No logo" });
          if (!r.city) i.push({ label: "Missing city" });
          if (!r.email && !r.website) i.push({ label: "No email or website" });
          if (!r.hours || Object.keys(r.hours || {}).length === 0) i.push({ label: "Hours not set" });
          if (r.plan && r.plan !== "free" && r.plan_expires_at && new Date(r.plan_expires_at).getTime() < Date.now()) {
            i.push({ label: "Expired package", severity: "error" });
          }
          const k = dupKey(r);
          if ((dupIndex.get(k) || 0) > 1) i.push({ label: "Duplicate possible (same name + city)", severity: "warn" });
          return i;
        },
      }}
    />

    <Dialog open={!!imageListing} onOpenChange={v => { if (!v) setImageListing(null); }}>
      <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Review images — {imageListing?.name}</DialogTitle><DialogDescription>Image review only. Listing approval and publication remain separate.</DialogDescription></DialogHeader>
        {imageListing && <DirectoryImages key={imageListing.id} listing={{ id: imageListing.id, name: imageListing.name, logo: imageListing.logo, cover_image: imageListing.cover_image }} staff onReviewed={()=>setReloadKey(k=>k+1)} />}
        <DialogFooter><Button variant="outline" onClick={() => setImageListing(null)}>Return to listing</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={!!ownerDlg} onOpenChange={(v) => !v && setOwnerDlg(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign owner</DialogTitle>
          <DialogDescription>
            Set the owner for {ownerDlg?.ids.length || 0} business{(ownerDlg?.ids.length || 0) === 1 ? "" : "es"}. Paste the user UUID (from Users admin).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="owner-uuid" className="text-xs">User UUID</Label>
          <Input id="owner-uuid" value={ownerInput} onChange={(e) => setOwnerInput(e.target.value)} placeholder="00000000-0000-0000-0000-000000000000" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOwnerDlg(null)}>Cancel</Button>
          <Button onClick={submitOwner}>Assign</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={!!planDlg} onOpenChange={(v) => !v && setPlanDlg(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set paid package</DialogTitle>
          <DialogDescription>
            Apply a package to {planDlg?.ids.length || 0} business{(planDlg?.ids.length || 0) === 1 ? "" : "es"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-xs">Plan</Label>
            <Select value={planValue} onValueChange={(v) => setPlanValue(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="featured">Featured</SelectItem>
                <SelectItem value="premium">Premium</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Expiration date (optional)</Label>
            <Input type="date" value={planExpires} onChange={(e) => setPlanExpires(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setPlanDlg(null)}>Cancel</Button>
          <Button onClick={submitPlan}>Apply</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={!!notesDlg} onOpenChange={(v) => !v && setNotesDlg(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Internal sales notes</DialogTitle>
          <DialogDescription>
            Private notes for the sales team — not shown to the business or public.
          </DialogDescription>
        </DialogHeader>
        <Textarea rows={6} value={notesValue} onChange={(e) => setNotesValue(e.target.value)} placeholder="Last contacted, key contact, deal terms, follow-ups..." />
        <DialogFooter>
          <Button variant="ghost" onClick={() => setNotesDlg(null)}>Cancel</Button>
          <Button onClick={submitNotes}>Save notes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
