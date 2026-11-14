import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import Hero from "@/components/home/Hero";
import {
  EventsSection,
  MarketplaceSection,
  DealsSection,
  DirectorySection,
  VideoSection,
  NewsSection,
  JobsSection,
  MapSection,
  BusinessCTA,
} from "@/components/home/Sections";
import ReelsSection from "@/components/home/ReelsSection";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import CommunityHighlights from "@/components/home/CommunityHighlights";

const Index = () => {
  useDocumentMeta({ title: "DesiHerald — South Asian Community Network", description: "Discover businesses, news, Reels, TV, upcoming events, jobs and current deals from the South Asian community.", canonicalPath: "/" });
  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <Hero />
        <CommunityHighlights />
        <EventsSection />
        <DealsSection />
        <DirectorySection />
        <MarketplaceSection />
        <VideoSection />
        <NewsSection />
        <ReelsSection />
        <JobsSection />
        <MapSection />
        <BusinessCTA />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Index;
