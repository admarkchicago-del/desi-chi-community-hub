import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ModuleManager from "@/components/admin/ModuleManager";
import PendingApprovalQueue from "@/components/admin/PendingApprovalQueue";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { addMonths, endOfMonth, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, endOfWeek, addDays, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, MapPin, Users, Building2, Star, Calendar as CalIcon, ExternalLink, Repeat, Video, Ticket, Megaphone, Clock, Archive } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";

type Ev = Record<string, any>;

const isValidUrl = (s?: string | null) => {
  if (!s) return false;
  try { const u = new URL(s); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; }
};

function CalendarView({ events }: { events: Ev[] }) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    const arr: Date[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) arr.push(d);
    return arr;
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<string, Ev[]>();
    events.forEach((e) => {
      if (!e.starts_at) return;
      const k = format(parseISO(e.starts_at), "yyyy-MM-dd");
      const arr = map.get(k) || [];
      arr.push(e);
      map.set(k, arr);
    });
    return map;
  }, [events]);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" onClick={() => setCursor((c) => addMonths(c, -1))}><ChevronLeft className="h-4 w-4" /></Button>
          <h3 className="font-semibold text-base min-w-[160px] text-center">{format(cursor, "MMMM yyyy")}</h3>
          <Button size="icon" variant="ghost" onClick={() => setCursor((c) => addMonths(c, 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <Button size="sm" variant="outline" onClick={() => setCursor(startOfMonth(new Date()))}>Today</Button>
      </div>
      <div className="grid grid-cols-7 text-[11px] uppercase tracking-wider text-muted-foreground border-b pb-1">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="px-2 py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border/40 mt-1">
        {days.map((d) => {
          const k = format(d, "yyyy-MM-dd");
          const list = byDay.get(k) || [];
          const out = !isSameMonth(d, cursor);
          const today = isSameDay(d, new Date());
          return (
            <div key={k} className={`bg-card min-h-[96px] p-1.5 ${out ? "opacity-40" : ""}`}>
              <div className={`text-xs font-medium mb-1 ${today ? "text-primary" : ""}`}>{format(d, "d")}</div>
              <div className="space-y-0.5">
                {list.slice(0, 3).map((e) => (
                  <Link key={e.id} to={e.slug ? `/events/${e.slug}` : "#"} target="_blank"
                    className={`block text-[11px] truncate rounded px-1 py-0.5 ${e.is_featured ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200" : "bg-primary/10 text-primary"}`}
                    title={e.title}>
                    {format(parseISO(e.starts_at), "HH:mm")} {e.title}
                  </Link>
                ))}
                {list.length > 3 && <div className="text-[10px] text-muted-foreground px-1">+{list.length - 3} more</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function AdminEvents() {
  const [tab, setTab] = useState("list");
  const [events, setEvents] = useState<Ev[]>([]);
  const [orgs, setOrgs] = useState<Map<string, any>>(new Map());
  const [venues, setVenues] = useState<Map<string, any>>(new Map());
  const [bizs, setBizs] = useState<Map<string, any>>(new Map());

  useEffect(() => {
    (async () => {
      const [e, o, v, b] = await Promise.all([
        supabase.from("events").select("id, title, slug, starts_at, is_featured, status, publish_at").order("starts_at", { ascending: true }).limit(1000),
        supabase.from("event_organizers").select("id, name, verified"),
        supabase.from("event_venues").select("id, name, city"),
        supabase.from("businesses").select("id, name"),
      ]);
      setEvents(e.data || []);
      setOrgs(new Map((o.data || []).map((r: any) => [r.id, r])));
      setVenues(new Map((v.data || []).map((r: any) => [r.id, r])));
      setBizs(new Map((b.data || []).map((r: any) => [r.id, r])));
    })();
  }, []);

  const pendingCount = events.filter((e) => e.status === "pending").length;
  const featuredCount = events.filter((e) => e.is_featured).length;
  const scheduledCount = events.filter((e: any) => e.publish_at && new Date(e.publish_at) > new Date()).length;
  const pastCount = events.filter((e) => e.starts_at && new Date(e.starts_at) < new Date() && e.status !== "archived").length;

  const archivePast = async () => {
    const ids = events
      .filter((e) => e.starts_at && new Date(e.starts_at) < new Date() && e.status !== "archived")
      .map((e) => e.id);
    if (ids.length === 0) { toast.info("No past events to archive"); return; }
    if (!confirm(`Archive ${ids.length} past event${ids.length === 1 ? "" : "s"}?`)) return;
    const { error } = await supabase.from("events").update({ status: "archived" } as any).in("id", ids);
    if (error) return toast.error(error.message);
    await Promise.all(ids.map((id) => logAudit({ action: "auto_archived", module: "events", record_table: "events", record_id: id })));
    toast.success(`Archived ${ids.length} past event${ids.length === 1 ? "" : "s"}`);
    const { data } = await supabase.from("events").select("id, title, slug, starts_at, is_featured, status, publish_at").order("starts_at", { ascending: true }).limit(1000);
    setEvents(data || []);
  };



  const baseConfig = (extra: Partial<any> = {}) => ({
    table: "events",
    module: "events",
    title: "Events",
    description: "Manage events, organizers, venues, sponsors and quality.",
    selectFields:
      "id, title, slug, status, starts_at, ends_at, timezone, city, state, location, venue_id, organizer_id, business_id, category, cover_image, gallery, external_url, virtual_url, is_virtual, is_hybrid, is_featured, is_sponsored, sponsor_label, is_free, is_recurring, recurrence_rule, price_from_cents, price_to_cents, capacity, view_count, publish_at, created_at, updated_at",
    searchKeys: ["title", "city", "location"],
    orderBy: { column: "starts_at", ascending: false },
    statuses: ["draft", "pending", "approved", "rejected", "cancelled", "archived"],
    featureColumn: "is_featured",
    publicPath: (r: any) => (r.slug ? `/events/${r.slug}` : null),
    extraColumns: [
      { key: "starts_at", label: "Starts", render: (r: any) => r.starts_at ? new Date(r.starts_at).toLocaleString() : "—" },
      { key: "category", label: "Category", render: (r: any) => r.category || "—" },
      {
        key: "_format",
        label: "Format",
        render: (r: any) => {
          if (r.is_hybrid) return <Badge variant="secondary">Hybrid</Badge>;
          if (r.is_virtual) return <Badge variant="secondary"><Video className="h-3 w-3 mr-1" />Virtual</Badge>;
          return <Badge variant="outline">In-person</Badge>;
        },
      },
      { key: "_price", label: "Price", render: (r: any) => r.is_free ? <Badge variant="outline">Free</Badge> : <Badge>Paid</Badge> },
      {
        key: "_venue",
        label: "Venue",
        render: (r: any) => venues.get(r.venue_id)?.name || r.location || r.city || "—",
      },
      {
        key: "_organizer",
        label: "Organizer",
        render: (r: any) => {
          const o = orgs.get(r.organizer_id);
          if (!o) return <span className="text-muted-foreground">—</span>;
          return <span className="inline-flex items-center gap-1">{o.name}{o.verified && <Badge variant="secondary" className="text-[10px] px-1 py-0">✓</Badge>}</span>;
        },
      },
    ],
    detailFields: [
      { label: "Slug", render: (r: any) => <code className="text-xs">{r.slug}</code> },
      { label: "When", render: (r: any) => (
        <div className="space-y-0.5">
          <div>{r.starts_at ? new Date(r.starts_at).toLocaleString() : "—"}</div>
          {r.ends_at && <div className="text-xs text-muted-foreground">to {new Date(r.ends_at).toLocaleString()}</div>}
          {r.timezone && <div className="text-xs text-muted-foreground">TZ {r.timezone}</div>}
        </div>
      )},
      { label: "Format", render: (r: any) => (
        <div className="flex gap-1 flex-wrap">
          {r.is_hybrid ? <Badge>Hybrid</Badge> : r.is_virtual ? <Badge><Video className="h-3 w-3 mr-1" />Virtual</Badge> : <Badge variant="outline"><MapPin className="h-3 w-3 mr-1" />In-person</Badge>}
          {r.is_recurring && <Badge variant="secondary"><Repeat className="h-3 w-3 mr-1" />{r.recurrence_rule || "Recurring"}</Badge>}
          {r.is_sponsored && <Badge className="bg-purple-500 hover:bg-purple-500"><Megaphone className="h-3 w-3 mr-1" />{r.sponsor_label || "Sponsored"}</Badge>}
        </div>
      )},
      { label: "Price", render: (r: any) => r.is_free
        ? <Badge variant="outline">Free</Badge>
        : <span>{r.price_from_cents != null ? `$${(r.price_from_cents/100).toFixed(2)}` : "Paid"}{r.price_to_cents != null && r.price_to_cents !== r.price_from_cents ? ` – $${(r.price_to_cents/100).toFixed(2)}` : ""}</span> },
      { label: "Category", render: (r: any) => r.category || "—" },
      { label: "Venue", render: (r: any) => {
        const v = venues.get(r.venue_id);
        if (v) return <span><Building2 className="inline h-3 w-3 mr-1" />{v.name}{v.city ? `, ${v.city}` : ""}</span>;
        return r.location || r.city || <span className="text-muted-foreground">—</span>;
      }},
      { label: "Organizer", render: (r: any) => {
        const o = orgs.get(r.organizer_id);
        if (!o) return <span className="text-muted-foreground">—</span>;
        return <span><Users className="inline h-3 w-3 mr-1" />{o.name}{o.verified ? " · verified" : ""}</span>;
      }},
      { label: "Linked business", render: (r: any) => {
        const b = bizs.get(r.business_id);
        return b ? <Link to={`/admin/directory?b=${b.id}`} className="text-primary underline">{b.name}</Link> : <span className="text-muted-foreground">—</span>;
      }},
      { label: "Ticket URL", render: (r: any) => r.external_url
        ? <a href={r.external_url} target="_blank" rel="noreferrer" className="text-primary underline inline-flex items-center gap-1"><Ticket className="h-3 w-3" />{r.external_url}</a>
        : <span className="text-muted-foreground">—</span> },
      { label: "Virtual URL", render: (r: any) => r.virtual_url
        ? <a href={r.virtual_url} target="_blank" rel="noreferrer" className="text-primary underline break-all">{r.virtual_url}</a>
        : <span className="text-muted-foreground">—</span> },
      { label: "Capacity", render: (r: any) => r.capacity ?? "—" },
      { label: "Cover", render: (r: any) => r.cover_image ? <img src={r.cover_image} alt="" className="h-16 w-28 object-cover rounded" /> : <span className="text-muted-foreground">No image</span> },
      { label: "Publish schedule", render: (r: any) => {
        if (!r.publish_at) return <span className="text-muted-foreground">Publish immediately</span>;
        const dt = new Date(r.publish_at);
        const future = dt.getTime() > Date.now();
        return <span className={`inline-flex items-center gap-1 ${future ? "text-amber-600" : "text-emerald-600"}`}><Clock className="h-3 w-3" />{future ? "Scheduled" : "Published"} {dt.toLocaleString()}</span>;
      }},
      { label: "Views", render: (r: any) => r.view_count ?? 0 },
      { label: "Created", render: (r: any) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
    ],
    qualityChecks: (r: any) => {
      const i: { label: string; severity?: "warn" | "error" }[] = [];
      if (!r.starts_at) i.push({ label: "Missing date/time", severity: "error" });
      if (!r.cover_image) i.push({ label: "Missing image" });
      if (!r.venue_id && !r.location && !r.is_virtual) i.push({ label: "Missing venue", severity: "error" });
      if (!r.organizer_id && !r.business_id) i.push({ label: "Missing organizer", severity: "error" });
      if (!r.is_free && r.external_url && !isValidUrl(r.external_url)) i.push({ label: "Invalid ticket link", severity: "error" });
      if (!r.is_free && !r.external_url && !r.price_from_cents) i.push({ label: "Paid event without ticket link or price" });
      if (r.is_virtual && r.virtual_url && !isValidUrl(r.virtual_url)) i.push({ label: "Invalid virtual link", severity: "error" });
      if (!r.category) i.push({ label: "Missing category" });
      if (r.starts_at && new Date(r.starts_at) < new Date() && r.status !== "archived") i.push({ label: "Past event – consider archiving" });
      return i;
    },
    ...extra,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {pastCount > 0 && (
          <Button size="sm" variant="outline" onClick={archivePast}>
            <Archive className="h-3.5 w-3.5 mr-1.5" />Archive {pastCount} past event{pastCount === 1 ? "" : "s"}
          </Button>
        )}
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="list">List</TabsTrigger>
          <TabsTrigger value="calendar"><CalIcon className="h-3.5 w-3.5 mr-1.5" />Calendar</TabsTrigger>
          <TabsTrigger value="pending">Pending {pendingCount > 0 && <Badge variant="secondary" className="ml-1.5">{pendingCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="scheduled"><Clock className="h-3.5 w-3.5 mr-1.5" />Scheduled {scheduledCount > 0 && <Badge variant="secondary" className="ml-1.5">{scheduledCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="featured"><Star className="h-3.5 w-3.5 mr-1.5" />Featured {featuredCount > 0 && <Badge variant="secondary" className="ml-1.5">{featuredCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="organizers">Organizers</TabsTrigger>
          <TabsTrigger value="venues">Venues</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="pt-4">
          <ModuleManager config={baseConfig() as any} />
        </TabsContent>

        <TabsContent value="calendar" className="pt-4">
          <CalendarView events={events} />
        </TabsContent>

        <TabsContent value="pending" className="pt-4">
          <PendingApprovalQueue onChange={() => {
            supabase.from("events").select("id, title, slug, starts_at, is_featured, status, publish_at").order("starts_at", { ascending: true }).limit(1000)
              .then(({ data }) => setEvents(data || []));
          }} />
        </TabsContent>

        <TabsContent value="scheduled" className="pt-4">
          <ScheduledEventsList events={events} />
        </TabsContent>

        <TabsContent value="featured" className="pt-4">
          <ModuleManager key="featured" config={baseConfig({ title: "Featured events", description: "Events flagged as featured." }) as any} />
        </TabsContent>

        <TabsContent value="organizers" className="pt-4">
          <OrganizersList />
        </TabsContent>

        <TabsContent value="venues" className="pt-4">
          <VenuesList />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ScheduledEventsList({ events }: { events: Ev[] }) {
  const scheduled = events
    .filter((e) => e.publish_at && new Date(e.publish_at) > new Date())
    .sort((a, b) => new Date(a.publish_at).getTime() - new Date(b.publish_at).getTime());
  if (scheduled.length === 0) {
    return <Card className="p-8 text-center text-sm text-muted-foreground">No events scheduled to publish later.</Card>;
  }
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="text-left px-4 py-2">Title</th>
            <th className="text-left px-4 py-2">Publishes</th>
            <th className="text-left px-4 py-2">Event start</th>
            <th className="text-left px-4 py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {scheduled.map((e) => (
            <tr key={e.id} className="border-t border-border hover:bg-muted/30">
              <td className="px-4 py-2.5 font-medium">
                {e.slug ? <Link to={`/events/${e.slug}`} target="_blank" className="hover:underline">{e.title}</Link> : e.title}
              </td>
              <td className="px-4 py-2.5 text-amber-600 inline-flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(e.publish_at).toLocaleString()}</td>
              <td className="px-4 py-2.5">{e.starts_at ? new Date(e.starts_at).toLocaleString() : "—"}</td>
              <td className="px-4 py-2.5"><Badge variant="outline" className="capitalize">{e.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function OrganizersList() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    (async () => {
      const [{ data }, { data: contacts }] = await Promise.all([
        supabase.from("event_organizers").select("id, name, verified, created_at").order("created_at", { ascending: false }).limit(500),
        supabase.rpc("admin_events_organizer_contacts" as any),
      ]);
      const map = new Map<string, any>(((contacts as any[]) || []).map((c: any) => [c.id, c]));
      setRows((data || []).map((r: any) => ({ ...r, ...(map.get(r.id) || {}) })));
    })();
  }, []);

  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
          <tr><th className="text-left px-4 py-2">Name</th><th className="text-left px-4 py-2">Email</th><th className="text-left px-4 py-2">Phone</th><th className="text-left px-4 py-2">Verified</th><th className="text-left px-4 py-2">Joined</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-border hover:bg-muted/30">
              <td className="px-4 py-2.5 font-medium">{r.name}</td>
              <td className="px-4 py-2.5">{r.email || "—"}</td>
              <td className="px-4 py-2.5">{r.phone || "—"}</td>
              <td className="px-4 py-2.5">{r.verified ? <Badge>Verified</Badge> : <Badge variant="outline">No</Badge>}</td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">No organizers.</td></tr>}
        </tbody>
      </table>
    </Card>
  );
}

function VenuesList() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    (async () => {
      const [{ data }, { data: contacts }] = await Promise.all([
        supabase.from("event_venues").select("id, name, city, state, capacity, website, created_at").order("created_at", { ascending: false }).limit(500),
        supabase.rpc("admin_events_venue_contacts" as any),
      ]);
      const map = new Map<string, any>(((contacts as any[]) || []).map((c: any) => [c.id, c]));
      setRows((data || []).map((r: any) => ({ ...r, ...(map.get(r.id) || {}) })));
    })();
  }, []);

  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
          <tr><th className="text-left px-4 py-2">Name</th><th className="text-left px-4 py-2">City</th><th className="text-left px-4 py-2">Capacity</th><th className="text-left px-4 py-2">Phone</th><th className="text-left px-4 py-2">Website</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-border hover:bg-muted/30">
              <td className="px-4 py-2.5 font-medium">{r.name}</td>
              <td className="px-4 py-2.5">{[r.city, r.state].filter(Boolean).join(", ") || "—"}</td>
              <td className="px-4 py-2.5">{r.capacity ?? "—"}</td>
              <td className="px-4 py-2.5">{r.phone || "—"}</td>
              <td className="px-4 py-2.5">{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="text-primary underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />Open</a> : "—"}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">No venues.</td></tr>}
        </tbody>
      </table>
    </Card>
  );
}
