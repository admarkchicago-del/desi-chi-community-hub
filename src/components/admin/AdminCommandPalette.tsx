import { useEffect, useMemo, useRef, useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard, ShieldCheck, Newspaper, CalendarDays, Store, Tag, Briefcase,
  ShoppingBag, Film, UploadCloud, DollarSign, Users2, Map, UserCog, ScrollText,
  User, Megaphone, Loader2,
} from "lucide-react";

const NAV = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard, group: "Overview" },
  { title: "Moderation Queue", url: "/admin/moderation", icon: ShieldCheck, group: "Overview" },
  { title: "News", url: "/admin/news", icon: Newspaper, group: "Content" },
  { title: "Events", url: "/admin/events", icon: CalendarDays, group: "Content" },
  { title: "Directory", url: "/admin/directory", icon: Store, group: "Content" },
  { title: "Deals", url: "/admin/deals", icon: Tag, group: "Content" },
  { title: "Jobs", url: "/admin/jobs", icon: Briefcase, group: "Content" },
  { title: "Marketplace", url: "/admin/marketplace", icon: ShoppingBag, group: "Content" },
  { title: "Reels & Videos", url: "/admin/reels", icon: Film, group: "Content" },
  { title: "Data Uploads", url: "/admin/uploads", icon: UploadCloud, group: "Operations" },
  { title: "Revenue & Packages", url: "/admin/revenue", icon: DollarSign, group: "Operations" },
  { title: "CRM", url: "/admin/crm", icon: Users2, group: "Operations" },
  { title: "Sponsors", url: "/admin/sponsors", icon: Megaphone, group: "Operations" },
  { title: "Taxonomy", url: "/admin/taxonomy", icon: Map, group: "Operations" },
  { title: "Users & Roles", url: "/admin/users", icon: UserCog, group: "Operations" },
  { title: "Audit Log", url: "/admin/audit", icon: ScrollText, group: "Operations" },
];

type Hit = {
  id: string;
  label: string;
  sublabel?: string;
  url: string;
  group: string;
  icon: any;
};

const PER_MODULE = 6;

function ilike(q: string) { return `%${q.replace(/[%,]/g, " ")}%`; }

