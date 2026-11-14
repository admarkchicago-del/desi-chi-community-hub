import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search, MapPin, Briefcase, Bell, ArrowRight, Send, Sparkles, ShieldCheck,
  Zap, Heart, FileText, Award, Plane, MessageCircle, ChevronRight,
  UtensilsCrossed, ShoppingBag, Stethoscope, Pill, Code, Calculator, Home,
  Truck, Scissors, GraduationCap, HeartHandshake, PartyPopper, Megaphone,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import heroChicago from "@/assets/hero-chicago.jpg";
import JobListingCard from "@/components/jobs/JobListingCard";
import { JOB_CATEGORIES } from "@/data/jobsTaxonomy";
import { useSavedJobs, useJobsSearch } from "@/hooks/useJobs";
import JobCardSkeleton from "@/components/jobs/JobCardSkeleton";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";

const CAT_ICONS: Record<string, any> = {
  UtensilsCrossed, ShoppingBag, Stethoscope, Pill, Code, Calculator, Home,
  Truck, Scissors, GraduationCap, HeartHandshake, PartyPopper, Briefcase, Megaphone,
};

const JobsHero = () => {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const goSearch = (qv = q, locv = loc) => {
    const p = new URLSearchParams();
    if (qv) p.set("q", qv);
    if (locv) p.set("location", locv);
    nav(`/jobs/search?${p.toString()}`);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    goSearch();
  };
  return (
    <section className="relative">
      <div className="absolute inset-0">
        <img src={heroChicago} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-secondary via-secondary/90 to-secondary/60" />
      </div>
      <div className="relative container py-16 md:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-white/90 text-xs font-semibold backdrop-blur border border-white/15">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Jobs from South Asian businesses & employers
          </span>
          <h1 className="mt-5 text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.05]">
            Find Opportunities in Chicago's <span className="text-primary">Desi Community</span>
          </h1>
          <p className="mt-5 text-base md:text-lg text-white/80 leading-relaxed max-w-xl">
            Restaurants, clinics, retailers, IT, nonprofits — trusted community employers, all in one place.
          </p>
        </div>

        <form onSubmit={submit} className="mt-8 md:mt-10 bg-card rounded-2xl shadow-xl p-3 md:p-4 max-w-4xl">
          <div className="grid md:grid-cols-[1.4fr_1fr_auto] gap-2">
            <label className="flex items-center gap-2 px-4 py-3 rounded-xl bg-muted/50 md:bg-transparent">
              <Search className="h-4 w-4 text-muted-foreground" />
              <SearchAutocomplete
                value={q}
                onChange={setQ}
                scope="jobs"
                onSubmit={(v) => goSearch(v)}
                className="flex-1"
                renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
                  <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onFocus={onFocus}
                    onKeyDown={onKeyDown}
                    placeholder="Job title, keyword or company"
                    className="border-0 bg-transparent focus-visible:ring-0 px-0 h-auto"
                    {...aria}
                  />
                )}
              />
            </label>
            <label className="flex items-center gap-2 px-4 py-3 rounded-xl bg-muted/50 md:bg-transparent md:border-l border-border">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <Input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="City, zip or 'Remote'" className="border-0 bg-transparent focus-visible:ring-0 px-0 h-auto" />
            </label>
            <Button type="submit" variant="hero" size="lg" className="h-12 px-6 rounded-xl">
              <Search className="h-4 w-4" /> Search
            </Button>
          </div>
          <div className="px-2 pt-3 pb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold">Popular:</span>
            {["Restaurant Manager", "Pharmacy", "Driver", "Accountant", "Tutor", "Cashier"].map((s) => (
              <Link key={s} to={`/jobs/search?q=${encodeURIComponent(s)}`} className="px-2.5 py-1 rounded-full bg-muted hover:bg-primary/10 hover:text-primary transition-smooth">
                {s}
              </Link>
            ))}
          </div>
        </form>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="hero" size="lg"><Link to="/jobs/post"><Briefcase className="h-4 w-4" /> Post a Job</Link></Button>
          <Button asChild variant="outline" size="lg" className="bg-white/10 text-white border-white/20 hover:bg-white/20"><Link to="/jobs/profile"><FileText className="h-4 w-4" /> Upload Resume</Link></Button>
        </div>
      </div>
    </section>
  );
};

