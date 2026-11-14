import { Building2, Store, Newspaper, Film, Tv, Calendar, Briefcase, Tag, Inbox } from "lucide-react";
import type { AccountModule, ModuleSummary } from "./summary";

export type PostModuleRow = {
  module: AccountModule; label: string; icon: typeof Building2;
  manage: string; create: string; createLabel: string;
  requires?: (s: ModuleSummary) => { ok: boolean; label: string; href: string };
};

export const MY_POSTS_MODULES: PostModuleRow[] = [
  { module: "directory", label: "Businesses", icon: Building2, manage: "/dashboard/businesses", create: "/directory/new", createLabel: "Add business" },
  { module: "marketplace", label: "Marketplace listings", icon: Store, manage: "/dashboard/marketplace", create: "/marketplace/new", createLabel: "Post an ad" },
  { module: "news", label: "News articles", icon: Newspaper, manage: "/dashboard/news", create: "/news/submit", createLabel: "Submit a story" },
  { module: "news_submissions", label: "Story submissions", icon: Inbox, manage: "/dashboard/news", create: "/news/submit", createLabel: "Submit a story" },
  { module: "reels", label: "Reels", icon: Film, manage: "/dashboard/reels", create: "/dashboard/reels", createLabel: "Upload reel" },
  { module: "tv", label: "DesiHeraldTV videos", icon: Tv, manage: "/dashboard/videos", create: "/videos/submit", createLabel: "Submit video" },
  { module: "events", label: "Events", icon: Calendar, manage: "/dashboard/events", create: "/events/submit", createLabel: "Submit event",
    requires: (s) => ({ ok: s.capabilities.isOrganizer === true, label: "Set up organizer profile", href: "/dashboard/events/organizer" }) },
  { module: "jobs", label: "Job posts", icon: Briefcase, manage: "/dashboard/jobs", create: "/jobs/post", createLabel: "Post a job" },
  { module: "deals", label: "Deals", icon: Tag, manage: "/dashboard/deals", create: "/deals/submit", createLabel: "Submit a deal" },
];

