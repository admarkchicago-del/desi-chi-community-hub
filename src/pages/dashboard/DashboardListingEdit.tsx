import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import EmptyState from "@/components/dashboard/EmptyState";
import ListingForm from "@/components/marketplace/ListingForm";
import { fetchSellerListing, type SellerListing } from "@/lib/marketplace/listings";
import { MARKETPLACE_STATUS_LABELS } from "@/lib/marketplace/status";

export default function DashboardListingEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [listing, setListing] = useState<SellerListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const row = await fetchSellerListing(id);
        setListing(row);
        if (!row) setError("This listing could not be found.");
      } catch (e: any) {
        setError(e?.message || "Could not load this listing.");
      }
      setLoading(false);
    })();
  }, [id]);

  if (loading) {
    return <div className="py-20 grid place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }
  if (error || !listing) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Listing unavailable"
        description={error || "This listing could not be found."}
        ctaLabel="Back to Marketplace"
        ctaHref="/dashboard/marketplace"
      />
    );
  }

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/dashboard/marketplace"><ArrowLeft className="h-4 w-4 mr-1.5" />Back to my listings</Link>
      </Button>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit listing</h1>
          <p className="text-sm text-muted-foreground">
            Currently {MARKETPLACE_STATUS_LABELS[listing.status].toLowerCase()}.
          </p>
        </div>
        <StatusBadge status={listing.status as any} />
      </div>

      <ListingForm
        listing={listing}
        banner={
          listing.status === "rejected" ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-800">
              <strong>Not approved.</strong>{" "}
              {listing.moderation_reason || "Please review the listing guidelines, correct the details and resubmit."}
            </div>
          ) : undefined
        }
        onSaved={() => navigate("/dashboard/marketplace")}
      />
    </div>
  );
}