const CategoryGrid = () => (
  <section className="py-10 md:py-12 border-b border-border/60">
    <div className="container">
      <div className="flex items-end justify-between mb-5">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Browse by Category</h2>
          <p className="text-sm text-muted-foreground mt-1">Tailored to South Asian community businesses</p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 md:gap-4">
        {JOB_CATEGORIES.map((c) => {
          const Icon = CAT_ICONS[c.icon] || Briefcase;
          return (
            <Link key={c.slug} to={`/jobs/search?category=${c.slug}`}
              className="group flex flex-col items-center gap-2 p-4 rounded-2xl border border-border/50 bg-card hover:border-primary/40 hover:shadow-md transition-smooth">
              <span className="h-11 w-11 grid place-items-center rounded-2xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-xs md:text-sm font-semibold text-center leading-tight">{c.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  </section>
);

const FeaturedJobs = () => {
  const { jobs: all, loading } = useJobsSearch({ limit: 12 });
  const featured = useMemo(() => {
    const f = all.filter((j) => j.isFeatured || j.isSponsored);
    return (f.length ? f : all).slice(0, 4);
  }, [all]);
  const { isSaved, toggle } = useSavedJobs();
  return (
    <section className="py-10 md:py-14 bg-muted/30">
      <div className="container grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Featured Jobs</h2>
              <p className="text-sm text-muted-foreground mt-1">Hand-picked roles from trusted community employers</p>
            </div>
            <Link to="/jobs/search" className="hidden md:inline-flex items-center text-sm font-semibold text-primary gap-1 hover:gap-2 transition-all">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {loading
              ? Array.from({ length: 2 }).map((_, i) => <JobCardSkeleton key={i} />)
              : featured.length === 0
                ? <p className="text-sm text-muted-foreground sm:col-span-2">No featured roles right now — browse all open jobs.</p>
                : featured.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
          </div>
        </div>

        <aside className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/20 p-6">
            <span className="h-10 w-10 grid place-items-center rounded-xl bg-primary text-primary-foreground">
              <Bell className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-lg font-bold">Get Job Alerts</h3>
            <p className="text-sm text-muted-foreground mt-1">Be the first to know when matching roles go live.</p>
            <div className="mt-4 space-y-2">
              <Input placeholder="your@email.com" className="h-11 rounded-lg bg-background" />
              <Button asChild variant="hero" size="sm" className="w-full h-11 rounded-lg">
                <Link to="/jobs/alerts">Subscribe <Send className="h-4 w-4" /></Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl bg-secondary text-secondary-foreground p-6">
            <span className="h-10 w-10 grid place-items-center rounded-xl bg-primary text-primary-foreground">
              <Briefcase className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-lg font-bold">Hire the Right Talent</h3>
            <p className="text-sm text-secondary-foreground/75 mt-1">Reach thousands of South Asian professionals across Chicagoland.</p>
            <Button asChild variant="hero" size="sm" className="mt-4 w-full h-11 rounded-lg">
              <Link to="/jobs/post">Post a Job <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="mt-2 w-full h-11 rounded-lg bg-transparent border-white/20 text-white hover:bg-white/10">
              <Link to="/jobs/packages">See packages</Link>
            </Button>
          </div>
        </aside>
      </div>
    </section>
  );
};

const UrgentHiring = () => {
  const { jobs: urgent, loading } = useJobsSearch({ urgent: true, limit: 6 });
  const { isSaved, toggle } = useSavedJobs();
  if (!loading && urgent.length === 0) return null;
  return (
    <section className="py-10 md:py-12">
      <div className="container">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Urgent Hiring</h2>
            <p className="text-sm text-muted-foreground mt-1">Employers ready to interview this week</p>
          </div>
          <Link to="/jobs/search?urgent=1" className="text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2 transition-all">
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => <JobCardSkeleton key={i} />)
            : urgent.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
        </div>
      </div>
    </section>
  );
};

const RecentJobs = () => {
  const { jobs: recent, loading } = useJobsSearch({ limit: 6 });
  const { isSaved, toggle } = useSavedJobs();
  return (
    <section className="py-10 md:py-14 bg-muted/30">
      <div className="container">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Latest Community Jobs</h2>
            <p className="text-sm text-muted-foreground mt-1">Fresh listings from across Chicagoland</p>
          </div>
          <Link to="/jobs/search" className="text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2">Browse all <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => <JobCardSkeleton key={i} />)
            : recent.length === 0
              ? <p className="text-sm text-muted-foreground">No published jobs yet. Be the first to post one.</p>
              : recent.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
        </div>
      </div>
    </section>
  );
};

const TrustStrip = () => {
  const items = [
    { icon: ShieldCheck, t: "Trusted Employers", s: "Verified businesses & community references" },
    { icon: Zap, t: "Easy Apply", s: "One-click apply with your saved profile" },
    { icon: Bell, t: "Personalized Alerts", s: "Roles delivered the moment they go live" },
    { icon: Heart, t: "Community First", s: "Built for the South Asian diaspora" },
  ];
  return (
    <section className="py-10 md:py-14 border-t border-border/60">
      <div className="container grid grid-cols-2 lg:grid-cols-4 gap-5">
        {items.map(({ icon: Icon, t, s }) => (
          <div key={t} className="flex items-start gap-3">
            <span className="h-11 w-11 shrink-0 grid place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
            <div>
              <h4 className="text-sm font-bold">{t}</h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{s}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

const Jobs = () => (
  <div className="min-h-screen bg-background pb-16 lg:pb-0">
    <Header />
    <JobsHero />
    <CategoryGrid />
    <FeaturedJobs />
    <UrgentHiring />
    <RecentJobs />
    <TrustStrip />
    <Footer />
    <MobileNav />
  </div>
);

export default Jobs;
