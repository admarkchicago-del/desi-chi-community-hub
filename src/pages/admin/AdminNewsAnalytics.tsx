import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3, Eye, Loader2, MousePointerClick, Newspaper, RefreshCw,
  Search as SearchIcon, Share2, TrendingUp, Users, AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  NEWS_RANGE_OPTIONS, compactNumber, newsAnalytics, pct, rate,
  type NewsArticlePerformance, type NewsDimensionRow, type NewsOverview,
  type NewsRange, type NewsReferrerRow, type NewsSearchRow,
} from "@/lib/news/analytics";

const Stat = ({
  icon: Icon, label, value, sub, tone = "default",
}: {
  icon: typeof Eye; label: string; value: string; sub?: string;
  tone?: "default" | "warn" | "success";
}) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${tone === "warn" ? "text-amber-500" : tone === "success" ? "text-emerald-500" : "text-muted-foreground"}`} />
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </CardContent>
  </Card>
);

const Loading = () => (
  <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
    <Loader2 className="h-4 w-4 animate-spin" /> Loading audience data…
  </div>
);

const Empty = ({ message }: { message: string }) => (
  <div className="py-10 text-center text-sm text-muted-foreground">{message}</div>
);

/**
 * /admin/news-analytics — News audience intelligence (N6).
 *
 * Every number here comes from server-side reporting functions that exclude
 * staff previews, crawler traffic and non-production environments, so what
 * editors see is real audience behaviour rather than internal activity.
 */
export default function AdminNewsAnalytics() {
  const [range, setRange] = useState<NewsRange>("7d");
  const [tab, setTab] = useState("stories");

  const [overview, setOverview] = useState<NewsOverview | null>(null);
  const [articles, setArticles] = useState<NewsArticlePerformance[]>([]);
  const [categories, setCategories] = useState<NewsDimensionRow[]>([]);
  const [topics, setTopics] = useState<NewsDimensionRow[]>([]);
  const [locations, setLocations] = useState<NewsDimensionRow[]>([]);
  const [authors, setAuthors] = useState<NewsDimensionRow[]>([]);
  const [searches, setSearches] = useState<NewsSearchRow[]>([]);
  const [referrers, setReferrers] = useState<NewsReferrerRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [o, a, c, t, l, au, s, r] = await Promise.all([
        newsAnalytics.overview(range),
        newsAnalytics.articles(range, 50),
        newsAnalytics.dimension("category", range),
        newsAnalytics.dimension("topic", range),
        newsAnalytics.dimension("location", range),
        newsAnalytics.dimension("author", range),
        newsAnalytics.search(range, false, 40),
        newsAnalytics.referrers(range),
      ]);
      setOverview(o);
      setArticles(a || []);
      setCategories(c || []);
      setTopics(t || []);
      setLocations(l || []);
      setAuthors(au || []);
      setSearches(s || []);
      setReferrers(r || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load News analytics.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);

  const ctr = overview ? rate(overview.article_views, overview.impressions) : 0;
  const engagedRate = overview ? rate(overview.engaged_reads, overview.article_views) : 0;
  const completionRate = overview ? rate(overview.completions, overview.article_views) : 0;
  const zeroRate = overview ? rate(overview.zero_result_searches, overview.searches) : 0;

  const zeroResultQueries = useMemo(() => searches.filter((s) => s.zero_results > 0), [searches]);

  const dimensionTable = (rows: NewsDimensionRow[], emptyMsg: string) =>
    rows.length === 0 ? <Empty message={emptyMsg} /> : (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="text-right">Impressions</TableHead>
            <TableHead className="text-right">Views</TableHead>
            <TableHead className="text-right">Readers</TableHead>
            <TableHead className="text-right">Engaged</TableHead>
            <TableHead className="text-right">Read-through</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              <TableCell className="font-medium">{r.label}</TableCell>
              <TableCell className="text-right">{compactNumber(r.impressions)}</TableCell>
              <TableCell className="text-right">{compactNumber(r.article_views)}</TableCell>
              <TableCell className="text-right">{compactNumber(r.unique_readers)}</TableCell>
              <TableCell className="text-right">{compactNumber(r.engaged_reads)}</TableCell>
              <TableCell className="text-right">{pct(rate(r.completions, r.article_views))}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" /> News Audience
          </h1>
          <p className="text-sm text-muted-foreground">
            Real reader behaviour on published stories. Staff previews, crawler traffic and
            non-production environments are excluded from every number below.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as NewsRange)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
            aria-label="Reporting window"
          >
            {NEWS_RANGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/40">
          <CardContent className="p-5 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            <div>
              <p className="font-medium text-destructive">Analytics could not be loaded</p>
              <p className="text-sm text-muted-foreground mt-1">{error}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => void load()}>Try again</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Newspaper} label="Stories published" value={compactNumber(overview?.published_stories ?? 0)} sub="In this window" />
        <Stat icon={Eye} label="Article views" value={compactNumber(overview?.article_views ?? 0)} sub={`${compactNumber(overview?.impressions ?? 0)} impressions`} />
        <Stat icon={Users} label="Unique readers" value={compactNumber(overview?.unique_readers ?? 0)} sub={`${pct(ctr)} of impressions opened`} />
        <Stat icon={TrendingUp} label="Engaged reads" value={compactNumber(overview?.engaged_reads ?? 0)} sub={`${pct(engagedRate)} of views`} tone="success" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={BarChart3} label="Read-through" value={pct(completionRate)} sub={`${compactNumber(overview?.completions ?? 0)} completions`} />
        <Stat icon={SearchIcon} label="Searches" value={compactNumber(overview?.searches ?? 0)} sub={`${pct(zeroRate)} returned nothing`} tone={zeroRate > 20 ? "warn" : "default"} />
        <Stat icon={Share2} label="Shares" value={compactNumber(overview?.share_clicks ?? 0)} sub={`${compactNumber(overview?.related_clicks ?? 0)} related-story clicks`} />
        <Stat icon={MousePointerClick} label="Cross-module clicks" value={compactNumber(overview?.cross_module_clicks ?? 0)} sub="Into Directory, Events and more" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Audience breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="stories">Stories</TabsTrigger>
              <TabsTrigger value="sections">Sections</TabsTrigger>
              <TabsTrigger value="topics">Topics</TabsTrigger>
              <TabsTrigger value="places">Locations</TabsTrigger>
              <TabsTrigger value="authors">Authors</TabsTrigger>
              <TabsTrigger value="search">
                Search
                {zeroResultQueries.length > 0 && (
                  <Badge variant="destructive" className="ml-1.5 text-[10px]">{zeroResultQueries.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="referrers">Referrals</TabsTrigger>
            </TabsList>

            <div className="mt-4">
              {loading ? <Loading /> : (
                <>
                  <TabsContent value="stories" className="m-0">
                    {articles.length === 0 ? (
                      <Empty message="No reader activity on published stories in this window yet." />
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Story</TableHead>
                            <TableHead className="text-right">Impr.</TableHead>
                            <TableHead className="text-right">Views</TableHead>
                            <TableHead className="text-right">CTR</TableHead>
                            <TableHead className="text-right">Readers</TableHead>
                            <TableHead className="text-right">Engaged</TableHead>
                            <TableHead className="text-right">Read-through</TableHead>
                            <TableHead className="text-right">Shares</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {articles.map((a) => (
                            <TableRow key={a.article_id}>
                              <TableCell className="max-w-[340px]">
                                <Link
                                  to={`/news/${a.category || "news"}/${a.slug}`}
                                  className="font-medium hover:text-primary line-clamp-2"
                                >
                                  {a.title}
                                </Link>
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {a.category || "Uncategorised"}
                                  {a.author ? ` · ${a.author}` : ""}
                                  {a.published_at ? ` · ${new Date(a.published_at).toLocaleDateString()}` : ""}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">{compactNumber(a.impressions)}</TableCell>
                              <TableCell className="text-right font-medium">{compactNumber(a.article_views)}</TableCell>
                              <TableCell className="text-right">{pct(rate(a.article_views, a.impressions))}</TableCell>
                              <TableCell className="text-right">{compactNumber(a.unique_readers)}</TableCell>
                              <TableCell className="text-right">{compactNumber(a.engaged_reads)}</TableCell>
                              <TableCell className="text-right">{pct(rate(a.completions, a.article_views))}</TableCell>
                              <TableCell className="text-right">{compactNumber(a.share_clicks)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </TabsContent>

                  <TabsContent value="sections" className="m-0">
                    {dimensionTable(categories, "No section-level activity yet.")}
                  </TabsContent>
                  <TabsContent value="topics" className="m-0">
                    {dimensionTable(topics, "No topic-level activity yet. Tag stories with topics to see this.")}
                  </TabsContent>
                  <TabsContent value="places" className="m-0">
                    {dimensionTable(locations, "No location-level activity yet.")}
                  </TabsContent>
                  <TabsContent value="authors" className="m-0">
                    {dimensionTable(authors, "No author-level activity yet.")}
                  </TabsContent>

                  <TabsContent value="search" className="m-0 space-y-4">
                    {zeroResultQueries.length > 0 && (
                      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                        <span className="font-medium">{zeroResultQueries.length} searches returned nothing.</span>{" "}
                        These are direct commissioning signals — readers looked for coverage DesiHerald does not have.
                      </div>
                    )}
                    {searches.length === 0 ? (
                      <Empty message="No News searches in this window yet." />
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Query</TableHead>
                            <TableHead className="text-right">Searches</TableHead>
                            <TableHead className="text-right">Sessions</TableHead>
                            <TableHead className="text-right">Avg results</TableHead>
                            <TableHead className="text-right">Clicks</TableHead>
                            <TableHead className="text-right">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {searches.map((s) => (
                            <TableRow key={s.query}>
                              <TableCell className="font-medium">{s.query}</TableCell>
                              <TableCell className="text-right">{s.executions}</TableCell>
                              <TableCell className="text-right">{s.sessions}</TableCell>
                              <TableCell className="text-right">{s.avg_results ?? "—"}</TableCell>
                              <TableCell className="text-right">{s.result_clicks}</TableCell>
                              <TableCell className="text-right">
                                {s.zero_results > 0
                                  ? <Badge variant="destructive" className="text-[10px]">Coverage gap</Badge>
                                  : s.result_clicks === 0
                                    ? <Badge variant="secondary" className="text-[10px]">No clicks</Badge>
                                    : <Badge variant="outline" className="text-[10px]">Healthy</Badge>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </TabsContent>

                  <TabsContent value="referrers" className="m-0">
                    {referrers.length === 0 ? <Empty message="No referral data in this window yet." /> : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Source</TableHead>
                            <TableHead className="text-right">Views</TableHead>
                            <TableHead className="text-right">Readers</TableHead>
                            <TableHead className="text-right">Engaged</TableHead>
                            <TableHead className="text-right">Engagement rate</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {referrers.map((r) => (
                            <TableRow key={r.referrer_kind}>
                              <TableCell className="font-medium capitalize">{r.referrer_kind}</TableCell>
                              <TableCell className="text-right">{compactNumber(r.article_views)}</TableCell>
                              <TableCell className="text-right">{compactNumber(r.unique_readers)}</TableCell>
                              <TableCell className="text-right">{compactNumber(r.engaged_reads)}</TableCell>
                              <TableCell className="text-right">{pct(rate(r.engaged_reads, r.article_views))}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </TabsContent>
                </>
              )}
            </div>
          </Tabs>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Definitions — <strong>Impression</strong>: a story card at least half-visible for one second.{" "}
        <strong>View</strong>: the article page opened, deduped per reader session.{" "}
        <strong>Engaged read</strong>: 25+ active seconds and half the body scrolled.{" "}
        <strong>Read-through</strong>: readers who reached the end of the story.
      </p>
    </div>
  );
}
