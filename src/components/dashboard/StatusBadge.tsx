import { Badge } from "@/components/ui/badge";

export type AnyStatus =
  | "draft" | "pending" | "live" | "needs_changes" | "rejected"
  | "paused" | "expired" | "completed" | "sold" | "active" | "redeemed"
  | "verified" | "sold_out" | "cancelled" | "filled"
  | "applied" | "viewed" | "shortlisted" | "hired"
  | "new" | "contacted" | "won" | "lost"
  | "saved" | "claimed";

const MAP: Record<AnyStatus, { label: string; cls: string }> = {
  draft:         { label: "Draft",          cls: "bg-muted text-muted-foreground border-border" },
  pending:       { label: "Pending Review", cls: "bg-amber-500/15 text-amber-700 border-amber-500/30" },
  live:          { label: "Live",           cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  active:        { label: "Active",         cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  verified:      { label: "Verified",       cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  needs_changes: { label: "Needs Changes",  cls: "bg-orange-500/15 text-orange-700 border-orange-500/30" },
  rejected:      { label: "Rejected",       cls: "bg-rose-500/15 text-rose-700 border-rose-500/30" },
  cancelled:     { label: "Cancelled",      cls: "bg-rose-500/15 text-rose-700 border-rose-500/30" },
  paused:        { label: "Paused",         cls: "bg-sky-500/15 text-sky-700 border-sky-500/30" },
  expired:       { label: "Expired",        cls: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30" },
  completed:     { label: "Completed",      cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  sold:          { label: "Sold",           cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  sold_out:      { label: "Sold Out",       cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  filled:        { label: "Filled",         cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  redeemed:      { label: "Redeemed",       cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  applied:       { label: "Applied",        cls: "bg-sky-500/15 text-sky-700 border-sky-500/30" },
  viewed:        { label: "Viewed",         cls: "bg-sky-500/15 text-sky-700 border-sky-500/30" },
  shortlisted:   { label: "Shortlisted",    cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  hired:         { label: "Hired",          cls: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  new:           { label: "New",            cls: "bg-primary/15 text-primary border-primary/30" },
  contacted:     { label: "Contacted",      cls: "bg-sky-500/15 text-sky-700 border-sky-500/30" },
  won:           { label: "Won",            cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  lost:          { label: "Lost",           cls: "bg-rose-500/15 text-rose-700 border-rose-500/30" },
  saved:         { label: "Saved",          cls: "bg-sky-500/15 text-sky-700 border-sky-500/30" },
  claimed:       { label: "Claimed",        cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
};

export default function StatusBadge({ status }: { status: AnyStatus }) {
  const m = MAP[status] ?? MAP.draft;
  return <Badge variant="outline" className={`${m.cls} font-normal`}>{m.label}</Badge>;
}
