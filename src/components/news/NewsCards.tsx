import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Link } from "react-router-dom";
import { Newspaper } from "lucide-react";
import { useNewsImpression } from "@/hooks/useNewsAnalytics";
import {
  CONTENT_CLASS_LABEL,
  formatNewsDate,
  newsArticlePath,
  type NewsCard as NewsCardModel,
  type NewsContentClass,
} from "@/lib/news/public";

type CardLike = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  subheadline?: string | null;
  cover_image?: string | null;
  category?: string | null;
  category_label?: string | null;
  content_class?: NewsContentClass;
  author_name?: string;
  published_at: string;
};

/**
 * N6 measurement props. A card only reports exposure when a surface is
 * supplied, so editorial/admin renders stay out of audience reporting.
 */
type TrackProps = {
  surface?: string;
  position?: number;
  onOpen?: () => void;
};


/** Disclosure chip for sponsored / press-release content. */
export const ClassificationTag = ({ value, className = "" }: { value?: NewsContentClass; className?: string }) => {
  const label = value ? CONTENT_CLASS_LABEL[value] : null;
  if (!label) return null;
  return (
    <span className={`inline-flex items-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${className}`}>
      {label}
    </span>
  );
};

export const CategoryChip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center text-[11px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full bg-primary/10 text-primary">
    {children}
  </span>
);

/** Neutral image placeholder — we never assign unrelated stock photos to News. */
const CoverFallback = ({ className = "" }: { className?: string }) => (
  <div className={`grid place-items-center bg-muted text-muted-foreground/50 ${className}`}>
    <Newspaper className="h-8 w-8" aria-hidden="true" />
  </div>
);

export function NewsLeadCard({ article, surface, position, onOpen }: { article: CardLike } & TrackProps) {
  const ref = useNewsImpression(surface ? article.id : null, surface || "", { position, category: article.category });
  return (
    <article ref={ref as any} className="group rounded-2xl overflow-hidden bg-secondary text-secondary-foreground shadow-xl">
      <Link to={newsArticlePath(article)} onClick={onOpen} className="block">

        <div className="relative aspect-[4/3] md:aspect-[16/10] overflow-hidden">
          <ResolvedMedia module="news" recordId={article.id} role="cover" src={article.cover_image} alt={article.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth duration-700" fallback={<CoverFallback className="w-full h-full" />} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/20" />
          <div className="absolute inset-x-0 bottom-0 p-4 md:p-8">
            <div className="flex items-center gap-2 mb-3">
              {article.category_label && (
                <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-primary text-primary-foreground">
                  {article.category_label}
                </span>
              )}
              <ClassificationTag value={article.content_class} />
            </div>
            <h2 className="text-xl md:text-3xl lg:text-4xl font-extrabold leading-snug tracking-tight text-white line-clamp-3">
              {article.title}
            </h2>
            {(article.subheadline || article.excerpt) && (
              <p className="mt-2 md:mt-3 text-white/85 text-sm md:text-base leading-relaxed max-w-2xl line-clamp-2">
                {article.subheadline || article.excerpt}
              </p>
            )}
            <div className="mt-3 md:mt-4 text-xs md:text-sm text-white/75">
              {article.author_name} · {formatNewsDate(article.published_at)}
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function NewsGridCard({ article, surface, position, onOpen }: { article: CardLike } & TrackProps) {
  const ref = useNewsImpression(surface ? article.id : null, surface || "", { position, category: article.category });
  return (
    <article ref={ref as any} className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth h-full">
      <Link to={newsArticlePath(article)} onClick={onOpen} className="block h-full">

        <div className="aspect-[16/10] overflow-hidden">
          <ResolvedMedia module="news" recordId={article.id} role="cover" src={article.cover_image} alt={article.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" fallback={<CoverFallback className="w-full h-full" />} />
        </div>
        <div className="p-4">
          <div className="flex items-center gap-2 flex-wrap">
            {article.category_label && <CategoryChip>{article.category_label}</CategoryChip>}
            <ClassificationTag value={article.content_class} />
          </div>
          <h3 className="mt-2 font-semibold text-secondary group-hover:text-primary transition-smooth leading-snug line-clamp-3">
            {article.title}
          </h3>
          {article.excerpt && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{article.excerpt}</p>}
          <div className="mt-3 text-xs text-muted-foreground">
            {article.author_name} · {formatNewsDate(article.published_at)}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function NewsRowCard({ article, surface, position, onOpen }: { article: CardLike } & TrackProps) {
  const ref = useNewsImpression(surface ? article.id : null, surface || "", { position, category: article.category });
  return (
    <article ref={ref as any} className="group flex gap-4">
      <Link to={newsArticlePath(article)} onClick={onOpen} className="flex gap-4 flex-1 min-w-0">

        <ResolvedMedia module="news" recordId={article.id} role="cover" src={article.cover_image} alt={article.title} className="h-24 w-24 md:h-28 md:w-28 rounded-xl object-cover shrink-0 group-hover:opacity-90 transition-smooth" fallback={<CoverFallback className="h-24 w-24 md:h-28 md:w-28 rounded-xl shrink-0" />} />
        <div className="min-w-0 flex flex-col flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {article.category_label && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{article.category_label}</span>
            )}
            <ClassificationTag value={article.content_class} />
          </div>
          <h3 className="font-semibold text-secondary mt-1 line-clamp-2 group-hover:text-primary transition-smooth leading-snug">
            {article.title}
          </h3>
          <div className="text-xs text-muted-foreground mt-auto pt-2">
            {article.author_name} · {formatNewsDate(article.published_at)}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function NewsCardSkeleton({ variant = "grid" }: { variant?: "grid" | "row" }) {
  if (variant === "row") {
    return (
      <div className="flex gap-4 animate-pulse">
        <div className="h-24 w-24 md:h-28 md:w-28 rounded-xl bg-muted shrink-0" />
        <div className="flex-1 space-y-2 py-1">
          <div className="h-3 w-20 bg-muted rounded" />
          <div className="h-4 w-full bg-muted rounded" />
          <div className="h-4 w-2/3 bg-muted rounded" />
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border/60 overflow-hidden animate-pulse">
      <div className="aspect-[16/10] bg-muted" />
      <div className="p-4 space-y-2">
        <div className="h-3 w-20 bg-muted rounded" />
        <div className="h-4 w-full bg-muted rounded" />
        <div className="h-4 w-3/4 bg-muted rounded" />
      </div>
    </div>
  );
}

export type { NewsCardModel };
