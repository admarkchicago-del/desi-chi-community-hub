import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useSavedPages, useSavedSummaries, useAccountSave } from "@/hooks/useAccountSaves";
import { MODULES } from "@/lib/discovery/types";
import type { HomeModule } from "@/lib/home/discovery";
import { newestSavedFirst, saveKey, type UnifiedSavedItem } from "@/lib/saves/service";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2, ExternalLink, Bookmark } from "lucide-react";
import { toast } from "sonner";
const SAVED_LABELS: Record<HomeModule, string> = {directory: "Directory", marketplace: "Marketplace", news: "News", reels: "Reels", tv: "TV", events: "Events", jobs: "Jobs", deals: "Deals"};
function SavedRow({item}: {item: UnifiedSavedItem}) {
  const save = useAccountSave(item);
  return <article className="border border-border rounded-lg bg-card p-4 min-w-0 space-y-2">
    <p className="text-xs text-primary">{SAVED_LABELS[item.module]}</p>
    <h2 className="font-semibold break-words">{item.title ?? (item.availability === "gated" ? "Saved Marketplace item" : "Unavailable saved item")}</h2>
    {item.summary && <p className="text-sm text-muted-foreground line-clamp-2">{item.summary}</p>}
    {item.unavailableReason && <p className="text-sm text-muted-foreground">{item.unavailableReason}</p>}
    {item.availability === "available" && <p className="text-xs text-muted-foreground">{item.scope === "national" ? "Across the community" : item.scope === "remote" ? "Online / remote" : [item.city, item.state].filter(Boolean).join(", ")}</p>}
    <p className="text-xs text-muted-foreground">Saved {new Date(item.savedAt).toLocaleDateString()}</p>
    <div className="flex flex-wrap gap-2">
      {item.href && item.availability === "available" && <Button asChild variant="outline" size="sm"><Link to={item.href}><ExternalLink className="h-4 w-4 mr-2"/>Open</Link></Button>}
      <Button variant="ghost" size="sm" disabled={save.pending} aria-label={`Remove ${item.title ?? "saved item"}`} onClick={() => {void save.set(false, true).then(truth => {if (truth === false) toast.success("Bookmark removed.");}).catch(() => toast.error("Couldn’t remove your bookmark. Try again."));}}><Trash2 className="h-4 w-4 mr-2"/>{save.pending ? "Removing…" : "Remove"}</Button>
    </div>
    {save.error && <p role="alert" className="text-sm text-destructive">{save.error}</p>}
  </article>;
}
function ModuleCollection({module}: {module: HomeModule}) {
  const query = useSavedPages(module); const pages = query.data?.pages ?? []; const first = pages[0];
  const items = pages.flatMap(page => page.items).sort(newestSavedFirst);
  return <section className="py-5 border-b border-border" aria-label={`Saved ${SAVED_LABELS[module]}`}>
    <h2 className="text-lg font-semibold mb-3">{SAVED_LABELS[module]}{first ? ` (${first.total})` : ""}</h2>
    {query.isPending && <p role="status">Loading saved {SAVED_LABELS[module]}…</p>}
    {query.isError && <div role="alert"><p>Couldn’t load saved {SAVED_LABELS[module]}. Other bookmarks remain available.</p><Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry {SAVED_LABELS[module]}</Button></div>}
    {first?.gated && <p role="status" className="text-sm text-muted-foreground mb-3">Marketplace is opening soon. Saved listing details are not available.</p>}
    {first && first.total === 0 && <p role="status" className="text-sm text-muted-foreground">No saved {SAVED_LABELS[module]} items.</p>}
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{items.map(item => <SavedRow key={saveKey(item)} item={item}/>)}</div>
    {query.hasNextPage && <Button className="mt-3" variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Load more {SAVED_LABELS[module]}</Button>}
  </section>;
}
export default function SavedCollection({onlyModule}: {onlyModule?: HomeModule}) {
  const {user, loading} = useAuth(); const [tab, setTab] = useState<HomeModule | "all">("all");
  const summaries = useSavedSummaries();
  if (loading) return <p role="status">Loading your account…</p>;
  if (!user) return <div className="py-8"><Bookmark className="h-6 w-6 mb-3"/><p>Sign in to view your private saved items.</p><Button asChild className="mt-3"><Link to="/auth?redirect=%2Fdashboard%2Fsaved">Sign in</Link></Button></div>;
  const complete = summaries.every(s => s.query.isSuccess), failures = summaries.filter(s => s.query.isError);
  const total = summaries.reduce((sum, s) => sum + (s.query.data?.total ?? 0), 0);
  const items = summaries.flatMap(s => s.query.data?.items ?? []).sort(newestSavedFirst);
  return <div className="min-w-0">
    {!onlyModule && <><p role="status" aria-live="polite" className="text-sm text-muted-foreground mb-3">{failures.length === 8 ? "Your saved items couldn’t be loaded." : failures.length ? "Some bookmarks couldn’t be loaded. Retry those sections below." : complete ? `${total} private bookmarks` : "Loading your bookmarks…"}</p>
    <Tabs value={tab} onValueChange={value => setTab(value as HomeModule | "all")}><TabsList className="flex flex-wrap h-auto justify-start"><TabsTrigger value="all">All{complete ? ` (${total})` : ""}</TabsTrigger>{MODULES.map(module => <TabsTrigger key={module} value={module}>{SAVED_LABELS[module]}{summaries.find(s => s.module === module)?.query.data ? ` (${summaries.find(s => s.module === module)?.query.data?.total})` : ""}</TabsTrigger>)}</TabsList></Tabs></>}
    {!onlyModule && tab === "all" ? <>
      {summaries.map(({module, query}) => query.isError ? <div key={module} className="py-3" role="alert"><p>Couldn’t load {SAVED_LABELS[module]} bookmarks.</p><Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry {SAVED_LABELS[module]}</Button></div> : query.data?.gated ? <p key={module} role="status" className="my-3 text-sm text-muted-foreground">Marketplace is opening soon. Saved listing details are not available.</p> : null)}
      {complete && !total && <div className="py-8"><p>No saved items yet.</p><Button asChild variant="outline" className="mt-3"><Link to="/">Browse DesiHerald</Link></Button></div>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">{items.map(item => <SavedRow key={saveKey(item)} item={item}/>)}</div>
      {summaries.some(s => s.query.data?.hasMore) && <p className="mt-4 text-sm text-muted-foreground">Showing the newest bookmarks from each section. Select a section to load more.</p>}
    </> : <ModuleCollection module={onlyModule ?? (tab === "all" ? "directory" : tab)}/>}
  </div>;
}
