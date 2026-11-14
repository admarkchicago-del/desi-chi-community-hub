import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Clock, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import { Button } from "@/components/ui/button";
import CardActions from "@/components/common/CardActions";

interface DealCardProps {
  id?: string;
  slug?: string;
  image: string;
  title: string;
  business: string;
  discount: string;
  expiresIn: string;
  location: string;
  urgent?: boolean;
}

const DealCard = ({ id, slug, image, title, business, discount, expiresIn, location, urgent }: DealCardProps) => {
  const href = slug ? `/deals/${slug}` : "/deals";
  return (
    <article className="group bg-card rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth border border-border/60 relative">
      <Link to={href} className="block relative aspect-[4/3] overflow-hidden">
        <ResolvedMedia module="deals" recordId={id} role="cover" src={image} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
        <div className="absolute top-0 left-0 bg-gradient-primary text-primary-foreground px-3 py-2 rounded-br-2xl font-bold text-sm shadow-glow">
          {discount}
        </div>
        {urgent && <div className="absolute top-3 left-24"><Badge variant="urgent">Ending soon</Badge></div>}
        <CardActions id={id ?? slug ?? title} type="deal" title={title} />
      </Link>
      <div className="p-4">
        <div className="text-xs text-muted-foreground">{business}</div>
        <Link to={href} className="block">
          <h3 className="font-semibold text-secondary mt-0.5 line-clamp-2 leading-snug hover:text-primary transition-smooth">{title}</h3>
        </Link>
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {location}</span>
          <span className="flex items-center gap-1 text-destructive font-medium"><Clock className="h-3.5 w-3.5" /> {expiresIn}</span>
        </div>
        <Button asChild variant="hero" size="sm" className="w-full mt-3">
          <Link to={href}>Get Deal</Link>
        </Button>
      </div>
    </article>
  );
};

export default DealCard;
