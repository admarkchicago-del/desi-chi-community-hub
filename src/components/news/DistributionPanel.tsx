import { ExternalLink, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  distribution, SURFACE_LABEL, newsPublicUrl, newsPublicPath, copyToClipboard,
  type ConsoleArticle, type ArticleTaxonomy, type SurfaceState,
} from "@/lib/news/console";

const TONE: Record<SurfaceState, string> = {
  visible: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  eligible: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  not_eligible: "bg-muted text-muted-foreground",
  unknown: "bg-muted text-muted-foreground",
};

/**
 * Where this story can appear. The panel distinguishes "Currently visible"
 * (the public page itself) from "Eligible" (a surface whose own query may
 * select it) — it never claims placement it cannot prove.
 */
export default function DistributionPanel({
  article,
  taxonomy,
}: {
  article: ConsoleArticle;
  taxonomy: ArticleTaxonomy;
}) {
  const rows = distribution(article, taxonomy);
  const url = newsPublicUrl(article);
  const path = newsPublicPath(article);
  const published = article.editorial_state === "published";

  return (
    <section aria-label="Distribution and visibility" className="border rounded-lg p-3 space-y-3 bg-card">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-semibold">Distribution &amp; visibility</h3>
        {published && path && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <a href={path} target="_blank" rel="noopener">
                <ExternalLink className="w-4 h-4 mr-1" aria-hidden /> View live
              </a>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => url && copyToClipboard(url).then((ok) => ok ? toast.success("Public URL copied") : toast.error("Could not copy"))}
            >
              <Copy className="w-4 h-4 mr-1" aria-hidden /> Copy URL
            </Button>
          </div>
        )}
      </div>

      {published && url && (
        <p className="text-xs break-all">
          <span className="text-muted-foreground">Canonical URL: </span>
          <span className="font-mono">{url}</span>
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        <strong>Published</strong> means the story is publicly available. <strong>Featured</strong> is a separate
        editorial placement flag — publishing does not pin a story to the homepage.
      </p>

      <ul className="divide-y border rounded-md">
        {rows.map((r) => (
          <li key={r.surface} className="flex items-start justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <div className="text-sm font-medium">{r.surface}</div>
              <div className="text-xs text-muted-foreground break-words">{r.detail}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {r.href && (
                <a href={r.href} target="_blank" rel="noopener" className="text-xs underline whitespace-nowrap">
                  Open
                </a>
              )}
              <span className={`text-[11px] px-2 py-0.5 rounded whitespace-nowrap ${TONE[r.state]}`}>
                {SURFACE_LABEL[r.state]}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
