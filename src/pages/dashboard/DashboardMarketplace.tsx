import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Store, Plus, Pencil, Send, CheckCircle2, Archive, Search, Eye, Bookmark,
  MessageSquare, MousePointerClick, Trash2, Undo2, ExternalLink, AlertTriangle, Loader2,
  RefreshCw, CalendarClock, Bell, BarChart3,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Megaphone } from "lucide-react";
import PromoteListingDialog from "@/components/marketplace/PromoteListingDialog";
import { Input } from "@/components/ui/input";
import StatusBadge from "@/components/dashboard/StatusBadge";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import { useSellerListings } from "@/hooks/useSellerListings";
import { setListingStatus, deleteDraft, type SellerListing } from "@/lib/marketplace/listings";
import { MARKETPLACE_STATUS_LABELS } from "@/lib/marketplace/status";
import {
  canRenew, expiryLabel, isExpiringSoon, renewListing,
  fetchListingNotifications, markListingNotificationRead, type ListingNotification,
} from "@/lib/marketplace/lifecycle";

/** "Expiring soon" is derived from `expires_at` — it is deliberately not a database status. */
const TABS = ["all", "draft", "pending", "active", "expiring", "expired", "sold", "rejected", "suspended", "archived"] as const;
type TabKey = (typeof TABS)[number];

const TAB_LABEL = (t: TabKey) =>
  t === "all" ? "All" : t === "expiring" ? "Expiring soon" : MARKETPLACE_STATUS_LABELS[t];

