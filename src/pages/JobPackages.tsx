import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Star, Sparkles, Flame, Award, FileSearch, Mail, Home, Share2 } from "lucide-react";

const PACKAGES = [
  { kind: "free", name: "Free Basic Listing", price: 0, duration: "30 days", icon: Check,
    features: ["30-day visibility", "Easy Apply", "Searchable", "Standard placement"] },
  { kind: "featured", name: "Featured Job", price: 49, duration: "30 days", icon: Star,
    features: ["Featured badge", "Top of category", "2x visibility", "Highlighted card"] },
  { kind: "sponsored", name: "Sponsored Boost", price: 99, duration: "30 days", icon: Sparkles,
    features: ["Homepage rotation", "Sponsored label", "5x visibility", "Pinned in alerts"] },
  { kind: "urgent", name: "Urgent Hiring Badge", price: 19, duration: "14 days", icon: Flame,
    features: ["Urgent badge", "Priority in alerts", "Bold call-to-action"] },
  { kind: "employer_upgrade", name: "Employer Profile Upgrade", price: 29, duration: "30 days", icon: Award,
    features: ["Verified employer page", "Gallery", "Pinned jobs", "Custom CTA"] },
  { kind: "resume_access", name: "Resume Access", price: 149, duration: "30 days", icon: FileSearch,
    features: ["Search candidate database", "Unlock resumes", "Save shortlists", "Direct messaging"] },
  { kind: "newsletter_blast", name: "Newsletter Job Blast", price: 79, duration: "1 issue", icon: Mail,
    features: ["Weekly newsletter feature", "Targeted by category", "Click tracking"] },
  { kind: "homepage_placement", name: "Homepage Job Placement", price: 129, duration: "14 days", icon: Home,
    features: ["Homepage card", "Reels Now-Hiring chip", "Maximum reach"] },
  { kind: "social_promo", name: "Social Media Job Promo", price: 59, duration: "1 week", icon: Share2,
    features: ["1 Instagram post", "1 Facebook post", "Story share"] },
];

const JobPackages = () => (
  <div className="min-h-screen bg-background pb-16 lg:pb-0">
    <Header />
    <section className="bg-gradient-to-b from-secondary/10 to-transparent border-b border-border/60">
      <div className="container py-12 text-center">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight">Hire faster with the right package</h1>
        <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">Free basic listings always available. Boost visibility, unlock resumes, or feature your role across DesiHerald.</p>
        <div className="mt-6"><Button asChild variant="hero" size="lg"><Link to="/jobs/post">Post a Job</Link></Button></div>
      </div>
    </section>

    <section className="container py-10">
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {PACKAGES.map((p) => {
          const Icon = p.icon;
          return (
            <article key={p.kind} className="rounded-2xl bg-card border border-border/60 p-6 flex flex-col">
              <div className="flex items-start justify-between">
                <span className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center"><Icon className="h-5 w-5" /></span>
                <div className="text-right">
                  <div className="text-2xl font-bold">{p.price === 0 ? "Free" : `$${p.price}`}</div>
                  <div className="text-xs text-muted-foreground">{p.duration}</div>
                </div>
              </div>
              <h3 className="mt-4 font-semibold text-lg">{p.name}</h3>
              <ul className="mt-3 space-y-1.5 text-sm text-foreground/80 flex-1">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />{f}</li>)}
              </ul>
              <Button asChild className="mt-5 w-full" variant={p.kind === "free" ? "outline" : "default"}>
                <Link to="/jobs/post">{p.kind === "free" ? "Post free" : "Choose package"}</Link>
              </Button>
            </article>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground text-center mt-6">Live payment processing is not yet enabled. Paid packages activate once a payment provider is connected.</p>
    </section>
    <Footer />
    <MobileNav />
  </div>
);

export default JobPackages;
