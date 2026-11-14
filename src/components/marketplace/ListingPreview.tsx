import { ArrowLeft, MapPin, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPlaceholderGallery } from "@/lib/placeholderImages";

interface PreviewData {
  title: string;
  description: string;
  category: string;
  subcategory: string;
  listing_type: string;
  condition: string;
  price_cents: number | null;
  is_negotiable: boolean;
  is_urgent: boolean;
  city: string;
  neighborhood: string;
  state: string;
  image_url: string;
  tags: string;
}

const price = (cents: number | null) =>
  cents == null
    ? "Contact for price"
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);

/** Seller-only preview. Never public — renders straight from unsaved form state. */
export default function ListingPreview({ data, onBack }: { data: PreviewData; onBack: () => void }) {
  const img = data.image_url || getPlaceholderGallery(data.category || "Other", data.title || "preview", 1)[0];
  const tags = data.tags.split(",").map((t) => t.trim()).filter(Boolean);

  return (
    <div className="space-y-4 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to editing
        </Button>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Preview — not visible to buyers
        </span>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-border/60 bg-muted">
            <img src={img} alt={data.title || "Listing preview"} className="w-full h-full object-cover" />
          </div>
          {data.description && (
            <div className="bg-card border border-border/60 rounded-2xl p-5">
              <h2 className="font-semibold mb-2">Description</h2>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{data.description}</p>
            </div>
          )}
        </div>

        <aside className="bg-card border border-border/60 rounded-2xl p-5 h-fit space-y-3">
          <h1 className="text-xl font-bold">{data.title || "Untitled listing"}</h1>
          <div className="text-2xl font-bold text-primary">{price(data.price_cents)}</div>
          {data.is_negotiable && <div className="text-xs text-muted-foreground">Negotiable</div>}
          <div className="text-sm text-muted-foreground flex items-center gap-1.5">
            <Tag className="h-4 w-4" /> {[data.category, data.subcategory].filter(Boolean).join(" · ") || "Uncategorised"}
          </div>
          <div className="text-sm text-muted-foreground flex items-center gap-1.5">
            <MapPin className="h-4 w-4" /> {[data.neighborhood, data.city, data.state].filter(Boolean).join(", ") || "Location not set"}
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map((t) => (
                <span key={t} className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{t}</span>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
