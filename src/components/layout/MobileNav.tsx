import { Link, useLocation } from "react-router-dom";
import { Home, Tag, Calendar, Clapperboard, Newspaper, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { icon: Home, label: "Home", to: "/" },
  { icon: Newspaper, label: "News", to: "/news" },
  { icon: Plus, label: "Post", to: "/post-your-need" },
  { icon: Clapperboard, label: "Reels", to: "/reels" },
  { icon: Calendar, label: "Events", to: "/events" },
  { icon: Tag, label: "Deals", to: "/deals" },
];

const MobileNav = () => {
  const { pathname } = useLocation();
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-background/95 backdrop-blur-lg border-t border-border">
      <ul className="grid grid-cols-6">
        {items.map(({ icon: Icon, label, to }) => {
          const active = pathname === to;
          return (
            <li key={label}>
              <Link
                to={to}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-smooth",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "fill-primary/10")} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="h-[env(safe-area-inset-bottom)] bg-background" />
    </nav>
  );
};

export default MobileNav;
