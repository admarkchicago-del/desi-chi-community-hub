import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Star, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import { Button } from "@/components/ui/button";
import CardActions from "@/components/common/CardActions";

interface BusinessCardProps {
  id?: string;
  slug?: string;
  href?: string;
  image: string;
  name: string;
  category: string;
  rating: number;
  reviews: number;
  location: string;
  featured?: boolean;
  priceRange?: string;
}

const BusinessCard = ({ id, slug, href, image, name, category, rating, reviews, location, featured, priceRange }: BusinessCardProps) => {
  const to = href ?? (slug ? `/directory/${slug}` : "/directory");
  return (
    <article className="group bg-card rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth border border-border/60">
      <Link to={to} className="block relative aspect-[4/3] overflow-hidden">
        <ResolvedMedia module="directory" recordId={id} role="cover" src={image} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
        {featured && <div className="absolute top-3 left-3"><Badge variant="featured">Featured</Badge></div>}
        <CardActions id={id ?? slug ?? name} type="business" title={name} />
      </Link>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={to} className="block">
              <h3 className="font-semibold text-secondary truncate hover:text-primary transition-smooth">{name}</h3>
            </Link>
            <div className="text-xs text-muted-foreground mt-0.5">{category}{priceRange && ` • ${priceRange}`}</div>
          </div>
          <div className="flex items-center gap-1 bg-success/10 text-success px-2 py-1 rounded-md text-xs font-bold shrink-0">
            <Star className="h-3 w-3 fill-current" /> {rating.toFixed(1)}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" /> {location} · {reviews} reviews
        </div>
        <div className="mt-3 flex gap-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link to={to}>View</Link>
          </Button>
          <Button asChild variant="default" size="sm" className="flex-1">
            <Link to={to}>Call</Link>
          </Button>
        </div>
      </div>
    </article>
  );
};

export default BusinessCard;
