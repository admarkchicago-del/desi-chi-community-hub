import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Megaphone, ArrowLeft } from "lucide-react";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import ListingForm from "@/components/marketplace/ListingForm";
import { useAuth } from "@/hooks/useAuth";
import logo from "@/assets/desiherald-logo-new.png";

const PostClassified = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth?redirect=/marketplace/new", { replace: true });
    }
  }, [user, authLoading, navigate]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <header className="sticky top-0 z-40 w-full bg-background/85 backdrop-blur-lg border-b border-border/60">
        <div className="container flex h-14 md:h-[72px] items-center gap-4">
          <Link to="/marketplace" className="flex items-center shrink-0">
            <img src={logo} alt="DesiHerald" className="h-8 md:h-10 w-auto object-contain" />
          </Link>
          <span className="text-sm text-muted-foreground hidden sm:inline">Post a Marketplace Listing</span>
        </div>
      </header>

      <main className="container py-8 md:py-12">
        <div className="max-w-3xl mx-auto">
          <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3">
            <ArrowLeft className="h-4 w-4" /> Back to marketplace
          </Link>
          <div className="flex items-center gap-3 mb-4">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary grid place-items-center">
              <Megaphone className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-primary">Marketplace</span>
              <h1 className="text-2xl md:text-3xl font-bold text-secondary">Post your ad</h1>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Free to post. Save a draft any time — when you submit, our team reviews it (usually within
            a few hours) and then it goes live to buyers in the community.
          </p>

          <ListingForm onSaved={() => navigate("/dashboard/marketplace")} />
        </div>
      </main>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default PostClassified;
