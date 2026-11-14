import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, Eye, MousePointerClick, MessageSquare, TrendingUp, TrendingDown, Minus,
  AlertTriangle, ExternalLink, MapPin, LayoutGrid,
} from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  RANGE_OPTIONS, useAdminDemandGaps, useAdminOverview, useAdminTopBusinesses, useAdminTopQueries,
} from "@/hooks/useDirectoryAnalytics";

const pct = (now: number, prev: number): number | null => {
  if (!prev) return now > 0 ? 100 : null;
  return Math.round(((now - prev) / prev) * 100);
};

const Trend = ({ change }: { change: number | null }) => {
  if (change === null) return <span className="text-xs text-muted-foreground flex items-center gap-1"><Minus className="h-3 w-3" />no prior data</span>;
  const up = change >= 0;
  return (
    <span className={`text-xs flex items-center gap-1 ${up ? "text-emerald-600" : "text-rose-600"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{up ? "+" : ""}{change}%
    </span>
  );
};

const Stat = ({ icon: Icon, label, value, change, hint }: { icon: any; label: string; value: number; change?: number | null; hint?: string }) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground font-medium">
        <Icon className="h-3.5 w-3.5" />{label}
      </div>
      <div className="text-2xl font-bold mt-1">{value.toLocaleString()}</div>
      {change !== undefined && <Trend change={change} />}
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </CardContent>
  </Card>
);

const ratio = (v: number | null) => (v === null || v === undefined ? "—" : `${(Number(v) * 100).toFixed(1)}%`);

/**
 * Platform-wide directory analytics for staff: demand, supply gaps and
 * which listings actually deliver value to owners.
 */
export default function AdminDirectoryAnalytics() {
  const [days, setDays] = useState(30);
  const { data: overview, isLoading } = useAdminOverview(days);
  const { data: top = [] } = useAdminTopBusinesses(days, 20);
  const { data: queries = [] } = useAdminTopQueries(days, false, 15);
  const { data: zeroQueries = [] } = useAdminTopQueries(days, true, 15);
  const { data: categoryGaps = [] } = useAdminDemandGaps("category", days, 12);
  const { data: cityGaps = [] } = useAdminDemandGaps("city", days, 12);

  const zeroRate = overview && overview.searches ? overview.zero_result_searches / overview.searches : 0;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Directory Analytics"
        description="Search demand, listing exposure and business value delivered."
        actions={
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RANGE_OPTIONS.map((r) => <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={Search} label="Searches" value={overview?.searches ?? 0} change={pct(overview?.searches ?? 0, overview?.prev_searches ?? 0)} hint={`${((zeroRate) * 100).toFixed(1)}% returned nothing`} />
          <Stat icon={Eye} label="Profile views" value={overview?.profile_views ?? 0} change={pct(overview?.profile_views ?? 0, overview?.prev_profile_views ?? 0)} />
          <Stat icon={MousePointerClick} label="Contact actions" value={overview?.actions ?? 0} change={pct(overview?.actions ?? 0, overview?.prev_actions ?? 0)} />
          <Stat icon={MessageSquare} label="Leads" value={overview?.leads ?? 0} change={pct(overview?.leads ?? 0, overview?.prev_leads ?? 0)} />
        </div>
      )}

      <Tabs defaultValue="businesses">
        <TabsList>
          <TabsTrigger value="businesses">Top listings</TabsTrigger>
          <TabsTrigger value="demand">Search demand</TabsTrigger>
          <TabsTrigger value="gaps">Supply gaps</TabsTrigger>
        </TabsList>

        <TabsContent value="businesses" className="mt-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Listings delivering the most value</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground border-b">
                    <tr>
                      <th className="text-left p-3">Business</th>
                      <th className="text-right p-3">Impressions</th>
                      <th className="text-right p-3">Views</th>
                      <th className="text-right p-3">CTR</th>
                      <th className="text-right p-3">Actions</th>
                      <th className="text-right p-3">Leads</th>
                      <th className="text-right p-3">Conv.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.length === 0 && (
                      <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No activity recorded in this period yet.</td></tr>
                    )}
                    {top.map((b) => (
                      <tr key={b.business_id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="p-3">
                          <Link to={`/directory/${b.slug}`} target="_blank" className="font-medium hover:underline flex items-center gap-1">
                            {b.name}<ExternalLink className="h-3 w-3 text-muted-foreground" />
                          </Link>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                            <span>{b.category ?? "—"}</span>
                            <span>·</span>
                            <span>{[b.city, b.state].filter(Boolean).join(", ") || "—"}</span>
                            {b.verified && <Badge variant="secondary" className="text-[10px]">Verified</Badge>}
                            {b.plan && b.plan !== "free" && <Badge className="text-[10px] capitalize">{b.plan}</Badge>}
                          </div>
                        </td>
                        <td className="p-3 text-right">{Number(b.impressions).toLocaleString()}</td>
                        <td className="p-3 text-right">{Number(b.profile_views).toLocaleString()}</td>
                        <td className="p-3 text-right">{ratio(b.ctr)}</td>
                        <td className="p-3 text-right">{Number(b.actions).toLocaleString()}</td>
                        <td className="p-3 text-right">{Number(b.leads).toLocaleString()}</td>
                        <td className="p-3 text-right">{ratio(b.conversion)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="demand" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Top searches</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {queries.length === 0 && <p className="text-muted-foreground">No searches recorded yet.</p>}
              {queries.map((q) => (
                <div key={q.query} className="flex items-center justify-between border rounded-lg p-2.5">
                  <span className="truncate">{q.query}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-3">
                    {Number(q.searches).toLocaleString()} searches · avg {Number(q.avg_results ?? 0).toFixed(1)} results
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="border-amber-500/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-600" />Searches with zero results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {zeroQueries.length === 0 && <p className="text-muted-foreground">No dead-end searches. Coverage looks healthy.</p>}
              {zeroQueries.map((q) => (
                <div key={q.query} className="flex items-center justify-between border rounded-lg p-2.5">
                  <span className="truncate">{q.query}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-3">{Number(q.zero_results).toLocaleString()} times</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gaps" className="mt-4 grid gap-4 lg:grid-cols-2">
          {[
            { title: "Categories", icon: LayoutGrid, rows: categoryGaps },
            { title: "Cities", icon: MapPin, rows: cityGaps },
          ].map((block) => (
            <Card key={block.title}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><block.icon className="h-4 w-4" />{block.title}: demand vs supply</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {block.rows.length === 0 && <p className="text-muted-foreground">Not enough data yet.</p>}
                {block.rows.map((r) => (
                  <div key={r.label} className="flex items-center justify-between border rounded-lg p-2.5">
                    <span className="truncate capitalize">{r.label}</span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-3">
                      {Number(r.demand).toLocaleString()} searches · {Number(r.supply).toLocaleString()} listings
                      {Number(r.zero_result_demand) > 0 && (
                        <span className="text-amber-600"> · {Number(r.zero_result_demand)} dead ends</span>
                      )}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <p className="text-xs text-muted-foreground">
        Sessions are de-duplicated, bots excluded, and preview traffic is reported separately from production.
      </p>
    </div>
  );
}
