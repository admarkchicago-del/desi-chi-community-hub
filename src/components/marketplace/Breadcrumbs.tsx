import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { BreadcrumbCrumb } from "@/lib/seo/marketplaceSeo";

/** Visible breadcrumb trail mirroring the canonical Marketplace taxonomy (M8). */
export default function Breadcrumbs({ crumbs }: { crumbs: BreadcrumbCrumb[] }) {
  if (crumbs.length < 2) return null;
  return (
    <nav aria-label="Breadcrumb" className="container pt-4">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.path} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3 opacity-60" aria-hidden />}
              {last ? (
                <span className="text-foreground font-medium line-clamp-1">{c.name}</span>
              ) : (
                <Link to={c.path} className="hover:text-primary transition-smooth">{c.name}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
