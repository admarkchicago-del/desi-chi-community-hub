import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus, Newspaper, Store, CalendarDays, Tag, Briefcase, ShoppingBag, Film, UploadCloud, Users2,
} from "lucide-react";

const items = [
  { label: "News article", to: "/admin/news", icon: Newspaper },
  { label: "Business", to: "/admin/directory", icon: Store },
  { label: "Event", to: "/admin/events", icon: CalendarDays },
  { label: "Deal", to: "/admin/deals", icon: Tag },
  { label: "Job", to: "/admin/jobs", icon: Briefcase },
  { label: "Marketplace listing", to: "/admin/marketplace", icon: ShoppingBag },
  { label: "Reel / Video", to: "/admin/reels", icon: Film },
  { label: "CRM contact", to: "/admin/crm", icon: Users2 },
];

export default function QuickCreateMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Create</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">Quick create</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((i) => (
          <DropdownMenuItem key={i.to} asChild>
            <Link to={i.to} className="flex items-center gap-2 cursor-pointer">
              <i.icon className="h-4 w-4 text-muted-foreground" /> {i.label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/admin/uploads" className="flex items-center gap-2 cursor-pointer">
            <UploadCloud className="h-4 w-4 text-muted-foreground" /> Bulk CSV upload
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
