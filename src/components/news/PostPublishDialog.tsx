import { useNavigate } from "react-router-dom";
import { CheckCircle2, ExternalLink, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import DistributionPanel from "@/components/news/DistributionPanel";
import PlacementPanel from "@/components/news/PlacementPanel";
import { newsTopicPath, newsPlacePath } from "@/lib/news/public";
import { newsPublicUrl, newsPublicPath, copyToClipboard, placeSlug, type ConsoleArticle, type ArticleTaxonomy } from "@/lib/news/console";


/** Shown once, immediately after a successful publish. */
export default function PostPublishDialog({
  open,
  onOpenChange,
  article,
  taxonomy,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  article: ConsoleArticle | null;
  taxonomy: ArticleTaxonomy;
}) {
  const navigate = useNavigate();
  if (!article) return null;
  const url = newsPublicUrl(article);
  const path = newsPublicPath(article);
  const topic = (taxonomy.topic_slugs || [])[0] || null;
  const pslug = placeSlug(taxonomy);


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
            Article published
          </DialogTitle>
          <DialogDescription>“{article.title}” is now live on DesiHerald.</DialogDescription>
        </DialogHeader>

        {url && (
          <div className="rounded-md border p-3 space-y-2">
            <p className="text-xs text-muted-foreground">Public URL</p>
            <p className="font-mono text-sm break-all">{url}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {path && (
                <Button size="sm" asChild>
                  <a href={path} target="_blank" rel="noopener">
                    <ExternalLink className="w-4 h-4 mr-1" aria-hidden /> View live
                  </a>
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyToClipboard(url).then((ok) => ok ? toast.success("Public URL copied") : toast.error("Could not copy"))}
              >
                <Copy className="w-4 h-4 mr-1" aria-hidden /> Copy link
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href="/news" target="_blank" rel="noopener">View News hub</a>
              </Button>
              {article.category && (
                <Button size="sm" variant="outline" asChild>
                  <a href={`/news/${article.category}`} target="_blank" rel="noopener">View section</a>
                </Button>
              )}
              {topic && (
                <Button size="sm" variant="outline" asChild>
                  <a href={newsTopicPath(topic)} target="_blank" rel="noopener">View topic</a>
                </Button>
              )}
              {pslug && (
                <Button size="sm" variant="outline" asChild>
                  <a href={newsPlacePath(pslug)} target="_blank" rel="noopener">View location</a>
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => navigate(`/admin/news-audience?article=${article.id}`)}>
                Add to newsletter
              </Button>

            </div>
          </div>
        )}

        <PlacementPanel article={article} taxonomy={taxonomy} />

        <DistributionPanel article={article} taxonomy={taxonomy} />


        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
