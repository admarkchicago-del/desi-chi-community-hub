import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Play } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import CardActions from "@/components/common/CardActions";

interface VideoCardProps {
  id?: string;
  href?: string;
  thumbnail: string;
  title: string;
  channel: string;
  /** Secondary line: publication recency or category. Never a fabricated stat. */
  meta?: string;
  /** Provider-verified runtime. Omitted when unknown. */
  duration?: string;
  sponsored?: boolean;
}

const VideoCard = ({ id, href, thumbnail, title, channel, meta, duration, sponsored }: VideoCardProps) => {
  const to = href ?? (id ? `/videos/${id}` : "/videos");
  return (
    <article className="group">
      <Link to={to} className="block relative aspect-video rounded-2xl overflow-hidden shadow-soft group-hover:shadow-card transition-smooth">
        <ResolvedMedia module="tv" recordId={id} role="thumbnail" variant="video_thumbnail" src={thumbnail} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
        <div className="absolute inset-0 bg-secondary/30 group-hover:bg-secondary/10 transition-smooth" />
        <div className="absolute inset-0 grid place-items-center">
          <div className="h-14 w-14 grid place-items-center rounded-full bg-primary text-primary-foreground shadow-glow group-hover:scale-110 transition-smooth">
            <Play className="h-6 w-6 fill-current ml-0.5" />
          </div>
        </div>
        {duration && <span className="absolute bottom-2 right-2 bg-secondary/90 text-white text-[11px] font-semibold px-1.5 py-0.5 rounded">{duration}</span>}
        {sponsored && <div className="absolute top-2 left-2"><Badge variant="sponsored">Sponsored</Badge></div>}
        <CardActions id={id ?? title} type="video" title={title} />
      </Link>
      <Link to={to} className="block mt-3 px-1">
        <h3 className="font-semibold text-secondary line-clamp-2 leading-snug group-hover:text-primary transition-smooth">{title}</h3>
        <div className="text-xs text-muted-foreground mt-1">{channel}{meta ? ` · ${meta}` : ""}</div>
      </Link>
    </article>
  );
};

export default VideoCard;
