import { Check, Minus, ExternalLink, Compass } from "lucide-react";
import { placementSummary, type ConsoleArticle, type ArticleTaxonomy } from "@/lib/news/console";

/**
 * "Where will this story live?" — the placement answer an editor needs before
 * they publish, derived from the same canonical model the public queries read.
 */
export default function PlacementPanel({
  article,
  taxonomy,
  categoryLabel,
}: {
  article: ConsoleArticle;
  taxonomy: ArticleTaxonomy;
  categoryLabel?: string | null;
}) {
  const rows = placementSummary(article, taxonomy, categoryLabel);
  const published = article.editorial_state === "published";

  return (
    <div className="rounded-md border">
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/30">
        <Compass className="w-4 h-4" aria-hidden />
        <h3 className="text-sm font-medium">
          {published ? "This article is organised as" : "This article will be organised as"}
        </h3>
      </div>
      <dl className="divide-y">
        {rows.map((r) => (
          <div key={r.key} className="px-3 py-2 grid grid-cols-[1.1rem_10rem_1fr] gap-2 items-start">
            <span className="mt-0.5">
              {r.ok
                ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
                : <Minus className="w-3.5 h-3.5 text-muted-foreground" aria-hidden />}
            </span>
            <dt className="text-xs font-medium text-muted-foreground">{r.label}</dt>
            <dd className="text-sm">
              <span className={r.ok ? "" : "text-muted-foreground"}>{r.value}</span>
              {r.href && (
                <a
                  href={r.href}
                  target="_blank"
                  rel="noopener"
                  className="ml-2 inline-flex items-center gap-1 text-xs underline underline-offset-2"
                >
                  View <ExternalLink className="w-3 h-3" aria-hidden />
                </a>
              )}
              {r.note && <p className="text-xs text-muted-foreground mt-0.5">{r.note}</p>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
