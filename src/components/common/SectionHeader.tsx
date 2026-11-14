import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaTo?: string;
}

const SectionHeader = ({ eyebrow, title, description, ctaLabel = "View all", ctaTo = "/" }: SectionHeaderProps) => (
  <div className="flex items-end justify-between gap-4 mb-4">
    <div>
      {eyebrow && (
        <span className="inline-block text-xs font-bold uppercase tracking-widest text-primary mb-2">{eyebrow}</span>
      )}
      <h2 className="public-section-title text-2xl md:text-3xl font-bold text-secondary">{title}</h2>
      {description && <p className="text-muted-foreground mt-1 text-sm md:text-base">{description}</p>}
    </div>
    <Link to={ctaTo} className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-primary hover:gap-2 transition-all whitespace-nowrap">
      {ctaLabel} <ArrowRight className="h-4 w-4" />
    </Link>
  </div>
);

export default SectionHeader;
