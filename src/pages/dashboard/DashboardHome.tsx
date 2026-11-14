import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useAccountSummary } from "@/hooks/useAccountSummary";
import { supabase } from "@/integrations/supabase/client";
import { totalOf, pendingOf, ACCOUNT_MODULES, type AccountModule } from "@/lib/account/summary";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Building2, Store, Newspaper, Film, Tv, Calendar, Briefcase, Tag,
  MessageSquare, Bookmark, Bell, ChevronRight, MapPin, RotateCw, Check, Circle, Inbox,
} from "lucide-react";

const QUICK_ACTIONS = [
  { label: "Add Business", href: "/directory/new", icon: Building2 },
  { label: "Post Marketplace", href: "/marketplace/new", icon: Store },
  { label: "Submit Event", href: "/events/submit", icon: Calendar },
  { label: "Upload Reel", href: "/dashboard/reels", icon: Film },
  { label: "Submit Video", href: "/videos/submit", icon: Tv },
  { label: "Post Job", href: "/jobs/post", icon: Briefcase },
  { label: "Create Deal", href: "/deals/submit", icon: Tag },
  { label: "Submit News Tip", href: "/news/submit", icon: Newspaper },
];

const TILES: { module: AccountModule; label: string; icon: typeof Building2; href: string }[] = [
  { module: "directory", label: "Businesses", icon: Building2, href: "/dashboard/businesses" },
  { module: "marketplace", label: "Marketplace", icon: Store, href: "/dashboard/marketplace" },
  { module: "news", label: "News articles", icon: Newspaper, href: "/dashboard/news" },
  { module: "news_submissions", label: "Story tips", icon: Inbox, href: "/dashboard/news" },
  { module: "reels", label: "Reels", icon: Film, href: "/dashboard/reels" },
  { module: "tv", label: "Videos", icon: Tv, href: "/dashboard/videos" },
  { module: "events", label: "Events", icon: Calendar, href: "/dashboard/events" },
  { module: "jobs", label: "Job posts", icon: Briefcase, href: "/dashboard/jobs" },
  { module: "deals", label: "Deals", icon: Tag, href: "/dashboard/deals" },
];

export default function DashboardHome() {
  const { user } = useAuth();
  const { location } = useUserLocation();
  const summary = useAccountSummary();
  const profile = useQuery({
    queryKey: ["account-profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error("Sign in to load your profile.");
      const { data, error } = await supabase.from("profiles").select("display_name, avatar_url").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const name = profile.data?.display_name || (user?.user_metadata?.display_name as string) || user?.email?.split("@")[0] || "there";
  const initials = name.split(/[\s.@]+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const checks = [
    { label: "Display name", done: !!profile.data?.display_name },
    { label: "Profile photo", done: !!profile.data?.avatar_url },
    { label: "Email confirmed", done: !!user?.email_confirmed_at },
  ];
  const done = checks.filter((c) => c.done).length;
  const allSuccessful = ACCOUNT_MODULES.every((m) => summary[m].isSuccess);
  const anyFailed = ACCOUNT_MODULES.some((m) => summary[m].isError);
  const pending = allSuccessful ? ACCOUNT_MODULES.reduce((a, m) => a + pendingOf(summary[m].data?.counts ?? {}), 0) : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4">
          <Avatar className="h-14 w-14">
            {profile.data?.avatar_url && <AvatarImage src={profile.data.avatar_url} alt="" />}
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials || "U"}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight">Welcome back, {name}</h1>
            {location.state !== "all" && (
              <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <MapPin className="h-3.5 w-3.5" /> Browsing: {location.label}
              </p>
            )}
            {profile.isLoading ? <Skeleton className="h-4 w-48 mt-3" /> : profile.isError ? (
              <p className="text-xs text-muted-foreground mt-3">Profile details couldn't load.</p>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium">{done} of {checks.length} profile steps done</span>
                {checks.map((c) => (
                  <span key={c.label} className="flex items-center gap-1 text-muted-foreground">
                    {c.done ? <Check className="h-3 w-3 text-primary" /> : <Circle className="h-3 w-3" />}{c.label}
                  </span>
                ))}
                {done < checks.length && <Link to="/dashboard/profile" className="underline-offset-2 hover:underline text-primary">Complete profile</Link>}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-2 px-1">Quick actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {QUICK_ACTIONS.map((a) => (
            <Button key={a.label} asChild variant="outline" className="h-auto py-3 justify-start gap-2">
              <Link to={a.href}><a.icon className="h-4 w-4 text-primary" /><span className="truncate text-sm">{a.label}</span></Link>
            </Button>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2 px-1">
          <h2 className="text-sm font-semibold text-muted-foreground">Your activity</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {TILES.map((t) => {
            const q = summary[t.module];
            const c = q.isSuccess ? q.data.counts : undefined;
            const p = c ? pendingOf(c) : null;
            return <Tile key={t.module} icon={t.icon} label={t.label} href={t.href} loading={q.isPending}
              error={q.isError} retry={() => q.refetch()} value={c ? totalOf(c) : null}
              note={p ? `${p} awaiting review` : ""} />;
          })}
          <Tile icon={MessageSquare} label="Unread inquiries" href="/dashboard/marketplace/inquiries" loading={summary.marketplace.isPending}
            error={summary.marketplace.isError} retry={() => summary.marketplace.refetch()}
            value={summary.marketplace.isSuccess ? summary.marketplace.data.capabilities.unreadInquiries ?? null : null} note="Marketplace" />
          <Tile icon={Briefcase} label="Job applications" href="/dashboard/jobs" loading={summary.jobs.isPending}
            error={summary.jobs.isError} retry={() => summary.jobs.refetch()}
            value={summary.jobs.isSuccess ? summary.jobs.data.capabilities.jobApplications ?? null : null} note="You applied" />
          <Tile icon={Bell} label="Needs action" href="/dashboard/my-posts" loading={!allSuccessful && !anyFailed}
            value={pending} note={anyFailed ? "Partial availability — view My Posts" : "Pending review"} unavailable={anyFailed} />
          <Tile icon={Bookmark} label="Saved items" href="/dashboard/saved" loading={false} value={null} note="View your saves" />
        </div>
      </section>
    </div>
  );
}

function Tile({ icon: Icon, label, href, value, note, loading, error = false, retry, unavailable = false }: {
  icon: typeof Building2; label: string; href: string; value: number | null; note: string; loading: boolean;
  error?: boolean; retry?: () => void; unavailable?: boolean;
}) {
  const content = (
    <Card className="h-full hover:shadow-sm transition-shadow group-hover:border-primary/40" aria-busy={loading}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <Icon className="h-4 w-4 text-primary" />
          {!error && <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100" />}
        </div>
        <div className="text-2xl font-bold mt-2 min-h-8">
          {loading ? <Skeleton className="h-7 w-10" /> : error || unavailable ? <span className="text-sm font-medium text-muted-foreground">Unavailable</span> : value === null ? <span className="text-sm font-medium text-muted-foreground">Open</span> : value}
        </div>
        <div className="text-xs font-medium">{label}</div>
        {note && <div className="text-[11px] text-muted-foreground mt-0.5">{note}</div>}
        {error && <Button size="sm" variant="outline" className="mt-2" onClick={retry}><RotateCw className="h-3.5 w-3.5 mr-1" />Retry</Button>}
      </CardContent>
    </Card>
  );
  return error || loading ? <div role={error ? "alert" : undefined}>{content}</div> : <Link to={href} className="group">{content}</Link>;
}
