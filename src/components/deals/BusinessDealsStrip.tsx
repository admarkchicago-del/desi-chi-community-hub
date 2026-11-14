import { Link } from "react-router-dom";
import { Tag, ArrowRight } from "lucide-react";
import { useBusinessDeals } from "@/hooks/useDealsSearch";
import { dealDiscountDisplay, dealTimeLeft } from "@/lib/deals/taxonomy";
import { dealSearchHref } from "@/lib/deals/search";
import DealImage from "@/components/deals/DealImage";

/** Live deals for a business profile — canonical view, no fixtures. */
export const BusinessDealsStrip = ({ businessSlug }: { businessSlug?: string }) => {
  const { data: deals = [], isLoading } = useBusinessDeals(businessSlug, 4);
  if (!businessSlug || isLoading || deals.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5">
      <header className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary">
            <Tag className="h-4 w-4" />
          </span>
          <h3 className="text-lg font-bold">Active deals</h3>
        </div>
        <Link
          to={dealSearchHref({ q: deals[0].business_name || undefined })}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          All deals <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {deals.map((d: any) => {
          const discount = dealDiscountDisplay(d);
          return (
            <Link
              key={d.id}
              to={`/deals/${d.slug}`}
              className="flex gap-3 rounded-xl border border-border/60 p-3 transition-smooth hover:border-primary/40"
            >
              {d.image_path && (
                <DealImage
                  dealId={d.id}
                  src={d.image}
                  className="h-16 w-20 shrink-0 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-semibold">{d.title}</p>
                <p className="mt-1 text-xs font-bold text-primary">{discount.headline}</p>
                <p className="text-xs text-muted-foreground">{dealTimeLeft(d.ends_at)}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default BusinessDealsStrip;
