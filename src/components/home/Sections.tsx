import { Link } from "react-router-dom";
import { MapPin, Megaphone, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUserLocation } from "@/hooks/useUserLocation";
import { homeBrowseHref, homeScope } from "@/lib/home/discovery";
import HomeInventorySection from "./HomeInventorySection";

export const EventsSection = () => <HomeInventorySection module="events" />;
export const DealsSection = () => <HomeInventorySection module="deals" />;
export const DirectorySection = () => <HomeInventorySection module="directory" />;
export const MarketplaceSection = () => <HomeInventorySection module="marketplace" />;
export const VideoSection = () => <HomeInventorySection module="tv" />;
export const NewsSection = () => <HomeInventorySection module="news" />;
export const JobsSection = () => <HomeInventorySection module="jobs" />;

export const MapSection = () => {
  const { location } = useUserLocation();
  return <section className="container py-8">
    <p className="text-xs font-bold uppercase text-primary mb-2">{homeScope("directory", location)}</p>
    <div className="flex flex-wrap items-center justify-between gap-5 border-y border-border py-6">
      <div><h2 className="text-2xl font-bold text-secondary flex items-center gap-2"><MapPin aria-hidden="true" className="h-6 w-6 text-primary" />Explore businesses</h2><p className="text-sm text-muted-foreground mt-2">Browse the business directory {location.city === "all" && location.state === "all" ? "across the United States" : `in ${location.label}`}.</p></div>
      <Button asChild variant="outline"><Link to={homeBrowseHref("directory", location)}>Browse businesses</Link></Button>
    </div>
  </section>;
};

export const BusinessCTA = () => <section className="container pb-14">
  <div className="grid md:grid-cols-2 gap-8 border-t border-border pt-8">
    <div><Megaphone aria-hidden="true" className="h-7 w-7 text-primary" /><h3 className="text-2xl font-bold mt-3">List your business on DesiHerald</h3><p className="text-sm text-muted-foreground mt-2">Share your business details with the community.</p><Button asChild variant="hero" className="mt-5"><Link to="/directory/new">List your business</Link></Button></div>
    <div><Tag aria-hidden="true" className="h-7 w-7 text-primary" /><h3 className="text-2xl font-bold mt-3">Share an offer from your business</h3><p className="text-sm text-muted-foreground mt-2">Submit a deal for review on DesiHerald.</p><Button asChild variant="outline" className="mt-5"><Link to="/deals/submit">Submit a deal</Link></Button></div>
  </div>
</section>;
