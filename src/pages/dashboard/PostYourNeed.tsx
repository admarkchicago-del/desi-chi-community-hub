import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import {
  Building2, Search, Star, BadgeCheck, Store, ShoppingBag, Calendar, Ticket,
  Briefcase, Users, Tag, Newspaper, Film, Megaphone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Tile { label: string; desc: string; href: string; icon: LucideIcon; }

const TILES: Tile[] = [
  { label: "Find a Business",        desc: "Browse the South Asian directory near you.",     href: "/directory",                icon: Search },
  { label: "Recommend a Business",   desc: "Suggest a great spot you love.",                 href: "/directory/new",            icon: Star },
  { label: "Claim My Business",      desc: "Take ownership of an existing listing.",         href: "/dashboard/businesses",     icon: BadgeCheck },
  { label: "Post Something for Sale", desc: "List an item in the marketplace.",              href: "/marketplace/new",          icon: Store },
  { label: "Find Something to Buy",  desc: "Browse local marketplace listings.",             href: "/marketplace",              icon: ShoppingBag },
  { label: "Submit an Event",        desc: "Add your community event to the calendar.",      href: "/events/submit",            icon: Calendar },
  { label: "Buy Event Tickets",      desc: "Discover and book upcoming events.",             href: "/events",                   icon: Ticket },
  { label: "Find a Job",             desc: "Search South Asian-friendly jobs.",              href: "/jobs",                     icon: Briefcase },
  { label: "Hire Someone",           desc: "Post a job and review applicants.",              href: "/jobs/post",                icon: Users },
  { label: "Claim a Deal",           desc: "Browse and claim deals near you.",               href: "/deals",                    icon: Tag },
  { label: "Submit a News Tip",      desc: "Share a local story with editors.",              href: "/dashboard/news",           icon: Newspaper },
  { label: "Upload a Reel",          desc: "Post a short video to the community feed.",      href: "/dashboard/reels",          icon: Film },
  { label: "Promote My Business",    desc: "Boost a listing, deal, or event.",               href: "/dashboard/billing",        icon: Megaphone },
];

export default function PostYourNeed() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">What do you need today?</h1>
        <p className="text-sm text-muted-foreground">Pick an action — we'll take you to the right place.</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TILES.map((t) => (
          <Link key={t.label} to={t.href} className="group">
            <Card className="hover:shadow-sm transition-shadow group-hover:border-primary/40 h-full">
              <CardContent className="p-4 flex items-start gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <t.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold">{t.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{t.desc}</div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
