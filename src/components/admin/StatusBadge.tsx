import { cn } from "@/lib/utils";

/**
 * Universal admin status system.
 *
 * Canonical statuses (use these everywhere):
 *   draft · pending_review · needs_changes · approved · published ·
 *   scheduled · featured · rejected · archived · expired · reported · suspended
 *
 * Tone tiers (visual hierarchy):
 *   neutral  — quiet greys for inactive states (draft, archived, expired)
 *   info     — blue for in-flight automated states (scheduled)
 *   warning  — amber for human-action-required (pending_review, needs_changes)
 *   success  — emerald for green-light states (approved, published)
 *   premium  — violet for paid/elevated placements (featured, sponsored)
 *   danger   — rose with ring for hard-stop states (rejected, reported, suspended)
 */

type Tone = "neutral" | "info" | "warning" | "success" | "premium" | "danger";

const toneStyles: Record<Tone, { wrap: string; dot: string }> = {
  neutral: {
    wrap: "bg-muted text-muted-foreground border-border/60",
    dot: "bg-muted-foreground/60",
  },
  info: {
    wrap: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
    dot: "bg-sky-500",
  },
  warning: {
    wrap: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
    dot: "bg-amber-500",
  },
  success: {
    wrap: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    dot: "bg-emerald-500",
  },
  premium: {
    wrap: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/25",
    dot: "bg-violet-500",
  },
  danger: {
    wrap: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 ring-1 ring-rose-500/20",
    dot: "bg-rose-500",
  },
};

type Entry = { tone: Tone; label: string };

// Canonical statuses + common synonyms mapped onto the universal system.
const registry: Record<string, Entry> = {
  // canonical
  draft: { tone: "neutral", label: "Draft" },
  pending_review: { tone: "warning", label: "Pending Review" },
  needs_changes: { tone: "warning", label: "Needs Changes" },
  approved: { tone: "success", label: "Approved" },
  published: { tone: "success", label: "Published" },
  scheduled: { tone: "info", label: "Scheduled" },
  featured: { tone: "premium", label: "Featured" },
  rejected: { tone: "danger", label: "Rejected" },
  archived: { tone: "neutral", label: "Archived" },
  expired: { tone: "neutral", label: "Expired" },
  reported: { tone: "danger", label: "Reported" },
  suspended: { tone: "danger", label: "Suspended" },

  // synonyms / legacy values normalized to canonical tone+label
  pending: { tone: "warning", label: "Pending Review" },
  in_review: { tone: "warning", label: "Pending Review" },
  awaiting_review: { tone: "warning", label: "Pending Review" },
  changes_requested: { tone: "warning", label: "Needs Changes" },
  needs_follow_up: { tone: "warning", label: "Needs Follow Up" },
  in_progress: { tone: "warning", label: "In Progress" },
  waiting: { tone: "warning", label: "Waiting" },

  active: { tone: "success", label: "Active" },
  live: { tone: "success", label: "Live" },
  paid: { tone: "success", label: "Paid" },
  succeeded: { tone: "success", label: "Paid" },
  completed: { tone: "success", label: "Completed" },
  captured: { tone: "success", label: "Paid" },
  won: { tone: "success", label: "Won" },

  sponsored: { tone: "premium", label: "Sponsored" },
  premium: { tone: "premium", label: "Premium" },

  expiring: { tone: "warning", label: "Expiring" },
  closed: { tone: "neutral", label: "Closed" },
  paused: { tone: "neutral", label: "Paused" },
  void: { tone: "neutral", label: "Void" },
  inactive: { tone: "neutral", label: "Inactive" },

  spam: { tone: "danger", label: "Spam" },
  failed: { tone: "danger", label: "Failed" },
  banned: { tone: "danger", label: "Banned" },
  lost: { tone: "danger", label: "Lost" },
  opportunity: { tone: "info", label: "Opportunity" },
  incomplete: { tone: "warning", label: "Incomplete" },
};

function normalize(input?: string | null): Entry {
  const s = (input ?? "").toString().toLowerCase().trim().replace(/\s+/g, "_");
  if (!s) return { tone: "neutral", label: "—" };
  if (registry[s]) return registry[s];
  return {
    tone: "neutral",
    label: s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  };
}

export default function StatusBadge({
  status,
  className,
  size = "sm",
  showDot = true,
}: {
  status?: string | null;
  className?: string;
  size?: "sm" | "md";
  showDot?: boolean;
}) {
  const { tone, label } = normalize(status);
  const t = toneStyles[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        t.wrap,
        className,
      )}
    >
      {showDot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden />}
      {label}
    </span>
  );
}
