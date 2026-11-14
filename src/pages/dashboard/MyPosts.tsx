import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RotateCw } from "lucide-react";
import { useAccountSummary, type AccountModuleQuery } from "@/hooks/useAccountSummary";
import { totalOf } from "@/lib/account/summary";
import { MY_POSTS_MODULES, type PostModuleRow } from "@/lib/account/postModules";

const pretty = (s: string) => s.replace(/_/g, " ");

export default function MyPosts() {
  const q = useAccountSummary();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Posts & Listings</h1>
        <p className="text-sm text-muted-foreground">Everything you've posted, grouped by section. Open a section to edit, preview or manage each item.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {MY_POSTS_MODULES.map((m) => <ModuleCard key={m.module} row={m} query={q[m.module]} />)}
      </div>
    </div>
  );
}

function ModuleCard({ row, query }: { row: PostModuleRow; query: AccountModuleQuery }) {
  const summary = query.isSuccess ? query.data : undefined;
  const counts = summary?.counts;
  const total = counts ? totalOf(counts) : null;
  const loading = query.isPending;
  const gate = summary && row.requires ? row.requires(summary) : null;
  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <row.icon className="h-4 w-4 text-primary" />
          <h2 className="font-semibold">{row.label}</h2>
          <span className="ml-auto text-sm text-muted-foreground">
            {loading ? <Skeleton className="h-4 w-8" /> : total === null ? "Unavailable" : `${total} total`}
          </span>
        </div>
        {!loading && counts && total !== null && total > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([s, n]) => (
              <span key={s} className="text-xs rounded border px-2 py-0.5 capitalize">{pretty(s)}: {n}</span>
            ))}
          </div>
        )}
        {!loading && total === 0 && <p className="text-xs text-muted-foreground">Nothing posted here yet.</p>}
        {query.isError && <div role="alert" className="text-sm text-muted-foreground">This section is unavailable. <Button size="sm" variant="outline" onClick={() => query.refetch()}><RotateCw className="h-3.5 w-3.5 mr-1" />Retry</Button></div>}
        {summary && <div className="flex flex-wrap gap-2">
          {gate && !gate.ok && total === 0 ? (
            <Button asChild size="sm"><Link to={gate.href}>{gate.label}</Link></Button>
          ) : (
            <Button asChild size="sm" variant={total !== null && total > 0 ? "default" : "outline"}><Link to={row.manage}>Manage</Link></Button>
          )}
          <Button asChild size="sm" variant="ghost"><Link to={row.create}>{row.createLabel}</Link></Button>
        </div>}
      </CardContent>
    </Card>
  );
}
