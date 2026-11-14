import ResolvedMedia from "@/components/media/ResolvedMedia";
/**
 * The viewer's own saved reels (R6 §9).
 *
 * Private by construction: `reels_my_saved` only ever returns the caller's own
 * saves, and only for reels that are still published. Archived or unpublished
 * reels are counted, never rendered with media — no signed URL is minted for
 * content that is no longer public.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Film, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import EmptyState from "@/components/dashboard/EmptyState";
import { fetchSavedReels, setReelSaved, type SavedReel } from "@/lib/reels/engagement";
import { resolveReelMedia } from "@/lib/reels/api";
import { formatReelDuration } from "@/lib/reels/api";

const Thumb = ({ path, title, id }: { path: string | null; title: string; id: string }) => {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    if (path) resolveReelMedia(path).then((u) => { if (!off) setSrc(u); });
    return () => { off = true; };
  }, [path]);
  return (
    <div className="relative aspect-[9/16] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
      <ResolvedMedia module="reels" recordId={id} role="poster" variant="reel_poster" src={src} alt={title} className="h-full w-full object-cover" fallback={<div className="grid h-full w-full place-items-center text-muted-foreground"><Film className="h-4 w-4" /></div>} />
    </div>
  );
};

export default function SavedReelsList() {
  const [rows, setRows] = useState<SavedReel[]>([]);
  const [unavailable, setUnavailable] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchSavedReels();
      setRows(payload.reels);
      setUnavailable(payload.unavailable);
    } catch (e: any) {
      setError(e?.message ?? "We couldn’t load your saved reels.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const unsave = async (reel: SavedReel) => {
    setBusy(reel.reel_id);
    try {
      await setReelSaved(reel.reel_id, false);
      setRows((r) => r.filter((x) => x.reel_id !== reel.reel_id));
      toast({ title: "Removed from saved" });
    } catch (e: any) {
      toast({ title: "That didn't work", description: e?.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>;
  }

  if (error) {
    return (
      <Card><CardContent className="p-4 space-y-2">
        <p className="text-sm text-destructive">{error}</p>
        <Button size="sm" variant="outline" onClick={() => void load()}>Try again</Button>
      </CardContent></Card>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No saved reels yet"
        description="Tap the bookmark icon while watching a reel and it will show up here."
        ctaLabel="Watch Reels"
        ctaHref="/reels"
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((r) => {
          const duration = formatReelDuration(r.duration_seconds);
          return (
            <Card key={r.reel_id}>
              <CardContent className="flex gap-3 p-3">
                <Thumb id={r.reel_id} path={r.thumbnail_path} title={r.title} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold">{r.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[r.category, r.city, duration].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Saved {new Date(r.saved_at).toLocaleDateString()}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="outline" asChild disabled={!r.slug}>
                      <Link to={r.slug ? `/reels/${r.slug}` : "/reels"}>Watch</Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void unsave(r)}
                      disabled={busy === r.reel_id}
                      aria-label={`Remove ${r.title} from saved`}
                    >
                      {busy === r.reel_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Remove"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {unavailable > 0 && (
        <p className="text-[11px] text-muted-foreground">
          {unavailable} saved reel{unavailable === 1 ? " is" : "s are"} no longer available and {unavailable === 1 ? "is" : "are"} hidden.
        </p>
      )}
    </div>
  );
}
