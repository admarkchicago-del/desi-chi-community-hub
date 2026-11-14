import { useEffect, useMemo, useState } from "react";
import ModuleManager from "@/components/admin/ModuleManager";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Mail, Phone, MessageCircle, Flag, ShieldAlert, Star, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { moderateListing, setListingFeatured, STATUS_TO_ACTION } from "@/lib/marketplace/moderation";

const fmtPrice = (cents?: number | null, currency = "USD") =>
  cents == null ? null : new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);

const PROHIBITED = [
  "weapon", "gun", "ammo", "drug", "cocaine", "heroin", "meth", "stolen",
  "counterfeit", "fake id", "passport", "ssn", "escort", "adult service",
];

const isAllCaps = (s?: string | null) => !!s && s.length > 8 && s === s.toUpperCase() && /[A-Z]/.test(s);

const detectProhibited = (r: any): string[] => {
  const text = `${r.title || ""} ${r.description || ""}`.toLowerCase();
  return PROHIBITED.filter((kw) => text.includes(kw));
};

const spamRiskScore = (r: any): { score: number; reasons: string[] } => {
  const reasons: string[] = [];
  let score = 0;
  if (isAllCaps(r.title)) { score += 25; reasons.push("Title is ALL CAPS"); }
  if ((r.title || "").match(/!{2,}/)) { score += 10; reasons.push("Excessive punctuation"); }
  if ((r.description || "").match(/(https?:\/\/[^\s]+){2,}/i)) { score += 20; reasons.push("Multiple URLs in description"); }
  if (r.price_cents != null && r.price_cents > 0 && r.price_cents < 100) { score += 15; reasons.push("Suspiciously low price"); }
  if (!Array.isArray(r.images) || r.images.length === 0) { score += 10; reasons.push("No images"); }
  if ((r.report_count || 0) >= 1) { score += 25 + Math.min(25, (r.report_count - 1) * 10); reasons.push(`${r.report_count} user report${r.report_count === 1 ? "" : "s"}`); }
  if (detectProhibited(r).length > 0) { score += 50; reasons.push("Prohibited keywords"); }
  return { score: Math.min(100, score), reasons };
};

const dupKey = (r: any) =>
  `${(r.title || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 30)}|${(r.city || "").toLowerCase()}`;

