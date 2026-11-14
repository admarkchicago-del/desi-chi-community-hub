import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import { newsWorkspace, STATE_TONE } from "@/lib/news/workspace";
import { NEWS_STATE_LABELS, type NewsEditorialState } from "@/lib/news/lifecycle";

/** Renders the tiny Markdown subset used by the newsroom editor. */
function renderMarkdown(md: string) {
  let html = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  html = html
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/^&gt; (.*)$/gm, "<blockquote>$1</blockquote>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2" class="rounded my-2 max-w-full" />')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="underline">$1</a>')
    .replace(/^- (.*)$/gm, "<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>")
    .replace(/\n{2,}/g, "</p><p>")
    .replace(/\n/g, "<br/>");
  return `<p>${html}</p>`;
}

/** Server-authorised preview of an unpublished story. */
export default function DashboardNewsPreview() {
  const { id } = useParams();
  const [article, setArticle] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await newsWorkspace.preview(id!);
        if (alive) setArticle(a);
      } catch (e: any) {
        if (alive) setError(e.message);
      }
    })();
    return () => { alive = false; };
  }, [id]);

  if (error) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm text-destructive">{error}</p>
        <Button asChild variant="outline"><Link to="/dashboard/news">Back to my newsroom</Link></Button>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading preview…
      </div>
    );
  }

  const state = article.editorial_state as NewsEditorialState;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={`/dashboard/news/${article.id}`}><ArrowLeft className="h-4 w-4 mr-1" /> Back to editor</Link>
        </Button>
        <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${STATE_TONE[state]}`}>
          Preview · {NEWS_STATE_LABELS[state]}
        </span>
      </div>

      <div className="rounded-md border border-dashed bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        This is an internal preview. Unpublished stories are never visible to readers or search engines.
      </div>

      <Card>
        <CardContent className="pt-6">
          <article className="prose prose-sm dark:prose-invert max-w-none">
            {article.cover_image && (
              <img src={article.cover_image} alt={article.title} className="rounded-lg w-full object-cover max-h-80" />
            )}
            <p className="text-xs uppercase tracking-wide text-muted-foreground not-prose mt-4">
              {article.category || "Uncategorised"}
            </p>
            <h1>{article.title}</h1>
            {article.excerpt && <p className="lead">{article.excerpt}</p>}
            <p className="text-xs text-muted-foreground not-prose">
              {article.author || "DesiHerald staff"}
              {article.published_at ? ` · ${new Date(article.published_at).toLocaleString()}` : ""}
            </p>
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(article.body || "_No copy yet._") }} />
          </article>
        </CardContent>
      </Card>
    </div>
  );
}
