import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Link } from "react-router-dom";
import {
  AlertTriangle, RefreshCw, CheckCircle2, ExternalLink, Calendar, Briefcase,
  Store, Newspaper, ShoppingBag, Film, Tag as TagIcon, CreditCard,
} from "lucide-react";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import WarningBadge, { WARNING_META, SEVERITY_CLASS, severityRank, type WarningCode, type Severity } from "@/components/admin/WarningBadge";

type Issue = {
  id: string;
  module: string;
  title: string;
  code: WarningCode;
  detail: string;
  severity: Severity;
  link: string;
  createdAt?: string | null;
};

const MODULE_ICON: Record<string, any> = {
  Businesses: Store, Events: Calendar, Jobs: Briefcase, Deals: TagIcon,
  News: Newspaper, Marketplace: ShoppingBag, Reels: Film, Videos: Film, Payments: CreditCard,
};

const isBlank = (v: any) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");
const looksLikeUrl = (v: any) => typeof v === "string" && /^https?:\/\/[^\s]+\.[^\s]+/i.test(v.trim());
const daysSince = (d?: string | null) => d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : 0;
const PENDING_DAYS = 7;
const EXPIRY_SOON_DAYS = 7;

export default function AdminQuality() {
  const [loading, setLoading] = useState(true);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeCode, setActiveCode] = useState<WarningCode | "all">("all");

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      const out: Issue[] = [];
      const push = (i: Issue) => out.push(i);

      const [biz, evs, jobs, deals, news, mkt, reels, videos, payments, jobPayments, eventOrders, subs] = await Promise.all([
        supabase.from("businesses").select("id,slug,name,description,cover_image,logo,city,phone,email,website,category,status,plan_expires_at,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("events").select("id,slug,title,description,cover_image,city,starts_at,ends_at,venue_id,virtual_url,external_url,status,moderation_status,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("jobs").select("id,slug,title,description,location,salary_min_cents,salary_max_cents,application_target,employer_id,business_id,status,moderation_status,expires_at,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("deals").select("id,slug,title,description,image,images,business_id,starts_at,ends_at,discount_pct,discount_label,status,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("news_articles").select("id,slug,title,excerpt,body,cover_image,author,published_at,status,canonical_url,source_url,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("classifieds_listings").select("id,title,description,price_cents,city,images,seller_id,status,expires_at,report_count,created_at").order("created_at", { ascending: false }).limit(800),
        supabase.from("reels").select("id,title,caption,thumbnail_url,video_url,original_url,embed_url,status,created_at").order("created_at", { ascending: false }).limit(500),
        supabase.from("videos").select("id,title,url,original_url,embed_url,status,created_at").order("created_at", { ascending: false }).limit(500),
        supabase.from("payments").select("id,status,provider_payment_id,created_at").in("status", ["failed","declined","error"] as any).limit(200),
        supabase.from("job_payments").select("id,status,created_at").in("status", ["failed","declined","error"] as any).limit(200),
        supabase.from("event_orders").select("id,payment_status,created_at").in("payment_status", ["failed","declined","error"] as any).limit(200),
        supabase.from("subscriptions").select("id,status,current_period_end,plan_id,user_id,created_at").limit(500),
      ]);

      // ---- Duplicate detection (slug/title) ----
      const dupMap = (rows: any[], key: string) => {
        const seen = new Map<string, string[]>();
        rows.forEach((r) => {
          const k = (r[key] ?? "").toString().trim().toLowerCase();
          if (!k) return;
          const list = seen.get(k) ?? [];
          list.push(r.id);
          seen.set(k, list);
        });
        const dupes = new Set<string>();
        seen.forEach((ids) => { if (ids.length > 1) ids.forEach((id) => dupes.add(id)); });
        return dupes;
      };

      // ---- BUSINESSES ----
      const bizRows = biz.data ?? [];
      const bizDupes = dupMap(bizRows as any[], "name");
      bizRows.forEach((b: any) => {
        const required = [["name", b.name], ["city", b.city], ["category", b.category]] as const;
        const missing = required.filter(([, v]) => isBlank(v)).map(([k]) => k);
        const filled = [b.description, b.cover_image || b.logo, b.phone || b.email, b.website].filter(Boolean).length;
        const completeness = (filled + (5 - missing.length)) / 9;

        if (missing.length) push({ id: `biz-${b.id}-mf`, module: "Businesses", title: b.name || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/business/${b.slug || b.id}`, createdAt: b.created_at });
        if (!b.cover_image && !b.logo) push({ id: `biz-${b.id}-img`, module: "Businesses", title: b.name || "Untitled", code: "missing_image", detail: "No cover image or logo uploaded", severity: "med", link: `/business/${b.slug || b.id}`, createdAt: b.created_at });
        if (completeness < 0.6) push({ id: `biz-${b.id}-comp`, module: "Businesses", title: b.name || "Untitled", code: "low_completeness", detail: `Profile is ${Math.round(completeness * 100)}% complete`, severity: "med", link: `/business/${b.slug || b.id}`, createdAt: b.created_at });
        if (b.website && !looksLikeUrl(b.website)) push({ id: `biz-${b.id}-link`, module: "Businesses", title: b.name || "Untitled", code: "broken_link", detail: `Invalid website URL: ${b.website}`, severity: "med", link: `/business/${b.slug || b.id}`, createdAt: b.created_at });
        if (b.plan_expires_at && new Date(b.plan_expires_at) < new Date()) push({ id: `biz-${b.id}-pkg`, module: "Businesses", title: b.name || "Untitled", code: "expired_package", detail: `Package expired ${new Date(b.plan_expires_at).toLocaleDateString()}`, severity: "high", link: `/business/${b.slug || b.id}`, createdAt: b.created_at });
        if ((b.status === "pending_review" || b.status === "submitted") && daysSince(b.created_at) > PENDING_DAYS) push({ id: `biz-${b.id}-pend`, module: "Businesses", title: b.name || "Untitled", code: "pending_too_long", detail: `Pending for ${daysSince(b.created_at)} days`, severity: "med", link: `/admin/directory?id=${b.id}`, createdAt: b.created_at });
        if ((b.status === "pending_review" || b.status === "submitted")) push({ id: `biz-${b.id}-rev`, module: "Businesses", title: b.name || "Untitled", code: "needs_review", detail: "Pending admin approval", severity: "med", link: `/admin/directory?id=${b.id}`, createdAt: b.created_at });
        if (bizDupes.has(b.id)) push({ id: `biz-${b.id}-dup`, module: "Businesses", title: b.name || "Untitled", code: "duplicate", detail: `Another business shares the same name`, severity: "med", link: `/admin/directory?id=${b.id}`, createdAt: b.created_at });
      });

      // ---- EVENTS ----
      const evRows = evs.data ?? [];
      const evDupes = dupMap(evRows as any[], "title");
      evRows.forEach((e: any) => {
        const missing = [["title", e.title], ["city", e.city], ["starts_at", e.starts_at]].filter(([, v]) => isBlank(v)).map(([k]) => k as string);
        if (missing.length) push({ id: `ev-${e.id}-mf`, module: "Events", title: e.title || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/events/${e.slug || e.id}`, createdAt: e.created_at });
        if (!e.cover_image) push({ id: `ev-${e.id}-img`, module: "Events", title: e.title || "Untitled", code: "missing_image", detail: "No cover image", severity: "med", link: `/events/${e.slug || e.id}`, createdAt: e.created_at });
        if (e.starts_at && e.ends_at && new Date(e.ends_at) < new Date(e.starts_at)) push({ id: `ev-${e.id}-date`, module: "Events", title: e.title || "Untitled", code: "invalid_date", detail: "End date is before start date", severity: "high", link: `/events/${e.slug || e.id}`, createdAt: e.created_at });
        [["virtual_url", e.virtual_url], ["external_url", e.external_url]].forEach(([k, v]) => {
          if (v && !looksLikeUrl(v)) push({ id: `ev-${e.id}-link-${k}`, module: "Events", title: e.title || "Untitled", code: "broken_link", detail: `Invalid ${k}`, severity: "med", link: `/events/${e.slug || e.id}`, createdAt: e.created_at });
        });
        if ((e.moderation_status === "pending" || e.status === "pending") && daysSince(e.created_at) > PENDING_DAYS) push({ id: `ev-${e.id}-pend`, module: "Events", title: e.title || "Untitled", code: "pending_too_long", detail: `Pending ${daysSince(e.created_at)} days`, severity: "med", link: `/admin/events?id=${e.id}`, createdAt: e.created_at });
        if (e.moderation_status === "pending" || e.status === "pending") push({ id: `ev-${e.id}-rev`, module: "Events", title: e.title || "Untitled", code: "needs_review", detail: "Awaiting moderation", severity: "med", link: `/admin/events?id=${e.id}`, createdAt: e.created_at });
        if (evDupes.has(e.id)) push({ id: `ev-${e.id}-dup`, module: "Events", title: e.title || "Untitled", code: "duplicate", detail: "Another event shares this title", severity: "med", link: `/admin/events?id=${e.id}`, createdAt: e.created_at });
      });

      // ---- JOBS ----
      (jobs.data ?? []).forEach((j: any) => {
        const missing = [["title", j.title], ["location", j.location], ["application_target", j.application_target]].filter(([, v]) => isBlank(v)).map(([k]) => k as string);
        if (missing.length) push({ id: `job-${j.id}-mf`, module: "Jobs", title: j.title || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/jobs/${j.slug || j.id}`, createdAt: j.created_at });
        if (j.expires_at && new Date(j.expires_at) < new Date()) push({ id: `job-${j.id}-exp`, module: "Jobs", title: j.title || "Untitled", code: "expired_package", detail: `Posting expired ${new Date(j.expires_at).toLocaleDateString()}`, severity: "high", link: `/admin/jobs?id=${j.id}`, createdAt: j.created_at });
        if (j.application_target && j.application_target.startsWith("http") && !looksLikeUrl(j.application_target)) push({ id: `job-${j.id}-link`, module: "Jobs", title: j.title || "Untitled", code: "broken_link", detail: "Invalid apply URL", severity: "med", link: `/admin/jobs?id=${j.id}`, createdAt: j.created_at });
        if ((j.moderation_status === "pending" || j.status === "pending") && daysSince(j.created_at) > PENDING_DAYS) push({ id: `job-${j.id}-pend`, module: "Jobs", title: j.title || "Untitled", code: "pending_too_long", detail: `Pending ${daysSince(j.created_at)} days`, severity: "med", link: `/admin/jobs?id=${j.id}`, createdAt: j.created_at });
        if (j.moderation_status === "pending" || j.status === "pending") push({ id: `job-${j.id}-rev`, module: "Jobs", title: j.title || "Untitled", code: "needs_review", detail: "Awaiting moderation", severity: "med", link: `/admin/jobs?id=${j.id}`, createdAt: j.created_at });
      });

      // ---- DEALS ----
      (deals.data ?? []).forEach((d: any) => {
        const imgs = Array.isArray(d.images) ? d.images : [];
        const missing = [["title", d.title], ["business_id", d.business_id]].filter(([, v]) => isBlank(v)).map(([k]) => k as string);
        if (missing.length) push({ id: `deal-${d.id}-mf`, module: "Deals", title: d.title || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/deals/${d.slug || d.id}`, createdAt: d.created_at });
        if (!d.image && imgs.length === 0) push({ id: `deal-${d.id}-img`, module: "Deals", title: d.title || "Untitled", code: "missing_image", detail: "No image attached", severity: "med", link: `/deals/${d.slug || d.id}`, createdAt: d.created_at });
        if (d.starts_at && d.ends_at && new Date(d.ends_at) < new Date(d.starts_at)) push({ id: `deal-${d.id}-date`, module: "Deals", title: d.title || "Untitled", code: "invalid_date", detail: "End date is before start date", severity: "high", link: `/deals/${d.slug || d.id}`, createdAt: d.created_at });
        if (d.ends_at && new Date(d.ends_at) < new Date() && d.status !== "expired") push({ id: `deal-${d.id}-exp`, module: "Deals", title: d.title || "Untitled", code: "expired_package", detail: "Deal end date has passed", severity: "high", link: `/admin/deals?id=${d.id}`, createdAt: d.created_at });
      });

      // ---- NEWS ----
      const newsRows = news.data ?? [];
      const newsDupes = dupMap(newsRows as any[], "title");
      newsRows.forEach((n: any) => {
        const missing = [["title", n.title], ["author", n.author]].filter(([, v]) => isBlank(v)).map(([k]) => k as string);
        if (missing.length) push({ id: `news-${n.id}-mf`, module: "News", title: n.title || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/news/${n.slug || n.id}`, createdAt: n.created_at });
        if (!n.cover_image) push({ id: `news-${n.id}-img`, module: "News", title: n.title || "Untitled", code: "missing_image", detail: "No cover image", severity: "med", link: `/news/${n.slug || n.id}`, createdAt: n.created_at });
        if (n.status === "published" && !n.published_at) push({ id: `news-${n.id}-date`, module: "News", title: n.title || "Untitled", code: "invalid_date", detail: "Marked published but has no published date", severity: "med", link: `/admin/news?id=${n.id}`, createdAt: n.created_at });
        [["canonical_url", n.canonical_url], ["source_url", n.source_url]].forEach(([k, v]) => {
          if (v && !looksLikeUrl(v)) push({ id: `news-${n.id}-link-${k}`, module: "News", title: n.title || "Untitled", code: "broken_link", detail: `Invalid ${k}`, severity: "med", link: `/admin/news?id=${n.id}`, createdAt: n.created_at });
        });
        if (n.status === "draft" && daysSince(n.created_at) > 30) push({ id: `news-${n.id}-pend`, module: "News", title: n.title || "Untitled", code: "pending_too_long", detail: `Draft for ${daysSince(n.created_at)} days`, severity: "low", link: `/admin/news?id=${n.id}`, createdAt: n.created_at });
        if (newsDupes.has(n.id)) push({ id: `news-${n.id}-dup`, module: "News", title: n.title || "Untitled", code: "duplicate", detail: "Another article shares this title", severity: "med", link: `/admin/news?id=${n.id}`, createdAt: n.created_at });
      });

      // ---- MARKETPLACE / CLASSIFIEDS ----
      (mkt.data ?? []).forEach((l: any) => {
        const imgs = Array.isArray(l.images) ? l.images : [];
        const missing = [["title", l.title], ["price_cents", l.price_cents], ["city", l.city]].filter(([, v]) => isBlank(v)).map(([k]) => k as string);
        if (missing.length) push({ id: `mkt-${l.id}-mf`, module: "Marketplace", title: l.title || "Untitled", code: "missing_field", detail: `Missing: ${missing.join(", ")}`, severity: "high", link: `/marketplace/${l.id}`, createdAt: l.created_at });
        if (imgs.length === 0) push({ id: `mkt-${l.id}-img`, module: "Marketplace", title: l.title || "Untitled", code: "missing_image", detail: "No images uploaded", severity: "high", link: `/marketplace/${l.id}`, createdAt: l.created_at });
        if (l.expires_at && new Date(l.expires_at) < new Date()) push({ id: `mkt-${l.id}-exp`, module: "Marketplace", title: l.title || "Untitled", code: "expired_package", detail: "Listing expired", severity: "high", link: `/admin/marketplace?id=${l.id}`, createdAt: l.created_at });
        if ((l.report_count ?? 0) > 0) push({ id: `mkt-${l.id}-rep`, module: "Marketplace", title: l.title || "Untitled", code: "reported", detail: `${l.report_count} report${l.report_count > 1 ? "s" : ""} filed`, severity: "high", link: `/admin/marketplace?id=${l.id}`, createdAt: l.created_at });
        if (l.status === "pending" && daysSince(l.created_at) > PENDING_DAYS) push({ id: `mkt-${l.id}-pend`, module: "Marketplace", title: l.title || "Untitled", code: "pending_too_long", detail: `Pending ${daysSince(l.created_at)} days`, severity: "med", link: `/admin/marketplace?id=${l.id}`, createdAt: l.created_at });
        if (l.status === "pending") push({ id: `mkt-${l.id}-rev`, module: "Marketplace", title: l.title || "Untitled", code: "needs_review", detail: "Awaiting approval", severity: "med", link: `/admin/marketplace?id=${l.id}`, createdAt: l.created_at });
      });

      // ---- REELS ----
      (reels.data ?? []).forEach((r: any) => {
        if (!r.video_url && !r.embed_url && !r.original_url) push({ id: `reel-${r.id}-mf`, module: "Reels", title: r.title || r.caption || "Untitled", code: "missing_field", detail: "No playable source", severity: "high", link: `/reels`, createdAt: r.created_at });
        if (!r.thumbnail_url) push({ id: `reel-${r.id}-img`, module: "Reels", title: r.title || r.caption || "Untitled", code: "missing_image", detail: "No thumbnail", severity: "med", link: `/reels`, createdAt: r.created_at });
        [["video_url", r.video_url], ["embed_url", r.embed_url], ["original_url", r.original_url]].forEach(([k, v]) => {
          if (v && !looksLikeUrl(v)) push({ id: `reel-${r.id}-link-${k}`, module: "Reels", title: r.title || r.caption || "Untitled", code: "broken_link", detail: `Invalid ${k}`, severity: "med", link: `/admin/reels?id=${r.id}`, createdAt: r.created_at });
        });
        if (r.status === "pending" && daysSince(r.created_at) > PENDING_DAYS) push({ id: `reel-${r.id}-pend`, module: "Reels", title: r.title || r.caption || "Untitled", code: "pending_too_long", detail: `Pending ${daysSince(r.created_at)} days`, severity: "med", link: `/admin/reels?id=${r.id}`, createdAt: r.created_at });
        if (r.status === "pending") push({ id: `reel-${r.id}-rev`, module: "Reels", title: r.title || r.caption || "Untitled", code: "needs_review", detail: "Awaiting moderation", severity: "med", link: `/admin/reels?id=${r.id}`, createdAt: r.created_at });
      });

      // ---- VIDEOS ----
      (videos.data ?? []).forEach((v: any) => {
        if (!v.url && !v.embed_url && !v.original_url) push({ id: `vid-${v.id}-mf`, module: "Videos", title: v.title || "Untitled", code: "missing_field", detail: "No video source", severity: "high", link: `/admin/reels?id=${v.id}`, createdAt: v.created_at });
        [["url", v.url], ["embed_url", v.embed_url], ["original_url", v.original_url]].forEach(([k, val]) => {
          if (val && !looksLikeUrl(val)) push({ id: `vid-${v.id}-link-${k}`, module: "Videos", title: v.title || "Untitled", code: "broken_link", detail: `Invalid ${k}`, severity: "med", link: `/admin/reels?id=${v.id}`, createdAt: v.created_at });
        });
      });

      // ---- PAYMENTS ----
      (payments.data ?? []).forEach((p: any) => push({ id: `pay-${p.id}`, module: "Payments", title: `Payment ${p.provider_payment_id ?? p.id.slice(0, 8)}`, code: "payment_failed", detail: `Status: ${p.status}`, severity: "high", link: `/admin/revenue?id=${p.id}`, createdAt: p.created_at }));
      (jobPayments.data ?? []).forEach((p: any) => push({ id: `jpay-${p.id}`, module: "Payments", title: `Job payment ${p.id.slice(0, 8)}`, code: "payment_failed", detail: `Status: ${p.status}`, severity: "high", link: `/admin/revenue?id=${p.id}`, createdAt: p.created_at }));
      (eventOrders.data ?? []).forEach((p: any) => push({ id: `eord-${p.id}`, module: "Payments", title: `Event order ${p.id.slice(0, 8)}`, code: "payment_failed", detail: `Status: ${p.payment_status}`, severity: "high", link: `/admin/revenue?id=${p.id}`, createdAt: p.created_at }));

      // ---- SUBSCRIPTIONS ----
      (subs.data ?? []).forEach((s: any) => {
        if (s.current_period_end && new Date(s.current_period_end) < new Date() && s.status !== "canceled") {
          push({ id: `sub-${s.id}`, module: "Payments", title: `Subscription ${s.id.slice(0, 8)}`, code: "expired_package", detail: `Ended ${new Date(s.current_period_end).toLocaleDateString()}`, severity: "high", link: `/admin/revenue?id=${s.id}`, createdAt: s.created_at });
        }
      });

      if (!cancel) { setIssues(out); setLoading(false); }
    })();
    return () => { cancel = true; };
  }, [refreshKey]);

  const byCode = useMemo(() => {
    const m: Record<string, Issue[]> = {};
    issues.forEach((i) => { (m[i.code] ??= []).push(i); });
    return m;
  }, [issues]);

  const byModule = useMemo(() => {
    const m: Record<string, Issue[]> = {};
    issues.forEach((i) => { (m[i.module] ??= []).push(i); });
    return m;
  }, [issues]);

  const stats = useMemo(() => ({
    total: issues.length,
    high: issues.filter((i) => i.severity === "high").length,
    med: issues.filter((i) => i.severity === "med").length,
    low: issues.filter((i) => i.severity === "low").length,
  }), [issues]);

  const filtered = activeCode === "all" ? issues : (byCode[activeCode] || []);

  const columns: Column<Issue>[] = [
    {
      key: "module", label: "Module",
      render: (r) => {
        const Icon = MODULE_ICON[r.module] || AlertTriangle;
        return <span className="inline-flex items-center gap-1.5 text-sm"><Icon className="h-3.5 w-3.5" />{r.module}</span>;
      },
    },
    { key: "title", label: "Item", render: (r) => <span className="font-medium truncate max-w-[280px] block">{r.title}</span> },
    {
      key: "code", label: "Warning",
      render: (r) => <WarningBadge code={r.code} severity={r.severity} />,
    },
    { key: "detail", label: "Detail", render: (r) => <span className="text-sm text-muted-foreground">{r.detail}</span> },
    {
      key: "severity", label: "Severity",
      render: (r) => <Badge variant="outline" className={SEVERITY_CLASS[r.severity]}>{r.severity}</Badge>,
    },
    {
      key: "action", label: "", sortable: false, hideable: false,
      render: (r) => (
        <Button asChild size="sm" variant="ghost">
          <Link to={r.link} target={r.link.startsWith("/admin") ? undefined : "_blank"} rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </Button>
      ),
    },
  ];

  // sort filtered by severity
  const sorted = useMemo(() => [...filtered].sort((a, b) => severityRank(a.severity) - severityRank(b.severity)), [filtered]);
  const codes = Object.keys(WARNING_META) as WarningCode[];

  return (
    <div className="space-y-6 p-1">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Smart Warnings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automated quality, lifecycle, and risk checks across every module. Click a card to drill into one warning type.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Rescan
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="pt-5"><div className="text-xs uppercase tracking-wider text-muted-foreground">Total</div><div className="text-2xl font-semibold mt-1">{stats.total}</div></CardContent></Card>
        <Card><CardContent className="pt-5"><div className="text-xs uppercase tracking-wider text-muted-foreground">High</div><div className="text-2xl font-semibold mt-1 text-rose-600">{stats.high}</div></CardContent></Card>
        <Card><CardContent className="pt-5"><div className="text-xs uppercase tracking-wider text-muted-foreground">Medium</div><div className="text-2xl font-semibold mt-1 text-amber-600">{stats.med}</div></CardContent></Card>
        <Card><CardContent className="pt-5"><div className="text-xs uppercase tracking-wider text-muted-foreground">Low</div><div className="text-2xl font-semibold mt-1 text-sky-600">{stats.low}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Warnings by type</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
            <button
              onClick={() => setActiveCode("all")}
              className={`text-left border rounded-lg p-3 transition hover:border-foreground/30 ${activeCode === "all" ? "border-primary ring-1 ring-primary/40" : ""}`}
            >
              <div className="text-xs font-medium">All warnings</div>
              <div className="mt-1 text-xl font-semibold">{issues.length}</div>
            </button>
            {codes.map((code) => {
              const list = byCode[code] || [];
              const Icon = WARNING_META[code].icon;
              const high = list.filter((x) => x.severity === "high").length;
              return (
                <button
                  key={code}
                  onClick={() => setActiveCode(code)}
                  className={`text-left border rounded-lg p-3 transition hover:border-foreground/30 ${activeCode === code ? "border-primary ring-1 ring-primary/40" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium leading-tight">{WARNING_META[code].label}</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-xl font-semibold">{list.length}</span>
                    {list.length === 0
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      : high > 0 && <span className="text-[11px] text-rose-600">{high} high</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="all">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">All ({sorted.length})</TabsTrigger>
          {Object.keys(MODULE_ICON).map((mod) => (
            <TabsTrigger key={mod} value={mod}>{mod} ({(byModule[mod] || []).filter((x) => activeCode === "all" || x.code === activeCode).length})</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <AdminDataTable<Issue>
            rows={sorted} columns={columns} loading={loading}
            searchKeys={["title", "detail", "module"]}
            empty={activeCode === "all" ? "All clean — no warnings detected." : `No "${WARNING_META[activeCode as WarningCode].label}" warnings.`}
            exportName="warnings"
          />
        </TabsContent>
        {Object.keys(MODULE_ICON).map((mod) => (
          <TabsContent key={mod} value={mod} className="mt-4">
            <AdminDataTable<Issue>
              rows={(byModule[mod] || []).filter((x) => activeCode === "all" || x.code === activeCode).sort((a, b) => severityRank(a.severity) - severityRank(b.severity))}
              columns={columns} loading={loading}
              searchKeys={["title", "detail"]}
              empty={`No warnings for ${mod}.`}
              exportName={`warnings-${mod.toLowerCase()}`}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
