import { Check, X, AlertTriangle } from "lucide-react";
import { requiredChecks, recommendedChecks, type ConsoleArticle, type ArticleTaxonomy, type ReadinessCheck } from "@/lib/news/console";

/**
 * Publishing readiness. "Required" mirrors the server rule set enforced by
 * news_require_publishable(); "Recommended" is newsroom guidance and never
 * blocks a transition.
 */

function Row({ c }: { c: ReadinessCheck }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <span aria-hidden className={c.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}>
        {c.ok ? <Check className="w-4 h-4 mt-0.5" /> : <X className="w-4 h-4 mt-0.5" />}
      </span>
      <span>
        <span className="font-medium">{c.label}</span>
        <span className="sr-only">: {c.ok ? "complete" : "missing"}</span>
        {!c.ok && c.hint && <span className="block text-xs text-muted-foreground">{c.hint}</span>}
      </span>
    </li>
  );
}

export default function PublishingReadiness({
  article,
  taxonomy,
  coverAlt,
}: {
  article: ConsoleArticle;
  taxonomy: ArticleTaxonomy;
  coverAlt?: string | null;
}) {
  const required = requiredChecks(article);
  const recommended = recommendedChecks(article, taxonomy, coverAlt);
  const missing = required.filter((c) => !c.ok);

  return (
    <section aria-label="Publishing readiness" className="border rounded-lg p-3 space-y-3 bg-card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Publishing readiness</h3>
        {missing.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden /> {missing.length} required field
            {missing.length > 1 ? "s" : ""} missing
          </span>
        ) : (
          <span className="text-xs text-emerald-700 dark:text-emerald-400">All required fields complete</span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Required to publish</p>
          <ul className="space-y-1">{required.map((c) => <Row key={c.key} c={c} />)}</ul>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Recommended</p>
          <ul className="space-y-1">{recommended.map((c) => <Row key={c.key} c={c} />)}</ul>
          <p className="text-xs text-muted-foreground mt-2">
            Recommended fields improve discovery and accessibility but never block a transition.
          </p>
        </div>
      </div>
    </section>
  );
}
