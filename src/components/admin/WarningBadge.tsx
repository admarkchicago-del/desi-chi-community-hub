import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertTriangle, ImageOff, Link2Off, CalendarX, Clock, Copy, FileWarning,
  CreditCard, Flag, Eye, FileQuestion, BadgeAlert,
} from "lucide-react";

export type WarningCode =
  | "missing_field"
  | "low_completeness"
  | "expired_package"
  | "duplicate"
  | "pending_too_long"
  | "missing_image"
  | "broken_link"
  | "invalid_date"
  | "payment_failed"
  | "needs_review"
  | "reported";

export type Severity = "high" | "med" | "low";

export const WARNING_META: Record<WarningCode, { label: string; icon: any; defaultSeverity: Severity }> = {
  missing_field:     { label: "Missing required fields", icon: FileQuestion,  defaultSeverity: "high" },
  low_completeness:  { label: "Low profile completeness", icon: FileWarning,  defaultSeverity: "med"  },
  expired_package:   { label: "Expired package",          icon: BadgeAlert,    defaultSeverity: "high" },
  duplicate:         { label: "Duplicate detected",       icon: Copy,          defaultSeverity: "med"  },
  pending_too_long:  { label: "Pending too long",         icon: Clock,         defaultSeverity: "med"  },
  missing_image:     { label: "Missing image",            icon: ImageOff,      defaultSeverity: "med"  },
  broken_link:       { label: "Broken link",              icon: Link2Off,      defaultSeverity: "med"  },
  invalid_date:      { label: "Invalid date",             icon: CalendarX,     defaultSeverity: "high" },
  payment_failed:    { label: "Payment failed",           icon: CreditCard,    defaultSeverity: "high" },
  needs_review:      { label: "Needs review",             icon: Eye,           defaultSeverity: "med"  },
  reported:          { label: "Reported content",         icon: Flag,          defaultSeverity: "high" },
};

export const SEVERITY_CLASS: Record<Severity, string> = {
  high: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  med:  "bg-amber-500/15 text-amber-700 border-amber-500/30",
  low:  "bg-sky-500/15 text-sky-700 border-sky-500/30",
};

interface Props {
  code: WarningCode;
  severity?: Severity;
  detail?: string;
  compact?: boolean;
  className?: string;
}

export default function WarningBadge({ code, severity, detail, compact, className }: Props) {
  const meta = WARNING_META[code];
  const sev = severity ?? meta.defaultSeverity;
  const Icon = meta.icon;
  const node = (
    <Badge variant="outline" className={`${SEVERITY_CLASS[sev]} ${className ?? ""} gap-1 font-normal`}>
      <Icon className="h-3 w-3" />
      {!compact && <span className="text-[11px]">{meta.label}</span>}
    </Badge>
  );
  if (!detail) return node;
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild><span>{node}</span></TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs"><div className="font-medium mb-0.5">{meta.label}</div>{detail}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Stack of warnings — compact icons with tooltips, useful inside data tables. */
export function WarningStack({ items, className }: { items: { code: WarningCode; severity?: Severity; detail?: string }[]; className?: string }) {
  if (!items?.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className ?? ""}`}>
      {items.map((w, i) => <WarningBadge key={i} {...w} compact detail={w.detail || WARNING_META[w.code].label} />)}
    </div>
  );
}

export function severityRank(s: Severity) { return s === "high" ? 0 : s === "med" ? 1 : 2; }

export const WARNING_DEFAULT_ICON = AlertTriangle;
