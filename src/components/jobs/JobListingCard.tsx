import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Link } from "react-router-dom";
import { Briefcase, MapPin, Clock, Globe, ShieldCheck, Flame, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import Badge from "@/components/common/Badge";
import type { MockJob } from "@/data/jobsTaxonomy";
import { formatSalary, jobTypeLabel, workModeLabel, timeSince } from "@/lib/jobsFormat";

interface Props {
  job: MockJob;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
}

const JobListingCard = ({ job, saved, onToggleSave }: Props) => (
  <article className="group relative bg-card rounded-2xl p-4 sm:p-5 shadow-soft hover:shadow-card transition-smooth border border-border/60">
    <div className="flex items-start gap-3">
      <div className="h-12 w-12 rounded-xl bg-gradient-warm grid place-items-center shrink-0 overflow-hidden">
        <ResolvedMedia module="jobs" recordId={job.id} role="logo" variant="logo_square" src={job.logo} alt={job.company} className="w-full h-full object-cover" fallback={<Briefcase className="h-5 w-5 text-primary" />} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/jobs/${job.slug}`} className="block">
              <h3 className="font-semibold text-secondary leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                {job.title}
              </h3>
            </Link>
            <div className="text-xs text-muted-foreground mt-0.5 truncate">{job.company}</div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            {job.urgent && <Badge variant="urgent"><Flame className="h-3 w-3 mr-0.5" />Urgent</Badge>}
            {job.isFeatured && <Badge variant="featured"><Star className="h-3 w-3 mr-0.5" />Featured</Badge>}
            {job.isSponsored && <Badge variant="sponsored">Sponsored</Badge>}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
          <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{jobTypeLabel(job.type)}</span>
          <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" />{workModeLabel(job.workMode)}</span>
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{timeSince(job.postedAt)}</span>
        </div>

        {(job.visaFriendly || job.halalEmployer || job.languages.length > 0) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {job.visaFriendly && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                <ShieldCheck className="h-3 w-3" /> Visa-friendly
              </span>
            )}
            {job.halalEmployer && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent/15 text-accent-foreground">
                Halal employer
              </span>
            )}
            {job.languages.slice(0, 2).map((l) => (
              <span key={l} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{l}</span>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-bold text-primary text-sm">{formatSalary(job)}</span>
          <div className="flex items-center gap-2">
            {onToggleSave && (
              <Button size="sm" variant={saved ? "secondary" : "outline"} onClick={() => onToggleSave(job.id)}>
                {saved ? "Saved" : "Save"}
              </Button>
            )}
            <Button size="sm" asChild>
              <Link to={`/jobs/${job.slug}`}>View</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  </article>
);

export default JobListingCard;
