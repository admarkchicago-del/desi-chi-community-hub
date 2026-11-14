import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeCheck, ShieldOff, Star, Lock, Check, Gift, Info } from "lucide-react";
import { useBusinessEntitlements } from "@/hooks/useBusinessEntitlements";
import {
  DOWNGRADE_POLICY, FEATURE_LABELS, PLAN_LABELS, PLAN_MATRIX, PLAN_TAGLINES,
  entBool, entInt, type FeatureKey,
} from "@/lib/directory/entitlements";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";
import OwnerBillingPanel from "./OwnerBillingPanel";
import { BILLING_POLICY } from "@/lib/directory/billing";

const SHOWN: FeatureKey[] = [
  "profile.gallery_limit",
  "profile.extra_links",
  "profile.video",
  "analytics.range_days",
  "analytics.trends",
  "leads.history_days",
  "leads.export",
  "deals.create",
  "events.create",
];

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : null);

/**
 * Owner-facing commercial status. Read-only by design: plans are assigned by
 * Desi Herald staff, and there is no checkout in this phase — locked features
 * are explained, never sold with a fake purchase flow.
 */
export default function OwnerPlanCard({ business }: { business: OwnerBusiness }) {
  const { state, loading, entitlements } = useBusinessEntitlements(business.id);

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  const plan = state?.effective_plan || "free";
  const grants = state?.granted_features || [];

  return (
    <div className="space-y-4">
      <OwnerBillingPanel businessId={business.id} />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between gap-3 flex-wrap">
            <span>Your plan</span>
            <span className="flex items-center gap-2">
              <Badge className="capitalize">{PLAN_LABELS[plan] || plan}</Badge>
              {state?.featured && <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge>}
              {state?.verified
                ? <Badge variant="outline"><BadgeCheck className="h-3 w-3 mr-1" />Verified</Badge>
                : <Badge variant="outline"><ShieldOff className="h-3 w-3 mr-1" />Not verified</Badge>}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{PLAN_TAGLINES[plan] || PLAN_TAGLINES.free}</p>

          <div className="grid gap-2 sm:grid-cols-2">
            {fmt(state?.plan_expires_at) && (
              <div className="rounded-lg border border-border/60 p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Plan active until</div>
                <div className="font-semibold">{fmt(state?.plan_expires_at)}</div>
              </div>
            )}
            {state?.featured && fmt(state?.featured_ends_at) && (
              <div className="rounded-lg border border-border/60 p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Featured until</div>
                <div className="font-semibold">{fmt(state?.featured_ends_at)}</div>
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground flex gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            Verification and Featured placement are editorial decisions made by the Desi Herald team. They are
            separate from your plan, and paid access never changes your verification status or your search ranking.
          </p>

          {grants.length > 0 && (
            <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/30 p-3">
              <div className="text-xs font-semibold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Gift className="h-3.5 w-3.5" />Complimentary access granted by Desi Herald
              </div>
              <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                {grants.map((g) => (
                  <li key={g.feature_key}>
                    {FEATURE_LABELS[g.feature_key as FeatureKey] || g.feature_key}
                    {g.expires_at ? ` — until ${fmt(g.expires_at)}` : " — ongoing"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">What's included right now</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {SHOWN.map((key) => {
            const numeric = typeof entInt(entitlements, key) === "number" && !["profile.video", "analytics.trends", "leads.export", "deals.create", "events.create"].includes(key);
            const on = numeric ? entInt(entitlements, key) > 0 : entBool(entitlements, key);
            return (
              <div key={key} className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 text-sm ${on ? "border-border/60" : "border-dashed border-border/60 bg-muted/30"}`}>
                <span className="flex items-center gap-2">
                  {on ? <Check className="h-4 w-4 text-emerald-600" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                  {FEATURE_LABELS[key]}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {numeric ? entInt(entitlements, key) : on ? "Included" : "Available with Premium"}
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Plan comparison</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm min-w-[520px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Capability</th>
                <th className="py-2 px-3 font-medium">Free</th>
                <th className="py-2 px-3 font-medium">Premium</th>
                <th className="py-2 pl-3 font-medium">Featured add-on</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_MATRIX.map((row) => (
                <tr key={row.capability} className="border-t border-border/60">
                  <td className="py-2 pr-3">{row.capability}</td>
                  <td className="py-2 px-3 text-muted-foreground">{row.free}</td>
                  <td className="py-2 px-3 text-muted-foreground">{row.premium}</td>
                  <td className="py-2 pl-3 text-muted-foreground">{row.featuredAddOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground mt-3">
            {BILLING_POLICY.pricing} {BILLING_POLICY.downgradeCopy} Featured placement remains an editorial decision
            and is not sold from this dashboard.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">If your plan ends</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {DOWNGRADE_POLICY.map((d) => (
              <li key={d.feature}><span className="font-medium text-foreground">{d.feature}:</span> {d.onDowngrade}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
