import { Skeleton } from "@/components/ui/skeleton";

const JobCardSkeleton = () => (
  <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-3">
    <div className="flex items-start gap-3">
      <Skeleton className="h-11 w-11 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
    <Skeleton className="h-3 w-full" />
    <Skeleton className="h-3 w-2/3" />
    <div className="flex gap-2 pt-1">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  </div>
);

export default JobCardSkeleton;
