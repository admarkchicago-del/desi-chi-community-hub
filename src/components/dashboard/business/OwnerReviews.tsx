import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Loader2 } from "lucide-react";
import EmptyState from "@/components/dashboard/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";

interface Row {
  id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  created_at: string;
  reviewer?: string | null;
}

export default function OwnerReviews({ business }: { business: OwnerBusiness }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      const { data } = await supabase
        .from("reviews")
        .select("id, user_id, rating, title, body, status, created_at")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(100);
      const list = ((data as any[]) || []) as Row[];
      const ids = Array.from(new Set(list.map((r) => r.user_id).filter(Boolean)));
      let names = new Map<string, string>();
      if (ids.length) {
        const { data: profs } = await (supabase as any).rpc("public_profile_names", { _user_ids: ids });
        names = new Map(((profs as any[]) || []).map((p) => [p.user_id, p.display_name]));
      }
      if (!active) return;
      setRows(list.map((r) => ({ ...r, reviewer: names.get(r.user_id) || null })));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [business.id]);


  if (loading) return <div className="p-8 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div>;

  if (!rows.length) {
    return (
      <EmptyState
        icon={Star}
        title="No reviews yet"
        description="Reviews left by the community on your listing will appear here once they are published."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="text-sm text-muted-foreground">
        Average rating <span className="font-medium text-foreground">{Number(business.rating || 0).toFixed(1)}</span> from{" "}
        {business.reviews_count || 0} approved review{(business.reviews_count || 0) === 1 ? "" : "s"}. Responding to reviews is coming in a later release.
      </div>
      {rows.map((r) => (
        <Card key={r.id}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium">{r.reviewer || "Desi Herald member"}</span>
              <span className="text-amber-600 text-sm" aria-label={`${r.rating} out of 5`}>
                {"★".repeat(r.rating)}<span className="text-muted-foreground">{"★".repeat(Math.max(0, 5 - r.rating))}</span>
              </span>
              <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
              {r.status !== "approved" && <Badge variant="outline" className="text-[11px] capitalize">{r.status}</Badge>}
            </div>
            {r.title && <p className="text-sm font-medium mt-1">{r.title}</p>}
            {r.body && <p className="text-sm mt-1 text-muted-foreground">{r.body}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
