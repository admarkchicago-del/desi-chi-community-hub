import { Utensils, Calendar, Tag, Briefcase, Building2, Play, Newspaper, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import HeroSearchBar from "@/components/home/HeroSearchBar";
import heroImg from "@/assets/hero-chicago.jpg";
import { useUserLocation } from "@/hooks/useUserLocation";
import { homeBrowseHref, type HomeModule } from "@/lib/home/discovery";

const quickActions = [
  { icon: Utensils, label: "Restaurants", color: "text-primary", to: "/directory?category=restaurants" },
  { icon: Calendar, label: "Events", color: "text-accent", to: "/events" },
  { icon: Tag, label: "Deals", color: "text-success", to: "/deals" },
  { icon: Briefcase, label: "Jobs", color: "text-secondary", to: "/jobs" },
  { icon: Building2, label: "Directory", color: "text-primary", to: "/directory" },
  { icon: Play, label: "Videos", color: "text-destructive", to: "/videos" },
  { icon: Newspaper, label: "News", color: "text-accent", to: "/news" },
  { icon: ShoppingBag, label: "Marketplace", color: "text-success", to: "/marketplace" },
];

const Hero = () => {
  const { location } = useUserLocation();
  const local = location.city !== "all" || location.state !== "all";
  const shortcut = (label: string, to: string) => {
    const modules: Record<string, HomeModule> = { Restaurants: "directory", Directory: "directory", Events: "events", Deals: "deals", Jobs: "jobs", Videos: "tv", News: "news", Marketplace: "marketplace" };
    const module = modules[label];
    if (!module) return to;
    const href = homeBrowseHref(module, location);
    return label === "Restaurants" ? `${href}${href.includes("?") ? "&" : "?"}category=Restaurants` : href;
  };
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <img
          src={heroImg}
          alt="South Asian community festival in Chicago"
          width={1920}
          height={1080}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-hero" />
      </div>

      <div className="relative container py-6 md:py-20">
        <div className="max-w-4xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary/60 backdrop-blur px-3 py-1 text-xs font-semibold text-secondary-foreground border border-border/20 mb-5">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            {local ? `South Asian community · ${location.label}` : "South Asian community across the United States"}
          </span>
          <h1 className="text-3xl md:text-6xl font-bold text-secondary-foreground tracking-normal leading-[1.05]">
            DesiHerald <span className="block text-primary">{local ? `Discover ${location.city !== "all" ? location.city : location.label}` : "Discover your community"}</span>
          </h1>
          <p className="mt-3 text-base md:text-lg text-secondary-foreground/80 max-w-xl">
            Businesses, stories, events and opportunities from our community.
          </p>

          {/* Sulekha-style location + keyword search */}
          <div className="mt-5 md:mt-8">
            <HeroSearchBar placeholder="Search restaurants, events, jobs…" />
          </div>


          {/* Quick actions */}
          <div className="mt-5 md:mt-8 grid grid-cols-4 lg:grid-cols-8 gap-2 md:gap-3">
            {quickActions.map(({ icon: Icon, label, color, to }) => (
              <Link
                key={label}
                to={shortcut(label, to)}
                className="group min-w-0 flex flex-col items-center gap-1.5 rounded-xl bg-secondary/50 backdrop-blur-md hover:bg-secondary/70 border border-border/20 p-2 transition-smooth focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className={`h-9 w-9 grid place-items-center rounded-lg bg-background ${color}`}>
                  <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                </div>
                <span className="text-[11px] md:text-xs font-medium text-secondary-foreground">{label === "Videos" ? "TV" : label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
