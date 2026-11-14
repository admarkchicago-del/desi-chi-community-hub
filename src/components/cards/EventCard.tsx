import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Calendar, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import { Button } from "@/components/ui/button";
import CardActions from "@/components/common/CardActions";

interface EventCardProps {
  id?: string;
  slug?: string;
  href?: string;
  image: string;
  title: string;
  date: string;
  time?: string;
  venue: string;
  category: string;
  badge?: "hot" | "featured" | "new";
  price?: string;
}

const EventCard = ({ id, slug, href, image, title, date, time, venue, category, badge, price }: EventCardProps) => {
  const to = href ?? (slug ? `/events/${slug}` : "/events");
  return (
    <article className="group relative bg-card rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth border border-border/60">
      <Link to={to} className="block relative aspect-[16/10] overflow-hidden">
        <ResolvedMedia module="events" recordId={id} role="poster" src={image} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
        <div className="absolute inset-0 bg-gradient-to-t from-secondary/80 via-secondary/0 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-2">
          <span className="bg-white text-secondary rounded-lg px-2.5 py-1.5 text-center shadow-soft min-w-[52px]">
            <div className="text-[10px] font-semibold uppercase text-primary leading-none">{date.split(" ")[0]}</div>
            <div className="text-lg font-bold leading-none mt-0.5">{date.split(" ")[1]}</div>
          </span>
          {badge && <Badge variant={badge}>{badge}</Badge>}
        </div>
        <CardActions id={id ?? slug ?? title} type="event" title={title} />
        <div className="absolute bottom-3 left-3 right-3">
          <span className="text-[11px] font-semibold uppercase text-white/80 tracking-wider">{category}</span>
          <h3 className="font-bold text-white text-lg leading-tight line-clamp-2">{title}</h3>
        </div>
      </Link>
      <div className="p-4 flex items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground space-y-1 min-w-0">
          <div className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {date} {time && `· ${time}`}</div>
          <div className="flex items-center gap-1 truncate"><MapPin className="h-3.5 w-3.5 shrink-0" /> {venue}</div>
        </div>
        <div className="text-right shrink-0">
          {price && <div className="text-xs text-muted-foreground">From</div>}
          <div className="font-bold text-primary">{price ?? "Free"}</div>
        </div>
      </div>
      <Button asChild variant="hero" size="sm" className="absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-smooth hidden">
        <Link to={to}>RSVP</Link>
      </Button>
    </article>
  );
};

export default EventCard;