async function runGlobalSearch(q: string): Promise<Hit[]> {
  const like = ilike(q);
  const hits: Hit[] = [];

  const safe = async (p: any): Promise<any[]> => {
    try { const r = await p; return (r?.data as any[]) ?? []; } catch { return []; }
  };

  const [
    articles, businesses, events, deals, jobs, profiles, sponsors,
    crm, classifieds, reels, videos,
  ] = await Promise.all([
    safe(supabase.from("news_articles").select("id,title,slug,status").or(`title.ilike.${like},slug.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("businesses").select("id,name,slug,city").or(`name.ilike.${like},slug.ilike.${like},email.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("events").select("id,title,slug,start_at").or(`title.ilike.${like},slug.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("deals").select("id,title,slug,status").or(`title.ilike.${like},slug.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("jobs").select("id,title,slug,location").or(`title.ilike.${like},slug.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("profiles").select("id,user_id,display_name").ilike("display_name", like).limit(PER_MODULE)),
    Promise.resolve([] as any[]),
    safe(supabase.from("crm_contacts").select("id,organization,email,city,sales_stage").or(`organization.ilike.${like},email.ilike.${like}`).limit(PER_MODULE)),
    safe(supabase.from("classifieds_listings").select("id,title,listing_type,city,status").ilike("title", like).limit(PER_MODULE * 2)),
    safe(supabase.from("reels").select("id,title,status").ilike("title", like).limit(PER_MODULE)),
    safe(supabase.from("videos").select("id,title,status").ilike("title", like).limit(PER_MODULE)),
  ]);

  (articles as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.status, url: `/admin/news?id=${r.id}`, group: "Articles", icon: Newspaper }));
  (businesses as any[]).forEach((r) => hits.push({ id: r.id, label: r.name, sublabel: r.city, url: `/admin/directory?id=${r.id}`, group: "Businesses", icon: Store }));
  (events as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.start_at ? new Date(r.start_at).toLocaleDateString() : undefined, url: `/admin/events?id=${r.id}`, group: "Events", icon: CalendarDays }));
  (deals as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.status, url: `/admin/deals?id=${r.id}`, group: "Deals", icon: Tag }));
  (jobs as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.location, url: `/admin/jobs?id=${r.id}`, group: "Jobs", icon: Briefcase }));
  (profiles as any[]).forEach((r) => hits.push({ id: r.id, label: r.display_name || "(no name)", sublabel: r.user_id?.slice(0, 8), url: `/admin/users?id=${r.user_id}`, group: "Users", icon: User }));
  (sponsors as any[]).forEach((r) => hits.push({ id: r.id, label: r.name, sublabel: r.city, url: `/admin/sponsors?id=${r.id}`, group: "Sponsors", icon: Megaphone }));
  (crm as any[]).forEach((r) => hits.push({ id: r.id, label: r.organization, sublabel: [r.city, r.sales_stage].filter(Boolean).join(" · "), url: `/admin/crm?id=${r.id}`, group: "CRM Contacts", icon: Users2 }));
  (classifieds as any[]).forEach((r) => {
    const isMarketplace = r.listing_type === "sale";
    hits.push({
      id: r.id, label: r.title,
      sublabel: [r.listing_type, r.city].filter(Boolean).join(" · "),
      url: `/admin/marketplace?id=${r.id}`,
      group: isMarketplace ? "Marketplace Listings" : "Classifieds",
      icon: ShoppingBag,
    });
  });
  (reels as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.status, url: `/admin/reels?id=${r.id}`, group: "Reels", icon: Film }));
  (videos as any[]).forEach((r) => hits.push({ id: r.id, label: r.title, sublabel: r.status, url: `/admin/reels?id=${r.id}`, group: "Videos", icon: Film }));

  return hits;
}

const GROUP_ORDER = [
  "Articles", "Businesses", "Events", "Deals", "Jobs",
  "Marketplace Listings", "Classifieds", "Users", "Sponsors", "CRM Contacts",
  "Reels", "Videos",
];

export default function AdminCommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);

  const navGroups = useMemo(() => {
    const map: Record<string, typeof NAV> = {};
    NAV.forEach((n) => { (map[n.group] ||= [] as any).push(n); });
    return Object.entries(map);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); onOpenChange(!open); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => { if (!open) { setQuery(""); setHits([]); } }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setHits([]); setLoading(false); return; }
    const myReq = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const result = await runGlobalSearch(q);
      if (myReq !== reqId.current) return;
      setHits(result);
      setLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const grouped = useMemo(() => {
    const map: Record<string, Hit[]> = {};
    hits.forEach((h) => { (map[h.group] ||= []).push(h); });
    return GROUP_ORDER.filter((g) => map[g]?.length).map((g) => [g, map[g]] as const);
  }, [hits]);

  const showingResults = query.trim().length >= 2;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 max-w-2xl">
        <Command shouldFilter={!showingResults}>
          <div className="relative">
            <CommandInput
              placeholder="Search articles, businesses, events, deals, jobs, users, listings…"
              value={query}
              onValueChange={setQuery}
            />
            {loading && <Loader2 className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>
          <CommandList className="max-h-[60vh]">
            {showingResults ? (
              <>
                {!loading && grouped.length === 0 && <CommandEmpty>No matches found.</CommandEmpty>}
                {grouped.map(([group, items], i) => (
                  <div key={group}>
                    {i > 0 && <CommandSeparator />}
                    <CommandGroup heading={`${group} (${items.length})`}>
                      {items.map((h) => (
                        <CommandItem
                          key={`${group}-${h.id}`}
                          value={`${group} ${h.label} ${h.sublabel ?? ""} ${h.id}`}
                          onSelect={() => { nav(h.url); onOpenChange(false); }}
                        >
                          <h.icon className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col min-w-0">
                            <span className="truncate">{h.label}</span>
                            {h.sublabel && <span className="text-[11px] text-muted-foreground truncate">{h.sublabel}</span>}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </div>
                ))}
              </>
            ) : (
              <>
                <CommandEmpty>No results.</CommandEmpty>
                {navGroups.map(([label, items]) => (
                  <CommandGroup key={label} heading={label}>
                    {items.map((item) => (
                      <CommandItem key={item.url} value={`${label} ${item.title}`} onSelect={() => { nav(item.url); onOpenChange(false); }}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
