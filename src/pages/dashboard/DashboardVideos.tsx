import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import EmptyState from "@/components/dashboard/EmptyState";
import { Tv, Upload, Clock, CheckCircle2, Bookmark, AlertCircle, ExternalLink } from "lucide-react";
import { useMyVideos } from "@/hooks/useVideos";
import { videoHref, type WorkspaceVideo } from "@/lib/videos/api";
import { formatDuration, labelForCategory, timeAgo } from "@/lib/videoCategories";

/**
 * Contributor video workspace.
 *
 * Everything here reflects canonical `public.videos` rows owned by the signed-in
 * user. DesiHeraldTV has no playback telemetry yet, so this surface reports
 * submission state — never views or watch time.
 */

/** Map lifecycle status onto the shared dashboard badge vocabulary. */
const badgeStatus = (s: WorkspaceVideo["status"]) =>
  s === "published" ? "live"
  : s === "pending" ? "pending"
  : s === "rejected" ? "rejected"
  : s === "archived" ? "expired"
  : "draft";

const statusHint = (v: WorkspaceVideo): string => {
  switch (v.status) {
    case "draft": return "Not submitted yet — finish it and send it to our editors.";
    case "pending": return "With the DesiHeraldTV editors for review.";
    case "published": return "Live on DesiHeraldTV.";
    case "rejected": return v.rejection_reason?.trim() || "Not accepted for publication.";
    case "archived": return "Removed from the public site by an editor.";
    default: return "";
  }
};

export default function DashboardVideos() {
  const { data: videos = [], isLoading, isError } = useMyVideos();

  const published = videos.filter((v) => v.status === "published").length;
  const inReview = videos.filter((v) => v.status === "pending").length;
  const drafts = videos.filter((v) => v.status === "draft").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Videos &amp; DesiHeraldTV</h1>
          <p className="text-sm text-muted-foreground">
            Your submissions to DesiHeraldTV and where each one stands.
          </p>
        </div>
        <Button asChild><Link to="/videos/submit"><Upload className="h-4 w-4 mr-1" /> Submit video</Link></Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Tv} label="My videos" value={videos.length} />
        <StatCard icon={CheckCircle2} label="Published" value={published} />
        <StatCard icon={Clock} label="In review" value={inReview} />
        <StatCard icon={Bookmark} label="Drafts" value={drafts} href="/dashboard/saved" />
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">My submissions</CardTitle></CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <ul className="divide-y" aria-busy="true">
              {Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="p-4 flex items-start gap-4">
                  <Skeleton className="w-32 h-20 rounded-md shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="p-6 flex items-center gap-2 text-sm text-muted-foreground" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              We couldn&rsquo;t load your videos right now. Please refresh in a moment.
            </div>
          ) : videos.length === 0 ? (
            <EmptyState
              icon={Tv}
              title="No videos yet"
              description="Submit long-form video for DesiHeraldTV. Our editors review every submission before it goes live."
              ctaLabel="Submit video"
              ctaHref="/videos/submit"
            />
          ) : (
            <ul className="divide-y">
              {videos.map((v) => {
                const duration = formatDuration(v.duration_seconds);
                return (
                  <li key={v.id} className="p-4 flex items-start gap-4">
                    <div className="w-32 h-20 rounded-md bg-muted shrink-0 overflow-hidden flex items-center justify-center text-xs text-muted-foreground">
                      {v.thumbnail
                        ? <img src={v.thumbnail} alt="" aria-hidden="true" className="w-full h-full object-cover" loading="lazy" />
                        : (duration || "No preview")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-medium truncate">{v.title}</div>
                        <StatusBadge status={badgeStatus(v.status)} />
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {labelForCategory(v.category)}
                        {duration ? ` • ${duration}` : ""}
                        {v.created_at ? ` • added ${timeAgo(v.created_at)}` : ""}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{statusHint(v)}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {v.status === "published" && (
                          <Button asChild size="sm" variant="outline">
                            <Link to={videoHref(v)}>
                              View on DesiHeraldTV <ExternalLink className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
                            </Link>
                          </Button>
                        )}
                        {(v.status === "draft" || v.status === "rejected") && (
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/videos/submit?id=${v.id}`}>
                              {v.status === "rejected" ? "Revise & resubmit" : "Continue draft"}
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Looking for videos you bookmarked? They live in{" "}
        <Link to="/dashboard/saved" className="underline hover:text-foreground">Saved items</Link>.
      </p>
    </div>
  );
}
