import { useEffect, useState } from "react";
import { newsWorkspace, type RevisionRow, relativeTime, ACTIVITY_LABELS } from "@/lib/news/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, GitCommitVertical, ChevronDown, ChevronRight } from "lucide-react";

const FIELD_LABELS: Record<string, string> = {
  title: "Headline",
  subheadline: "Subheadline",
  slug: "URL slug",
  body: "Body",
  excerpt: "Excerpt",
  category: "Category",
  subcategory: "Subcategory",
  tags: "Tags",
  author: "Byline",
  author_id: "Author",
  cover_image: "Cover image",
  seo_title: "SEO title",
  seo_description: "SEO description",
  canonical_url: "Canonical URL",
  content_class: "Classification",
  is_breaking: "Breaking flag",
  is_featured: "Featured flag",
  is_sponsored: "Sponsored flag",
  scheduled_at: "Scheduled time",
  published_at: "Published time",
  status: "Status",
  editorial_state: "Editorial state",
};

const label = (k: string) => FIELD_LABELS[k] || k.replace(/_/g, " ");

function preview(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 120);
  const s = String(v);
  return s.length > 140 ? `${s.slice(0, 140)}…` : s;
}

const ACTION_LABELS: Record<string, string> = {
  created: "Draft created",
  content_saved: "Content saved",
  submitted: "Submitted for review",
  returned: "Returned to the writer",
  rejected: "Rejected",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  updated: "Published article updated",
  archived: "Archived",
};

const actionLabel = (a: string) =>
  ACTION_LABELS[a] || ACTIVITY_LABELS[`news.${a}`] || a.replace(/_/g, " ");

/** Versioned snapshots of an article, with the fields that changed in each save. */
export default function RevisionHistory({ articleId, limit = 30 }: { articleId: string; limit?: number }) {
  const [rows, setRows] = useState<RevisionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await newsWorkspace.revisions(articleId, limit);
        if (alive) setRows(data);
      } catch (e: any) {
        if (alive) { setError(e.message); setRows([]); }
      }
    })();
    return () => { alive = false; };
  }, [articleId, limit]);

  if (rows === null) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading revisions…
      </div>
    );
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!rows.length) {
    return <p className="text-sm text-muted-foreground">No saved revisions yet. Each save creates a new version.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <GitCommitVertical className="h-4 w-4" /> Revision history
      </div>
      <ul className="space-y-2 max-h-96 overflow-y-auto pr-1">
        {rows.map((r) => {
          const changes = Object.entries(r.changed_fields || {});
          const isOpen = !!openIds[r.id];
          return (
            <li key={r.id} className="rounded-md border p-3 bg-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px]">v{r.revision_number}</Badge>
                    <span className="text-sm font-medium">{actionLabel(r.action)}</span>
                    {r.from_state && r.to_state && r.from_state !== r.to_state && (
                      <span className="text-xs text-muted-foreground">
                        {r.from_state.replace(/_/g, " ")} → {r.to_state.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {r.actor_name || "System"} ·{" "}
                    <span title={new Date(r.created_at).toLocaleString()}>{relativeTime(r.created_at)}</span>
                    {" · "}
                    {changes.length ? `${changes.length} field${changes.length === 1 ? "" : "s"} changed` : "no field changes"}
                  </div>
                  {r.note && <p className="text-xs mt-1 italic text-muted-foreground">“{r.note}”</p>}
                </div>
                {changes.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 shrink-0"
                    onClick={() => setOpenIds((p) => ({ ...p, [r.id]: !isOpen }))}
                  >
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <span className="ml-1 text-xs">{isOpen ? "Hide" : "What changed"}</span>
                  </Button>
                )}
              </div>

              {isOpen && (
                <dl className="mt-2 space-y-2 border-t pt-2">
                  {changes.map(([k, v]) => (
                    <div key={k} className="text-xs">
                      <dt className="font-medium">{label(k)}</dt>
                      <dd className="mt-0.5 grid gap-1 sm:grid-cols-2">
                        <span className="rounded bg-destructive/10 text-destructive px-2 py-1 break-words">
                          {preview((v as any)?.from)}
                        </span>
                        <span className="rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-1 break-words">
                          {preview((v as any)?.to)}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