export default function DashboardMarketplace() {
  const { listings, loading, error, reload, counts, totals } = useSellerListings();
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notifs, setNotifs] = useState<ListingNotification[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchListingNotifications(10)
      .then((rows) => setNotifs(rows.filter((n) => !n.read_at)))
      .catch(() => setNotifs([]));
  }, [listings.length]);

  const tabCount = (t: TabKey) =>
    t === "all" ? listings.length : t === "expiring" ? listings.filter(isExpiringSoon).length : counts[t] || 0;

  const filtered = useMemo(
    () =>
      listings.filter((l) => {
        if (tab === "expiring" ? !isExpiringSoon(l) : tab !== "all" && l.status !== tab) return false;
        if (q && !l.title.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      }),
    [listings, tab, q],
  );

  const needsAttention = listings.filter((l) => l.status === "rejected" || l.status === "expired");

  const dismissNotif = async (id: string) => {
    setNotifs((n) => n.filter((x) => x.id !== id));
    try { await markListingNotificationRead(id); } catch { /* non-authoritative */ }
  };

  const act = async (id: string, fn: () => Promise<unknown>, msg: string) => {
    setBusy(id);
    try {
      await fn();
      toast.success(msg);
      await reload();
    } catch (e: any) {
      toast.error(e?.message || "That action was not permitted.");
    }
    setBusy(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
          <p className="text-sm text-muted-foreground">Your listings, their review status, and how they perform.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/dashboard/marketplace/performance"><BarChart3 className="h-4 w-4 mr-1.5" />Performance</Link></Button>
          <Button asChild variant="outline"><Link to="/dashboard/marketplace/inquiries"><MessageSquare className="h-4 w-4 mr-1.5" />Inquiries</Link></Button>
          <Button asChild><Link to="/marketplace/new"><Plus className="h-4 w-4 mr-1.5" />Post listing</Link></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={Store} label="Active listings" value={counts.active || 0} hint="visible to buyers" />
        <StatCard icon={Eye} label="Total views" value={totals.views} hint="all listings" />
        <StatCard icon={MousePointerClick} label="Contact clicks" value={totals.contacts} hint="phone, WhatsApp, email" />
        <Link to="/dashboard/marketplace/inquiries">
          <StatCard icon={MessageSquare} label="Inquiries" value={totals.inquiries} hint="from buyers" />
        </Link>
      </div>

      {(counts.active || 0) === 0 && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4 space-y-2 text-sm">
            <p className="font-medium">How selling works here</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li><strong>Create your listing</strong> — title, a clear description, price, location and at least one photo.</li>
              <li><strong>Submit it for review</strong> — our team checks it, usually within one business day.</li>
              <li><strong>Once approved</strong>, buyers can find it and contact you. Replies live in your Inquiries page.</li>
            </ol>
            <p className="text-muted-foreground">
              Listings stay live for 45 days. We warn you before one expires so you can renew it in a click, and every
              listing must follow the <Link to="/marketplace/guidelines" className="underline">Marketplace guidelines</Link>.
            </p>
          </CardContent>
        </Card>
      )}




      {notifs.length > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center gap-2 font-medium text-primary">
              <Bell className="h-4 w-4" /> Listing updates
            </div>
            {notifs.slice(0, 4).map((n) => (
              <div key={n.id} className="text-sm flex items-center justify-between gap-3">
                <span className="truncate"><strong>{n.title}</strong>{n.body ? ` — ${n.body}` : ""}</span>
                <div className="flex gap-1 shrink-0">
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => navigate(`/dashboard/marketplace/${n.listing_id}`)}>
                    Open
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => dismissNotif(n.id)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {needsAttention.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center gap-2 font-medium text-amber-800">
              <AlertTriangle className="h-4 w-4" /> {needsAttention.length} listing{needsAttention.length > 1 ? "s need" : " needs"} your attention
            </div>
            {needsAttention.slice(0, 3).map((l) => (
              <div key={l.id} className="text-sm flex items-center justify-between gap-3">
                <span className="truncate">
                  <strong>{l.title}</strong>
                  {l.status === "rejected"
                    ? ` — rejected${l.moderation_reason ? `: ${l.moderation_reason}` : ""}`
                    : " — expired"}
                </span>
                <Button size="sm" variant="outline" className="h-7 text-xs shrink-0" onClick={() => navigate(`/dashboard/marketplace/${l.id}`)}>
                  {l.status === "expired" ? "Review & renew" : "Fix & resubmit"}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="flex-wrap h-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {TAB_LABEL(t)}
              <span className="ml-1.5 text-[11px] text-muted-foreground">{tabCount(t)}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="my-3 relative max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search listings…" className="pl-8 h-9" />
        </div>

        <TabsContent value={tab}>
          {loading ? (
            <div className="py-16 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : error ? (
            <EmptyState icon={AlertTriangle} title="Could not load your listings" description={error} ctaLabel="Try again" onCta={reload} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Store}
              title={tab === "all" ? "No listings yet" : "Nothing here"}
              description="Post something for sale and reach buyers in your community."
              ctaLabel="Post a listing"
              ctaHref="/marketplace/new"
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  busy={busy === l.id}
                  onEdit={() => navigate(`/dashboard/marketplace/${l.id}`)}
                  onSubmit={() => act(l.id, () => setListingStatus(l.id, "pending"), "Sent for review.")}
                  onWithdraw={() => act(l.id, () => setListingStatus(l.id, "draft"), "Moved back to drafts.")}
                  onSold={() => act(l.id, () => setListingStatus(l.id, "sold"), "Marked as sold.")}
                  onArchive={() => act(l.id, () => setListingStatus(l.id, "archived"), "Listing archived.")}
                  onRestore={() => act(l.id, () => setListingStatus(l.id, "draft"), "Restored as a draft.")}
                  onDelete={() => act(l.id, () => deleteDraft(l.id), "Draft deleted.")}
                  onRenew={() => act(l.id, async () => {
                    const res = await renewListing(l.id);
                    return res;
                  }, "Listing renewed.")}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface CardProps {
  listing: SellerListing;
  busy: boolean;
  onEdit: () => void;
  onSubmit: () => void;
  onWithdraw: () => void;
  onSold: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onRenew: () => void;
}

function ListingCard({ listing: l, busy, onEdit, onSubmit, onWithdraw, onSold, onArchive, onRestore, onDelete, onRenew }: CardProps) {
  const image = Array.isArray(l.images) && l.images.length
    ? (typeof l.images[0] === "string" ? l.images[0] : l.images[0]?.url)
    : null;
  const expiring = isExpiringSoon(l);
  const timing = expiryLabel(l);
  // Promotion is offered only on live listings; the dialog re-checks
  // eligibility server-side before any money is taken.
  const [promoteOpen, setPromoteOpen] = useState(false);

  return (
    <Card className="overflow-hidden">
      <div className="h-32 bg-gradient-to-br from-muted to-muted/40 flex items-center justify-center text-muted-foreground">
        {image ? <img src={image} alt={l.title} className="h-full w-full object-cover" /> : <Store className="h-8 w-8 opacity-30" />}
      </div>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={l.status as any} />
          {expiring && (
            <span className="text-[10px] uppercase tracking-wide font-semibold text-amber-700 bg-amber-500/15 px-1.5 py-0.5 rounded">
              Expiring soon
            </span>
          )}
          {l.is_featured && <span className="text-[10px] uppercase tracking-wide font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">Featured</span>}
        </div>
        <h3 className="font-semibold mt-1.5 line-clamp-1">{l.title}</h3>
        <div className="text-lg font-bold text-primary">
          {l.price_cents == null ? "Contact for price" : `$${(l.price_cents / 100).toLocaleString()}`}
        </div>
        <div className="text-xs text-muted-foreground">
          {l.category}{l.city ? ` · ${l.city}` : ""}{l.state ? `, ${l.state}` : ""}
        </div>

        {(l.published_at || timing) && (
          <div className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1.5 flex-wrap">
            <CalendarClock className="h-3 w-3" />
            {l.published_at && <span>Published {new Date(l.published_at).toLocaleDateString()}</span>}
            {timing && <span className={expiring || l.status === "expired" ? "text-amber-700 font-medium" : ""}>· {timing}</span>}
            {l.renewal_count > 0 && <span>· renewed {l.renewal_count}×</span>}
          </div>
        )}

        {l.status === "rejected" && l.moderation_reason && (
          <p className="text-xs mt-2 rounded-md bg-rose-500/10 text-rose-700 px-2 py-1.5">
            Reviewer note: {l.moderation_reason}
          </p>
        )}
        {l.status === "suspended" && (
          <p className="text-xs mt-2 rounded-md bg-rose-500/10 text-rose-700 px-2 py-1.5">
            Suspended by our team{l.moderation_reason ? `: ${l.moderation_reason}` : ""}. Contact support to appeal.
          </p>
        )}
        {l.status === "pending" && (
          <p className="text-xs mt-2 text-muted-foreground">In review — we usually respond within a few hours.</p>
        )}

        <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-2">
          <span>{l.views_count} views</span>
          <span>{l.inquiry_count} inq.</span>
          <span>{l.saves_count} saved</span>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy || l.status === "suspended"} onClick={onEdit}>
            <Pencil className="h-3 w-3 mr-1" />Edit
          </Button>
          {(l.status === "active" || l.status === "sold") && (
            <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
              <Link to={`/marketplace/listing/${l.id}`}><ExternalLink className="h-3 w-3 mr-1" />View</Link>
            </Button>
          )}
          {canRenew(l) && (
            <Button size="sm" variant="ghost" className="h-7 text-xs text-primary" disabled={busy} onClick={onRenew}>
              <RefreshCw className="h-3 w-3 mr-1" />Renew
            </Button>
          )}
          {(l.status === "draft" || l.status === "rejected") && (
            <Button size="sm" variant="ghost" className="h-7 text-xs text-primary" disabled={busy} onClick={onSubmit}>
              <Send className="h-3 w-3 mr-1" />Submit for review
            </Button>
          )}
          {l.status === "pending" && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={onWithdraw}>
              <Undo2 className="h-3 w-3 mr-1" />Withdraw
            </Button>
          )}
          {l.status === "active" && (
            <Button size="sm" variant="ghost" className="h-7 text-xs text-primary" disabled={busy} onClick={() => setPromoteOpen(true)}>
              <Megaphone className="h-3 w-3 mr-1" />Promote
            </Button>
          )}
          {l.status === "active" && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={onSold}>
              <CheckCircle2 className="h-3 w-3 mr-1" />Mark sold
            </Button>
          )}
          {l.status === "archived" ? (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={onRestore}>
              <Undo2 className="h-3 w-3 mr-1" />Restore
            </Button>
          ) : l.status === "draft" ? (
            <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" disabled={busy} onClick={onDelete}>
              <Trash2 className="h-3 w-3 mr-1" />Delete
            </Button>
          ) : (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={onArchive}>
              <Archive className="h-3 w-3 mr-1" />Archive
            </Button>
          )}
        </div>
      </CardContent>
      <PromoteListingDialog
        open={promoteOpen}
        onOpenChange={setPromoteOpen}
        listingId={l.id}
        listingTitle={l.title}
      />
    </Card>
  );
}
