import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Home, Compass, Plus, User, Clapperboard } from "lucide-react";
import { reelsTabHref } from "@/lib/reels/navigation";
import { cn } from "@/lib/utils";

const items = [
  { icon: Home, label: "Home", to: "/" },
  { icon: Clapperboard, label: "Shorts", to: "/reels" },
  { icon: Compass, label: "Explore", to: "/reels?tab=explore" },
  { icon: Plus, label: "Post", to: "/dashboard/reels/new", accent: true },
  { icon: User, label: "My Reels", to: "/dashboard/reels" },
];

const ReelsBottomNav = ({ activeTab }: { activeTab: string }) => {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  return (
    <nav aria-label="Reels navigation" className="reels-bottom-nav fixed bottom-0 inset-x-0 z-50 bg-black/85 backdrop-blur-lg border-t border-white/10 text-white">
      <ul className="grid grid-cols-5">
        {items.map(({ icon: Icon, label, to, accent }) => {
          const tabKey = to.includes("tab=") ? to.split("tab=")[1] : (to === "/reels" ? "feed" : "home");
          const isActive = to === "/" ? pathname === "/" : activeTab === tabKey;
          return (
            <li key={label}>
              <Link
                to={to === "/reels" ? reelsTabHref(params, "feed") : to.includes("tab=explore") ? reelsTabHref(params, "explore") : to}
                aria-label={label === "Post" ? "Post a reel" : label}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-16 py-2 text-xs font-medium transition-smooth",
                  isActive ? "text-[hsl(0,84%,58%)]" : "text-white/70 hover:text-white",
                )}
              >
                {accent ? (
                  <span className="h-9 w-12 grid place-items-center rounded-lg bg-[hsl(0,84%,58%)] text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                ) : (
                  <Icon className={cn("h-5 w-5", isActive && "fill-[hsl(0,84%,58%)]/15")} />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="h-[env(safe-area-inset-bottom)] bg-black" />
    </nav>
  );
};

export default ReelsBottomNav;
