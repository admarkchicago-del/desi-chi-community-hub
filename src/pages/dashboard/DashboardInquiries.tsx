import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  MessageSquare, Mail, Phone, ExternalLink, Loader2, AlertTriangle, ArrowLeft, Search, CheckCheck, Reply, Archive,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EmptyState from "@/components/dashboard/EmptyState";
import { useSellerInquiries } from "@/hooks/useSellerInquiries";
import {
  setInquiryStatus, INQUIRY_STATUS_LABELS, INQUIRY_TYPE_LABELS,
  type InquiryStatus, type SellerInquiry,
} from "@/lib/marketplace/inquiries";

const TABS: (InquiryStatus | "all")[] = ["all", "new", "read", "replied", "closed"];

export default function DashboardInquiries() {
  const { inquiries, loading, error, reload, counts } = useSellerInquiries();
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      inquiries.filter((i) => {
        if (tab !== "all" && i.status !== tab) return false;
        if (!q) return true;
        const t = q.toLowerCase();
        return (
          i.buyer_name.toLowerCase().includes(t) ||
          i.buyer_email.toLowerCase().includes(t) ||
          (i.listing_title_snapshot || "").toLowerCase().includes(t) ||
          i.message.toLowerCase().includes(t)
        );
      }),
    [inquiries, tab, q],
  );

  const act = async (id: string, status: InquiryStatus, msg: string) => {
    setBusy(id);
    try {
      await setInquiryStatus(id, status);
      toast.success(msg);
      await reload();
    } catch (e: any) {
      toast.error(e?.message || "That action was not permitted.");
    }
    setBusy(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <Link to="/dashboard/marketplace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Marketplace
        </Link>
        <h1 className="text-2xl font-bold tracking-tight mt-1">Inquiries</h1>
        <p className="text-sm text-muted-foreground">Buyers who messaged you about your listings.</p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="flex-wrap h-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {t === "all" ? "All" : INQUIRY_STATUS_LABELS[t as InquiryStatus]}
              <span className="ml-1.5 text-[11px] text-muted-foreground">{counts[t] || 0}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="my-3 relative max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search inquiries…" className="pl-8 h-9" />
        </div>

        <TabsContent value={tab}>
          {loading ? (
            <div className="py-16 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : error ? (
            <EmptyState icon={AlertTriangle} title="Could not load inquiries" description={error} ctaLabel="Try again" onCta={reload} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No inquiries yet"
              description="When a buyer messages you about a listing, it shows up here."
              ctaLabel="View my listings"
              ctaHref="/dashboard/marketplace"
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((i) => (
                <InquiryRow key={i.id} inquiry={i} busy={busy === i.id} onAct={act} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InquiryRow({
  inquiry: i,
  busy,
  onAct,
}: {
  inquiry: SellerInquiry;
  busy: boolean;
  onAct: (id: string, status: InquiryStatus, msg: string) => void;
}) {
  const replyHref = `mailto:${i.buyer_email}?subject=${encodeURIComponent(
    `Re: ${i.listing_title_snapshot || "your DesiHerald inquiry"}`,
  )}`;

  return (
    <Card className={i.status === "new" ? "border-primary/40" : undefined}>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{i.buyer_name}</span>
              <span className="text-[10px] uppercase tracking-wide font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                {INQUIRY_STATUS_LABELS[i.status]}
              </span>
              <span className="text-xs text-muted-foreground">{INQUIRY_TYPE_LABELS[i.inquiry_type]}</span>
            </div>
            <Link to={`/marketplace/listing/${i.listing_id}`} className="text-sm text-primary hover:underline inline-flex items-center gap-1">
              {i.listing_title_snapshot || "View listing"} <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <span className="text-xs text-muted-foreground shrink-0">{new Date(i.created_at).toLocaleString()}</span>
        </div>

        <p className="text-sm text-foreground/80 whitespace-pre-wrap">{i.message}</p>

        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
          <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{i.buyer_email}</span>
          {i.buyer_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{i.buyer_phone}</span>}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <Button asChild size="sm" className="h-7 text-xs" onClick={() => i.status === "new" && onAct(i.id, "read", "Marked as read.")}>
            <a href={replyHref}><Reply className="h-3 w-3 mr-1" />Reply by email</a>
          </Button>
          {i.status !== "replied" && i.status !== "closed" && (
            <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onAct(i.id, "replied", "Marked as replied.")}>
              <CheckCheck className="h-3 w-3 mr-1" />Mark replied
            </Button>
          )}
          {i.status === "new" && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={() => onAct(i.id, "read", "Marked as read.")}>
              Mark read
            </Button>
          )}
          {i.status !== "closed" && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={busy} onClick={() => onAct(i.id, "closed", "Inquiry closed.")}>
              <Archive className="h-3 w-3 mr-1" />Close
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
