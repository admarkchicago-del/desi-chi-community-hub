import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Briefcase, MapPin, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import { Button } from "@/components/ui/button";
import CardActions from "@/components/common/CardActions";

interface JobCardProps {
  id?: string;
  slug?: string;
  href?: string;
  company: string;
  logo?: string;
  title: string;
  location: string;
  type: string;
  salary?: string;
  posted: string;
  urgent?: boolean;
}

const JobCard = ({ id, slug, href, company, logo, title, location, type, salary, posted, urgent }: JobCardProps) => {
  const to = href ?? (slug ? `/jobs/${slug}` : "/jobs");
  return (
    <article className="group relative bg-card rounded-2xl p-4 shadow-soft hover:shadow-card transition-smooth border border-border/60">
      <CardActions id={id ?? `${company}-${title}`} type="job" title={title} />
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 rounded-xl bg-gradient-warm grid place-items-center shrink-0 overflow-hidden">
          <ResolvedMedia module="jobs" recordId={id} role="logo" variant="logo_square" src={logo} alt={company} className="w-full h-full object-cover" fallback={<Briefcase className="h-5 w-5 text-primary" />} />
        </div>
        <div className="min-w-0 flex-1 pr-20">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link to={to} className="block">
                <h3 className="font-semibold text-secondary leading-tight line-clamp-2 hover:text-primary transition-smooth">{title}</h3>
              </Link>
              <div className="text-xs text-muted-foreground mt-0.5">{company}</div>
            </div>
            {urgent && <Badge variant="urgent">Urgent</Badge>}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {location}</span>
            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {type}</span>
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {posted}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="font-bold text-primary text-sm">{salary ?? "Competitive"}</span>
            <Button asChild size="sm" variant="default">
              <Link to={to}>Apply</Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default JobCard;
