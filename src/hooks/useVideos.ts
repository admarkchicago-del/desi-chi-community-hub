import { useQuery } from "@tanstack/react-query";
import { videosApi, type PublicVideo, type WorkspaceVideo, type VideoStatus } from "@/lib/videos/api";

/**
 * DesiHeraldTV reads are database-only. There is no fixture fallback:
 * when nothing is published the hooks return an empty list and the UI
 * renders a truthful empty state.
 */
export const useVideos = () =>
  useQuery<PublicVideo[]>({
    queryKey: ["videos", "published"],
    queryFn: () => videosApi.published(),
    staleTime: 60_000,
  });

export const useVideo = (ref: string | undefined) =>
  useQuery<PublicVideo | null>({
    queryKey: ["videos", "detail", ref],
    enabled: !!ref,
    queryFn: () => videosApi.detail(ref as string),
  });

/**
 * Related videos are resolved server-side (shared category, then shared tags,
 * then recency) so unpublished records can never surface next to a story.
 */
export const useRelatedVideos = (videoId: string | undefined, limit = 6) =>
  useQuery<PublicVideo[]>({
    queryKey: ["videos", "related", videoId, limit],
    enabled: !!videoId,
    queryFn: () => videosApi.related(videoId as string, limit),
    staleTime: 60_000,
  });


export const useMyVideos = (enabled = true) =>
  useQuery<WorkspaceVideo[]>({
    queryKey: ["videos", "mine"],
    enabled,
    queryFn: () => videosApi.mine(),
  });

export const useVideoQueue = (status: VideoStatus | "all", enabled = true) =>
  useQuery<WorkspaceVideo[]>({
    queryKey: ["videos", "queue", status],
    enabled,
    queryFn: () => videosApi.queue(status),
  });