export default function AdminMarketplaceNew() {
  const [sellers, setSellers] = useState<Map<string, any>>(new Map());
  const [allRows, setAllRows] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [sp, lt] = await Promise.all([
        supabase.from("seller_profiles").select("user_id, display_name, avatar_url, rating, listings_count, badge, identity_verified, email_verified, phone_verified, business_verified"),
        supabase.from("classifieds_listings").select("id, title, city, seller_id, status, report_count").limit(2000),
      ]);
      setSellers(new Map((sp.data || []).map((r: any) => [r.user_id, r])));
      setAllRows(lt.data || []);
    })();
  }, []);

  const dupIndex = useMemo(() => {
    const map = new Map<string, number>();
    allRows.forEach((r) => {
      const k = dupKey(r);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return map;
  }, [allRows]);

  const sellerListingCounts = useMemo(() => {
    const m = new Map<string, number>();
    allRows.forEach((r) => { if (r.seller_id) m.set(r.seller_id, (m.get(r.seller_id) || 0) + 1); });
    return m;
  }, [allRows]);

  const sellerReportTotals = useMemo(() => {
    const m = new Map<string, number>();
    allRows.forEach((r) => { if (r.seller_id) m.set(r.seller_id, (m.get(r.seller_id) || 0) + (r.report_count || 0)); });
    return m;
  }, [allRows]);

  return (
    <ModuleManager
      config={{
        table: "classifieds_listings",
        module: "marketplace",
        title: "Marketplace & Classifieds",
        description: "Manage listings, sellers, reports, spam risk, and featured placements.",
        selectFields:
          "id, title, status, category, subcategory, price_cents, currency, condition, listing_type, seller_id, business_id, city, state, neighborhood, is_featured, is_urgent, featured_tier, created_at, published_at, expires_at, expired_at, renewed_at, renewal_count, images, description, contact_email, contact_phone, contact_whatsapp, views_count, inquiry_count, report_count, moderation_notes",
        searchKeys: ["title", "city", "category", "description"],
        orderBy: { column: "created_at" },
        statuses: ["draft", "pending", "active", "sold", "rejected", "suspended", "expired", "archived", "spam"],
        featureColumn: "is_featured",
        publicPath: (r) => (r.id ? `/marketplace/listing/${r.id}` : null),
        // Status + featured are authority-owned: routed through SECURITY DEFINER RPCs
        // that enforce Marketplace RBAC and write the admin audit log.
        setStatusOverride: async (row, status) => {
          const action = STATUS_TO_ACTION[status];
          if (!action) throw new Error(`"${status}" can only be set by the seller or the system.`);
          // Pass the status this moderator saw — stale decisions are rejected server-side.
          await moderateListing(row.id, action, undefined, row.status);
        },
        toggleFeatureOverride: async (row, next) => {
          await setListingFeatured(row.id, next);
        },
        bulkActions: (reload) => [
          {
            label: "Approve",
            icon: <ShieldAlert className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              for (const r of rows) {
                try { await moderateListing(r.id, "approve"); } catch (e: any) { toast.error(e?.message || "Approve failed"); break; }
              }
              await reload();
            },
          },
          {
            label: "Reject",
            variant: "destructive",
            icon: <Flag className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              for (const r of rows) {
                try { await moderateListing(r.id, "reject", "Rejected in bulk review"); } catch (e: any) { toast.error(e?.message || "Reject failed"); break; }
              }
              await reload();
            },
          },
          {
            label: "Mark spam",
            variant: "destructive",
            icon: <ShieldAlert className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              for (const r of rows) {
                try { await moderateListing(r.id, "spam", "Flagged as spam"); } catch (e: any) { toast.error(e?.message || "Action failed"); break; }
              }
              await reload();
            },
          },
          {
            label: "Reset reports",
            icon: <Flag className="h-3.5 w-3.5 mr-1" />,
            run: async (rows) => {
              const ids = rows.map((r) => r.id);
              const { error } = await supabase.from("classifieds_listings").update({ report_count: 0 } as any).in("id", ids);
              if (error) { toast.error(error.message); return; }
              await reload();
            },
          },
        ],

        extraColumns: [
          {
            key: "_seller",
            label: "Seller",
            render: (r) => {
              const s = sellers.get(r.seller_id);
              // A seller can publish before completing a profile — show who it is
              // anyway so staff can still moderate and follow up.
              if (!s) return (
                <span className="text-xs text-muted-foreground">
                  <span className="italic">No profile</span>
                  <span className="ml-1 font-mono">{String(r.seller_id).slice(0, 8)}</span>
                </span>
              );
              return (
                <span className="inline-flex items-center gap-1.5">
                  {s.avatar_url
                    ? <img src={s.avatar_url} alt="" className="h-5 w-5 rounded-full object-cover" />
                    : <span className="h-5 w-5 rounded-full bg-muted" />}
                  <span className="truncate max-w-[120px]">{s.display_name || "Seller"}</span>
                  {s.identity_verified && <Badge variant="secondary" className="text-[10px] px-1 py-0">✓</Badge>}
                </span>
              );
            },
          },
          { key: "category", label: "Category", render: (r) => r.category || "—" },
          {
            key: "_price",
            label: "Price",
            render: (r) => fmtPrice(r.price_cents, r.currency) || <span className="text-muted-foreground text-xs">—</span>,
          },
          {
            key: "_location",
            label: "Location",
            render: (r) => [r.city, r.state].filter(Boolean).join(", ") || "—",
          },
          {
            key: "_images",
            label: "Photos",
            render: (r) => Array.isArray(r.images) && r.images.length > 0
              ? <span className="text-xs">{r.images.length}</span>
              : <Badge variant="outline" className="text-[10px]"><AlertTriangle className="h-2.5 w-2.5 mr-0.5" />None</Badge>,
          },
          {
            key: "_reports",
            label: "Reports",
            render: (r) => (r.report_count || 0) > 0
              ? <Badge className="bg-rose-500 hover:bg-rose-500"><Flag className="h-3 w-3 mr-0.5" />{r.report_count}</Badge>
              : <span className="text-muted-foreground text-xs">0</span>,
          },
          {
            key: "_risk",
            label: "Spam risk",
            render: (r) => {
              const { score } = spamRiskScore(r);
              const tone = score >= 60 ? "bg-rose-500 hover:bg-rose-500" : score >= 30 ? "bg-amber-500 hover:bg-amber-500" : "";
              if (score === 0) return <span className="text-muted-foreground text-xs">Low</span>;
              return <Badge className={tone}>{score}</Badge>;
            },
          },
          {
            key: "expires_at",
            label: "Lifecycle",
            render: (r) => {
              if (!r.expires_at) return <span className="text-muted-foreground text-xs">No expiry</span>;
              const d = new Date(r.expires_at);
              const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
              const tone = days <= 0 ? "text-rose-600 font-semibold" : days <= 7 ? "text-amber-600 font-semibold" : "";
              return (
                <span className={`text-xs ${tone}`}>
                  {days <= 0 ? "Expired" : days <= 7 ? `Expiring · ${days}d` : d.toLocaleDateString()}
                  {r.renewal_count > 0 ? ` · ${r.renewal_count}×renewed` : ""}
                </span>
              );
            },
          },
        ],
        detailFields: [
          { label: "Approval status", render: (r) => <Badge variant="outline" className="capitalize">{r.status}</Badge> },
          { label: "Seller", render: (r) => {
            const s = sellers.get(r.seller_id);
            if (!s) return (
              <div className="text-xs text-muted-foreground">
                <div>Seller has not completed a profile yet.</div>
                <div className="font-mono">{String(r.seller_id).slice(0, 8)}</div>
                {r.contact_email && <div>{r.contact_email}</div>}
              </div>
            );
            const sellerListings = sellerListingCounts.get(r.seller_id) || 0;
            const sellerReports = sellerReportTotals.get(r.seller_id) || 0;
            const suspicious = sellerReports >= 3 || (sellerListings >= 8 && !s.identity_verified);
            return (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {s.avatar_url && <img src={s.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />}
                  <div>
                    <div className="font-medium">{s.display_name || "Seller"}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {sellerListings} listing{sellerListings === 1 ? "" : "s"}
                      {s.rating ? ` · ${Number(s.rating).toFixed(1)}★` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {s.identity_verified && <Badge variant="secondary" className="text-[10px]">ID verified</Badge>}
                  {s.business_verified && <Badge variant="secondary" className="text-[10px]">Business</Badge>}
                  {s.email_verified && <Badge variant="outline" className="text-[10px]">Email</Badge>}
                  {s.phone_verified && <Badge variant="outline" className="text-[10px]">Phone</Badge>}
                  {suspicious && <Badge className="bg-rose-500 hover:bg-rose-500 text-[10px]"><ShieldAlert className="h-2.5 w-2.5 mr-0.5" />Suspicious</Badge>}
                </div>
              </div>
            );
          }},
          { label: "Category", render: (r) => [r.category, r.subcategory].filter(Boolean).join(" · ") || "—" },
          { label: "Price", render: (r) => fmtPrice(r.price_cents, r.currency) || <span className="text-muted-foreground">Free / Not set</span> },
          { label: "Condition", render: (r) => r.condition ? <Badge variant="outline" className="capitalize">{r.condition}</Badge> : "—" },
          { label: "Location", render: (r) => [r.neighborhood, r.city, r.state].filter(Boolean).join(", ") || "—" },
          { label: "Images", render: (r) => Array.isArray(r.images) && r.images.length > 0
            ? (
              <div className="flex flex-wrap gap-1.5">
                {(r.images as string[]).slice(0, 6).map((src, i) => (
                  <img key={i} src={src} alt="" className="h-14 w-14 rounded object-cover border border-border" />
                ))}
                {r.images.length > 6 && <span className="text-xs text-muted-foreground self-center">+{r.images.length - 6}</span>}
              </div>
            )
            : <span className="text-rose-600 text-xs">No images uploaded</span>,
          },
          { label: "Description", render: (r) => r.description
            ? <p className="text-sm whitespace-pre-wrap line-clamp-6">{r.description}</p>
            : <span className="text-muted-foreground">—</span> },
          { label: "Contact method", render: (r) => (
            <div className="flex flex-wrap gap-1.5">
              {r.contact_email && <a href={`mailto:${r.contact_email}`} className="text-xs px-2 py-1 rounded bg-muted hover:bg-muted/70 inline-flex items-center gap-1"><Mail className="h-3 w-3" />Email</a>}
              {r.contact_phone && <a href={`tel:${r.contact_phone}`} className="text-xs px-2 py-1 rounded bg-muted hover:bg-muted/70 inline-flex items-center gap-1"><Phone className="h-3 w-3" />Phone</a>}
              {r.contact_whatsapp && <span className="text-xs px-2 py-1 rounded bg-muted inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />WhatsApp</span>}
              {!r.contact_email && !r.contact_phone && !r.contact_whatsapp && <span className="text-rose-600 text-xs">No contact method</span>}
            </div>
          )},
          { label: "Reports", render: (r) => (r.report_count || 0) > 0
            ? <div className="flex items-center gap-2"><Badge className="bg-rose-500 hover:bg-rose-500"><Flag className="h-3 w-3 mr-1" />{r.report_count} report{r.report_count === 1 ? "" : "s"}</Badge><Link to={`/admin/reports?listing=${r.id}`} className="text-xs text-primary underline">View →</Link></div>
            : <span className="text-muted-foreground text-xs">No reports</span> },
          { label: "Spam risk", render: (r) => {
            const { score, reasons } = spamRiskScore(r);
            if (score === 0) return <span className="text-emerald-600 text-xs">Low risk</span>;
            const tone = score >= 60 ? "bg-rose-500 hover:bg-rose-500" : score >= 30 ? "bg-amber-500 hover:bg-amber-500" : "";
            return (
              <div className="space-y-1">
                <Badge className={tone}>Score {score}/100</Badge>
                <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-0.5">
                  {reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            );
          }},
          { label: "Featured boost", render: (r) => (
            <div className="flex flex-wrap items-center gap-2">
              {r.is_featured ? <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge> : <Badge variant="outline">Not featured</Badge>}
              {r.featured_tier && <Badge variant="secondary" className="capitalize">{r.featured_tier} tier</Badge>}
              {r.is_urgent && <Badge className="bg-rose-500 hover:bg-rose-500">Urgent</Badge>}
            </div>
          )},
          { label: "Expiration", render: (r) => {
            if (!r.expires_at) return <span className="text-muted-foreground">No expiration</span>;
            const d = new Date(r.expires_at);
            const expired = d < new Date();
            return <span className={expired ? "text-rose-600 font-semibold" : ""}>{d.toLocaleString()}{expired ? " · expired" : ""}</span>;
          }},
          { label: "Stats", render: (r) => (
            <span className="text-xs text-muted-foreground">
              {r.views_count || 0} views · {r.inquiry_count || 0} inquiries
            </span>
          )},
          { label: "Moderation notes", render: (r) => r.moderation_notes
            ? <p className="text-xs whitespace-pre-wrap rounded-md bg-muted/50 p-2">{r.moderation_notes}</p>
            : <span className="text-muted-foreground text-xs">No notes</span> },
          { label: "Created", render: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
        ],
        qualityChecks: (r) => {
          const i: { label: string; severity?: "warn" | "error" }[] = [];
          if (!r.category) i.push({ label: "Missing category" });
          if (r.price_cents == null) i.push({ label: "No price" });
          if (!Array.isArray(r.images) || r.images.length === 0) i.push({ label: "Missing image", severity: "error" });
          if (!r.contact_email && !r.contact_phone && !r.contact_whatsapp) i.push({ label: "No contact method", severity: "error" });
          if (r.expires_at && new Date(r.expires_at) < new Date()) i.push({ label: "Already expired" });
          if ((r.report_count || 0) > 0) i.push({ label: `Reported listing (${r.report_count})`, severity: "error" });

          // Suspicious seller
          const sellerReports = sellerReportTotals.get(r.seller_id) || 0;
          const sellerListings = sellerListingCounts.get(r.seller_id) || 0;
          const s = sellers.get(r.seller_id);
          if (sellerReports >= 3) i.push({ label: `Suspicious seller (${sellerReports} reports across listings)`, severity: "error" });
          else if (sellerListings >= 8 && s && !s.identity_verified) i.push({ label: "Suspicious seller (unverified, many listings)", severity: "warn" });

          // Duplicate
          const k = dupKey(r);
          if ((dupIndex.get(k) || 0) > 1) i.push({ label: "Duplicate listing possible (same title + city)", severity: "warn" });

          // Prohibited content
          const banned = detectProhibited(r);
          if (banned.length > 0) i.push({ label: `Prohibited content: "${banned.join(", ")}"`, severity: "error" });

          // Spam risk summary
          const { score } = spamRiskScore(r);
          if (score >= 60) i.push({ label: `High spam risk (${score}/100)`, severity: "error" });

          return i;
        },
      }}
    />
  );
}
