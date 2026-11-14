import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import CardActions from "@/components/common/CardActions";

interface ArticleCardProps {
  id?: string;
  href?: string;
  image: string;
  title: string;
  category: string;
  excerpt?: string;
  author: string;
  date: string;
  size?: "lg" | "sm";
}

const ArticleCard = ({ id, href, image, title, category, excerpt, author, date, size = "sm" }: ArticleCardProps) => {
  const to = href ?? "/news";
  if (size === "lg") {
    return (
      <article className="group relative rounded-2xl overflow-hidden shadow-card aspect-[3/2] md:aspect-[16/10]">
        <Link to={to} className="block absolute inset-0">
          <ResolvedMedia module="news" recordId={id} role="cover" src={image} alt={title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-smooth" />
          <div className="absolute inset-0 bg-gradient-to-t from-secondary via-secondary/40 to-transparent" />
          <div className="absolute bottom-0 p-6 text-white">
            <Badge variant="hot" className="bg-primary/90 text-white border-transparent mb-3">{category}</Badge>
            <h3 className="text-2xl md:text-3xl font-bold leading-tight">{title}</h3>
            {excerpt && <p className="text-sm text-white/80 mt-2 line-clamp-2 max-w-2xl">{excerpt}</p>}
            <div className="text-xs text-white/70 mt-3">{author} · {date}</div>
          </div>
        </Link>
        <CardActions id={id ?? title} type="article" title={title} />
      </article>
    );
  }
  return (
    <article className="group flex gap-4 relative">
      <Link to={to} className="flex gap-4 flex-1 min-w-0">
        <ResolvedMedia module="news" recordId={id} role="cover" src={image} alt={title} className="h-24 w-24 md:h-28 md:w-28 rounded-xl object-cover shrink-0 group-hover:opacity-90 transition-smooth" />
        <div className="min-w-0 flex flex-col flex-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{category}</span>
          <h3 className="font-semibold text-secondary mt-1 line-clamp-2 group-hover:text-primary transition-smooth leading-snug pr-4 md:pr-20">{title}</h3>
          <div className="text-xs text-muted-foreground mt-auto pt-2">{author} · {date}</div>
        </div>
      </Link>
      <CardActions id={id ?? title} type="article" title={title} className="top-0 right-0 hidden sm:flex" />
    </article>
  );
};

export default ArticleCard;
