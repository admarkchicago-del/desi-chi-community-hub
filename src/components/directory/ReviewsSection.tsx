import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, MessageSquare, Loader2, CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";

type Review = {
  id: string;
  business_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};
type Response = { id: string; review_id: string; body: string; created_at: string };
type Profile = { user_id: string; display_name: string | null };

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(10, "Review must be at least 10 characters").max(2000),
});

const StarRow = ({ value, onChange, size = "h-5 w-5" }: { value: number; onChange?: (n: number) => void; size?: string }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        disabled={!onChange}
        onClick={() => onChange?.(n)}
        className={`${onChange ? "cursor-pointer" : "cursor-default"} transition-smooth`}
        aria-label={`${n} star${n > 1 ? "s" : ""}`}
      >
        <Star className={`${size} ${n <= value ? "fill-warning text-warning" : "text-muted-foreground/30"}`} />
      </button>
    ))}
  </div>
);

type Props = {
  businessId: string;
  businessOwnerId: string | null;
};

const ReviewsSection = ({ businessId, businessOwnerId }: Props) => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [responses, setResponses] = useState<Record<string, Response>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [myPending, setMyPending] = useState<Review | null>(null);
  const [replyOpen, setReplyOpen] = useState<string | null>(null);

  const isOwner = user && businessOwnerId === user.id;

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("reviews")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });
    const list = (data || []) as Review[];

    let visible = list.filter((r) => r.status === "approved");
    if (user) {
      const mine = list.find((r) => r.user_id === user.id);
      setMyPending(mine && mine.status !== "approved" ? mine : null);
      if (mine && mine.status === "approved" && !visible.find((r) => r.id === mine.id)) {
        visible = [mine, ...visible];
      }
    }
    setReviews(visible);

    const ids = Array.from(new Set(visible.map((r) => r.user_id)));
    if (ids.length) {
      const { data: profs } = await (supabase as any)
        .rpc("public_profile_names", { _user_ids: ids });
      const map: Record<string, Profile> = {};
      (profs || []).forEach((p) => (map[p.user_id] = p as Profile));
      setProfiles(map);
    }

    const reviewIds = visible.map((r) => r.id);
    if (reviewIds.length) {
      const { data: resps } = await supabase
        .from("review_responses").select("*").in("review_id", reviewIds);
      const rmap: Record<string, Response> = {};
      (resps || []).forEach((r) => (rmap[r.review_id] = r as Response));
      setResponses(rmap);
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [businessId, user?.id]);

  const submitReview = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const form = new FormData(e.currentTarget);
    const parsed = reviewSchema.safeParse({
      rating, title: form.get("title")?.toString() || undefined, body: form.get("body")?.toString() || "",
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSubmitting(true);
    const { error } = await supabase.from("reviews").insert({
      business_id: businessId,
      user_id: user.id,
      rating: parsed.data.rating as number,
      title: (parsed.data.title as string | undefined) || null,
      body: parsed.data.body as string,
    });
    setSubmitting(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Review submitted — it'll appear after moderation.");
      (e.target as HTMLFormElement).reset(); setRating(0); load();
    }
  };

  const submitReply = async (e: React.FormEvent<HTMLFormElement>, reviewId: string) => {
    e.preventDefault();
    if (!user) return;
    const body = new FormData(e.currentTarget).get("body")?.toString().trim();
    if (!body || body.length < 5) { toast.error("Reply too short"); return; }
    const { error } = await supabase.from("review_responses").insert({
      review_id: reviewId, business_id: businessId, owner_id: user.id, body,
    });
    if (error) toast.error(error.message);
    else { toast.success("Reply posted"); setReplyOpen(null); load(); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-secondary">Reviews</h2>
        <span className="text-xs text-muted-foreground">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
      </div>

      {/* Submit form */}
      {!user ? (
        <div className="bg-card border border-border/60 rounded-2xl p-5 mb-5">
          <p className="text-sm text-muted-foreground">
            <Link to={`/auth?redirect=${encodeURIComponent(window.location.pathname)}`} className="text-primary font-semibold hover:underline">Sign in</Link> to leave a review.
          </p>
        </div>
      ) : myPending ? (
        <div className="bg-warning/10 border border-warning/30 rounded-2xl p-5 mb-5 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-warning mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold text-secondary text-sm">Your review is awaiting moderation</div>
            <p className="text-xs text-muted-foreground mt-1">Thanks! We'll publish it after a quick review.</p>
          </div>
        </div>
      ) : reviews.find((r) => r.user_id === user.id) ? null : (
        <form onSubmit={submitReview} className="bg-card border border-border/60 rounded-2xl p-5 mb-5 space-y-3">
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Your rating</Label>
            <div className="mt-2"><StarRow value={rating} onChange={setRating} size="h-7 w-7" /></div>
          </div>
          <div>
            <Label htmlFor="title">Title <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input id="title" name="title" maxLength={120} placeholder="Sum it up" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="body">Your review</Label>
            <Textarea id="body" name="body" required minLength={10} maxLength={2000} rows={4} placeholder="What did you love? What could be better?" className="mt-1.5" />
          </div>
          <Button type="submit" variant="hero" disabled={submitting || rating === 0}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit review
          </Button>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="text-sm text-muted-foreground">Loading reviews…</div>
      ) : reviews.length === 0 ? (
        <div className="bg-muted/40 border border-border/60 rounded-2xl p-8 text-center">
          <MessageSquare className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
          <div className="text-sm text-secondary font-semibold">No reviews yet</div>
          <p className="text-xs text-muted-foreground mt-1">Be the first to share your experience.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {reviews.map((r) => {
            const author = profiles[r.user_id]?.display_name || "DesiHerald user";
            const resp = responses[r.id];
            return (
              <li key={r.id} className="bg-card border border-border/60 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-secondary truncate">{author}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                    </div>
                  </div>
                  <StarRow value={r.rating} />
                </div>
                {r.title && <div className="mt-3 font-semibold text-secondary text-sm">{r.title}</div>}
                <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{r.body}</p>

                {resp ? (
                  <div className="mt-4 ml-4 pl-4 border-l-2 border-primary/30">
                    <div className="text-xs font-bold uppercase tracking-wider text-primary">Owner reply</div>
                    <p className="mt-1 text-sm text-secondary whitespace-pre-line">{resp.body}</p>
                  </div>
                ) : isOwner ? (
                  replyOpen === r.id ? (
                    <form onSubmit={(e) => submitReply(e, r.id)} className="mt-4 space-y-2">
                      <Textarea name="body" required minLength={5} maxLength={1000} rows={3} placeholder="Thank the reviewer or address their feedback…" />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" variant="hero">Post reply</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setReplyOpen(null)}>Cancel</Button>
                      </div>
                    </form>
                  ) : (
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => setReplyOpen(r.id)}>
                      <MessageSquare className="h-3.5 w-3.5" /> Reply as owner
                    </Button>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ReviewsSection;
