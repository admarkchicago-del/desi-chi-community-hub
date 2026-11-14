/**
 * Canonical Reels creator workspace (R3).
 * 100% server-authored data: `reels_creator_list` / `reels_creator_counts`.
 * No fixtures, no localStorage state, no fabricated engagement metrics.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import EmptyState from "@/components/dashboard/EmptyState";
import { toast } from "@/hooks/use-toast";
import { Archive, Megaphone, ExternalLink, Film, Loader2, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  CREATOR_FILTERS, CREATOR_PAGE_SIZE, STATUS_META, archiveReel, canEdit, creatorCounts,
  creatorError, deleteDraft, listCreatorReels, reviseReel,
  type CreatorReel, type CreatorReelStatus,
} from "@/lib/reels/creator";
import { resolveReelMedia } from "@/lib/reels/api";
import ReelPerformancePanel from "@/components/reels/ReelPerformancePanel";
import PromoteReelDialog from "@/components/reels/PromoteReelDialog";
import { reelsCommercial, PROMOTION_KIND_LABEL, daysRemaining, type ReelPromotionKind, type ReelPromotionStatus } from "@/lib/reels/commercial";
import { BarChart3 } from "lucide-react";

type FilterKey = "all" | CreatorReelStatus;

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : null;

export default function DashboardReels() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filter = (params.get("status") as FilterKey) || "all";
  const page = Math.max(0, Number(params.get("page") || 0));
  const view = params.get("tab") === "performance" ? "performance" : "manage";

  const [reels, setReels] = useState<CreatorReel[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "delete" | "archive"; reel: CreatorReel } | null>(null);
  /** Paid placements, keyed by reel. Server-authored — the UI never infers one. */
  const [promotions, setPromotions] = useState<Record<string, MyPromotion>>({});
  const [promoteReel, setPromoteReel] = useState<CreatorReel | null>(null);

  const loadPromotions = useCallback(async () => {
    try {
      const rows = await reelsCommercial.mine();
      const map: Record<string, MyPromotion> = {};
      for (const r of rows) map[r.reel_id] = r;
      setPromotions(map);
    } catch {
      // A promotions outage must never hide a creator's reels.
      setPromotions({});
    }
  }, []);

  useEffect(() => { void loadPromotions(); }, [loadPromotions]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pageData, countData] = await Promise.all([
        listCreatorReels({ status: filter === "all" ? null : filter, limit: CREATOR_PAGE_SIZE, offset: page * CREATOR_PAGE_SIZE }),
        creatorCounts(),
      ]);
      setReels(pageData.reels);
      setTotal(pageData.total);
      setCounts(countData);
    } catch (e) {
      setError(creatorError(e, "We couldn’t load your reels. Please refresh."));
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => { void load(); }, [load]);

  const setFilter = (key: FilterKey) => setParams(key === "all" ? {} : { status: key });
  const gotoPage = (n: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(n));
    setParams(next);
  };

  const countFor = (key: FilterKey) => (key === "all" ? counts.all ?? 0 : counts[key] ?? 0);
  const pages = Math.max(1, Math.ceil(total / CREATOR_PAGE_SIZE));

  const act = async (reel: CreatorReel, fn: () => Promise<void>, successMsg: string) => {
    setBusyId(reel.id);
    try {
      await fn();
      toast({ title: successMsg });
      await load();
    } catch (e) {
      toast({ title: "Action failed", description: creatorError(e), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const revise = (reel: CreatorReel) =>
    act(reel, async () => { await reviseReel(reel.id); navigate(`/dashboard/reels/${reel.id}`); }, "Reel reopened for edits");

  const header = (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Reels</h1>
          <p className="text-sm text-muted-foreground">Create, submit and manage your short vertical videos.</p>
        </div>
        <Button asChild><Link to="/dashboard/reels/new"><Plus className="h-4 w-4 mr-1" /> Create Reel</Link></Button>
      </div>
      <div className="flex gap-2 border-b">
        {([["manage", "Manage"], ["performance", "Performance"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              const next = new URLSearchParams(params);
              if (key === "manage") next.delete("tab"); else next.set("tab", key);
              setParams(next);
            }}
            aria-pressed={view === key}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              view === key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {key === "performance" && <BarChart3 className="inline h-3.5 w-3.5 mr-1" />}
            {label}
          </button>
        ))}
      </div>
    </>
  );

  if (view === "performance") {
    return (
      <div className="space-y-6">
        {header}
        <ReelPerformancePanel />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {CREATOR_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${
              filter === f.key ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
            }`}
          >
            {f.label} <span className="opacity-70">{countFor(f.key)}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-4 flex gap-4">
              <Skeleton className="w-20 h-28 rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /><Skeleton className="h-8 w-40" />
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : error ? (
        <Card><CardContent className="p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={() => void load()}><RotateCcw className="h-4 w-4 mr-1" /> Try again</Button>
        </CardContent></Card>
      ) : reels.length === 0 ? (
        <Card><CardContent className="p-0">
          <EmptyState
            icon={Film}
            title={filter === "all" ? "Share your first Reel" : "Nothing here yet"}
            description={filter === "all"
              ? "Upload a short vertical video and submit it for review."
              : "No reels match this filter right now."}
            ctaLabel="Create Reel"
            ctaHref="/dashboard/reels/new"
          />
        </CardContent></Card>
      ) : (
        <ul className="space-y-3">
          {reels.map((r) => (
            <ReelRow
              key={r.id}
              reel={r}
              busy={busyId === r.id}
              onRevise={() => revise(r)}
              promotion={promotions[r.id] ?? null}
              onPromote={() => setPromoteReel(r)}
              onArchive={() => setConfirm({ kind: "archive", reel: r })}
              onDelete={() => setConfirm({ kind: "delete", reel: r })}
            />
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Page {page + 1} of {pages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => gotoPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => gotoPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "delete" ? "Delete this draft?" : "Archive this reel?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "delete"
                ? `“${confirm?.reel.title}” and its uploaded media will be permanently removed. This only works for drafts that were never submitted.`
                : `“${confirm?.reel.title}” will be removed from the public Reels feed immediately. Its review history is kept.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const c = confirm;
                setConfirm(null);
                if (!c) return;
                void act(
                  c.reel,
                  () => (c.kind === "delete" ? deleteDraft(c.reel.id) : archiveReel(c.reel.id)),
                  c.kind === "delete" ? "Draft deleted" : "Reel archived",
                );
              }}
            >
              {confirm?.kind === "delete" ? "Delete draft" : "Archive reel"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {promoteReel && (
        <PromoteReelDialog
          open={!!promoteReel}
          onOpenChange={(v) => { if (!v) setPromoteReel(null); }}
          reelId={promoteReel.id}
          reelTitle={promoteReel.title}
          onPurchased={loadPromotions}
        />
      )}
    </div>
  );
}

export interface MyPromotion {
  reel_id: string;
  promotion_id: string;
  kind: ReelPromotionKind;
  status: ReelPromotionStatus;
  ends_at: string | null;
  effective: boolean;
}

function ReelRow({ reel, busy, promotion, onPromote, onRevise, onArchive, onDelete }: {
  reel: CreatorReel; busy: boolean; promotion: MyPromotion | null;
  onPromote: () => void; onRevise: () => void; onArchive: () => void; onDelete: () => void;
}) {
  const meta = STATUS_META[reel.status];
  const [poster, setPoster] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!reel.thumbnail_path) return;
    resolveReelMedia(reel.thumbnail_path).then((u) => { if (!cancelled) setPoster(u); });
    return () => { cancelled = true; };
  }, [reel.thumbnail_path]);

  const dates = useMemo(() => {
    const bits = [`Created ${fmt(reel.created_at)}`];
    if (reel.submitted_at && reel.status !== "draft") bits.push(`Submitted ${fmt(reel.submitted_at)}`);
    if (reel.published_at && reel.status === "approved") bits.push(`Published ${fmt(reel.published_at)}`);
    if (reel.archived_at && reel.status === "archived") bits.push(`Archived ${fmt(reel.archived_at)}`);
    return bits.join(" · ");
  }, [reel]);

  const deletable = reel.status === "draft" && !reel.submitted_at;

  return (
    <li>
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
          <div
            className="w-20 h-28 shrink-0 rounded-md bg-muted bg-cover bg-center grid place-items-center text-muted-foreground"
            style={poster ? { backgroundImage: `url(${poster})` } : undefined}
            aria-hidden
          >
            {!poster && <Film className="h-5 w-5" />}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium truncate">{reel.title}</p>
                <p className="text-xs text-muted-foreground">{dates}</p>
              </div>
              <Badge variant="outline" className={`${meta.cls} font-normal`}>{meta.label}</Badge>
              {promotion && (
                <Badge variant="outline" className="font-normal">
                  {PROMOTION_KIND_LABEL[promotion.kind]}
                  {promotion.status === "reserved"
                    ? " · awaiting payment"
                    : promotion.effective
                      ? promotion.ends_at ? ` · ${daysRemaining(promotion.ends_at)}d left` : " · running"
                      : " · paused"}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5">{reel.category}</span>
              {reel.location && <span className="rounded bg-muted px-1.5 py-0.5">{reel.location}</span>}
              <span className="rounded bg-muted px-1.5 py-0.5">{reel.source_type === "youtube" ? "YouTube" : "Upload"}</span>
            </div>

            {reel.status === "pending" && (
              <p className="text-xs text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                Under review — editing is locked while our team reviews this reel.
              </p>
            )}
            {promotion && promotion.status === "active" && !promotion.effective && (
              <p className="text-xs text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                Your paid placement is paused because this reel isn't publicly live right now. It resumes as soon as
                the reel is published again.
              </p>
            )}
            {reel.status === "rejected" && (
              <div className="text-xs text-orange-800 bg-orange-500/10 border border-orange-500/30 rounded px-2 py-1.5">
                <span className="font-semibold">Changes required.</span>{" "}
                {reel.rejection_reason || "An editor asked for changes before this reel can be published."}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
              {canEdit(reel) && reel.status === "draft" && (
                <Button asChild size="sm" variant="outline">
                  <Link to={`/dashboard/reels/${reel.id}`}><Pencil className="h-3.5 w-3.5 mr-1" /> Continue editing</Link>
                </Button>
              )}
              {promotion && promotion.status === "active" && !promotion.effective && (
              <p className="text-xs text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                Your paid placement is paused because this reel isn't publicly live right now. It resumes as soon as
                the reel is published again.
              </p>
            )}
            {reel.status === "rejected" && (
                <Button size="sm" disabled={busy} onClick={onRevise}>
                  <Pencil className="h-3.5 w-3.5 mr-1" /> Edit &amp; resubmit
                </Button>
              )}
              {(reel.status === "pending" || reel.status === "approved" || reel.status === "archived") && (
                <Button asChild size="sm" variant="outline">
                  <Link to={`/dashboard/reels/${reel.id}`}>View details</Link>
                </Button>
              )}
              {reel.status === "approved" && reel.slug && (
                <Button asChild size="sm" variant="ghost">
                  <Link to={`/reels/${reel.slug}`}><ExternalLink className="h-3.5 w-3.5 mr-1" /> View public reel</Link>
                </Button>
              )}
              {reel.status === "approved" && !promotion && (
                <Button size="sm" variant="outline" disabled={busy} onClick={onPromote}>
                  <Megaphone className="h-3.5 w-3.5 mr-1" /> Promote
                </Button>
              )}
              {reel.status === "approved" && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={onArchive}>
                  <Archive className="h-3.5 w-3.5 mr-1" /> Archive
                </Button>
              )}
              {deletable && (
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={onDelete}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete draft
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </li>
  );
}
