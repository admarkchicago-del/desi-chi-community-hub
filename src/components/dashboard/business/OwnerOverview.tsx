import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BadgeCheck, ShieldOff, ExternalLink, MapPin, Check, AlertCircle, BarChart3, Clock } from "lucide-react";
import { completionItems, completionPercent, OWNER_STATUS_COPY, CLAIM_STATUS_COPY } from "@/lib/directory/ownerPortal";
import { isPublicListingStatus } from "@/lib/directory/status";
import type { OwnerBusiness, OwnerClaim } from "@/hooks/useOwnerBusinesses";

const TONE: Record<string, string> = {
  ok: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  warn: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  bad: "bg-rose-500/15 text-rose-700 border-rose-500/30",
  info: "bg-muted text-muted-foreground border-border",
};

export default function OwnerOverview({
  business,
  claim,
  onGoTo,
}: {
  business: OwnerBusiness;
  claim?: OwnerClaim;
  onGoTo: (tab: string) => void;
}) {
  const copy = OWNER_STATUS_COPY[business.status] || OWNER_STATUS_COPY.draft;
  const pct = completionPercent(business);
  const items = completionItems(business);
  const live = isPublicListingStatus(business.status);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
          {business.logo ? (
            <img src={business.logo} alt={`${business.name} logo`} className="h-16 w-16 rounded-lg object-cover border shrink-0" />
          ) : (
            <div className="h-16 w-16 rounded-lg border border-dashed grid place-items-center text-xs text-muted-foreground shrink-0">Logo</div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold truncate">{business.name}</h2>
            <div className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin className="h-3.5 w-3.5" />{[business.city, business.state].filter(Boolean).join(", ") || "No address yet"}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant="outline" className={TONE[copy.tone]}>{copy.label}</Badge>
              {business.verified ? (
                <Badge variant="outline" className={TONE.ok}><BadgeCheck className="h-3 w-3 mr-1" />Verified</Badge>
              ) : (
                <Badge variant="outline"><ShieldOff className="h-3 w-3 mr-1" />Not verified</Badge>
              )}
              <Badge variant="secondary">{business.category}</Badge>
            </div>
          </div>
          <div className="flex sm:flex-col gap-2 shrink-0">
            {live ? (
              <Button asChild size="sm" variant="outline">
                <a href={`/directory/${business.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 mr-1" />View public profile
                </a>
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled title="Available once your listing is published">
                <ExternalLink className="h-3.5 w-3.5 mr-1" />Not public yet
              </Button>
            )}
            <Button size="sm" onClick={() => onGoTo("profile")}>Edit profile</Button>
          </div>
        </CardContent>
      </Card>

      <Card className={copy.tone === "bad" ? "border-destructive/40" : undefined}>
        <CardContent className="p-4 flex gap-3">
          <AlertCircle className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
          <div className="text-sm">
            <p className="font-medium">{copy.label}</p>
            <p className="text-muted-foreground">{copy.message}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Verification and publication are separate. Desi Herald controls listing status, verification, featuring and plan.
            </p>
          </div>
        </CardContent>
      </Card>

      {claim && (
        <Card>
          <CardContent className="p-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium">Ownership claim</span>
              <Badge variant="outline" className="capitalize">{CLAIM_STATUS_COPY[claim.status]?.label || claim.status}</Badge>
              <span className="text-xs text-muted-foreground">submitted {new Date(claim.created_at).toLocaleDateString()}</span>
            </div>
            <p className="text-muted-foreground mt-1">{CLAIM_STATUS_COPY[claim.status]?.message}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Profile completion</CardTitle>
          <div className="flex items-center gap-3 pt-1">
            <Progress value={pct} className="h-2 flex-1" />
            <span className="text-sm font-medium">{pct}%</span>
          </div>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-2">
          {items.map((i) => (
            <div key={i.key} className="flex items-center justify-between border rounded-lg p-2.5 text-sm">
              <span className={i.done ? "text-muted-foreground line-through" : ""}>{i.label}</span>
              {i.done ? (
                <span className="h-5 w-5 rounded-full bg-emerald-500 text-white grid place-items-center"><Check className="h-3 w-3" /></span>
              ) : (
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => onGoTo(i.key === "hours" ? "hours" : ["logo", "cover", "gallery"].includes(i.key) ? "photos" : "profile")}>
                  Add
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4 text-sm flex gap-3">
            <BarChart3 className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <p className="text-muted-foreground">
              Business performance analytics will become available as Desi Herald activates listing analytics.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-sm flex gap-3">
            <Clock className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div className="text-muted-foreground">
              <p>Last updated {business.updated_at ? new Date(business.updated_at).toLocaleString() : "—"}</p>
              <p>Listed since {business.created_at ? new Date(business.created_at).toLocaleDateString() : "—"}</p>
              {business.geocode_status && business.geocode_status !== "ok" && (
                <p className="mt-1">Map location status: <span className="capitalize">{String(business.geocode_status).replace(/_/g, " ")}</span></p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Need a change to your business name, category or address reflected on the public site?{" "}
        <Link to="/dashboard/support" className="text-primary hover:underline">Contact Desi Herald</Link> — some changes are reviewed before they go live.
      </p>
    </div>
  );
}
