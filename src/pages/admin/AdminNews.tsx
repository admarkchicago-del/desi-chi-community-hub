import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Plus, ExternalLink, Search, MoreHorizontal, Loader2, Check, AlertTriangle, Inbox, ImageIcon,
} from "lucide-react";
import {
  newsLifecycle, newsSlugify, newsErrorMessage, stripProtectedFields,
  NEWS_STATE_LABELS, type NewsEditorialState, type NewsContentClass,
} from "@/lib/news/lifecycle";
import { newsWorkspace, relativeTime } from "@/lib/news/workspace";
import { newsPublic, type NewsCategoryDef, type NewsTopicDef, newsDiscovery } from "@/lib/news/public";
import {
  loadNewsCaps, roleLabel, rowActions, newsTaxonomy, EMPTY_TAXONOMY, consoleErrorMessage,
  copyToClipboard, newsPublicUrl, newsPublicPath, blockingIssues,
  type NewsCaps, type ArticleTaxonomy, NO_CAPS,
} from "@/lib/news/console";
import EditorialNotes from "@/components/news/EditorialNotes";
import ActivityTimeline from "@/components/news/ActivityTimeline";
import RevisionHistory from "@/components/news/RevisionHistory";
import EditorialContext from "@/components/news/EditorialContext";
import PlacementPanel from "@/components/news/PlacementPanel";


import WorkflowPanel from "@/components/news/WorkflowPanel";
import PublishingReadiness from "@/components/news/PublishingReadiness";
import DistributionPanel from "@/components/news/DistributionPanel";
import PostPublishDialog from "@/components/news/PostPublishDialog";
import MediaPicker, { loadMediaByUrl, type PickedMedia } from "@/components/news/MediaPicker";
import ArticleBodyEditor from "@/components/news/ArticleBodyEditor";

type EditorialState = NewsEditorialState;

type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  subheadline: string | null;
  cover_image: string | null;
  author: string | null;
  author_id: string | null;
  tags: string[];
  category: string | null;
  subcategory: string | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  source: string | null;
  source_url: string | null;
  wordpress_imported: boolean;
  is_sponsored: boolean;
  is_featured: boolean;
  is_breaking: boolean;
  content_class: NewsContentClass;
  correction_note: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  business_id: string | null;
  related_event_id: string | null;
  related_deal_id: string | null;
  editorial_state: EditorialState;
  assigned_editor_id: string | null;
  assigned_at: string | null;
  created_by: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

const STATE_FLOW: EditorialState[] = ["draft", "in_review", "approved", "scheduled", "published", "rejected", "archived"];

const STATE_COLORS: Record<EditorialState, string> = {
  draft: "bg-muted text-muted-foreground",
  in_review: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  approved: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  scheduled: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
  published: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-destructive/15 text-destructive",
  archived: "bg-muted text-muted-foreground",
};

const EMPTY_COPY: Record<EditorialState | "all", string> = {
  all: "No articles yet. Use New Article to start a staff draft.",
  draft: "No drafts in progress.",
  in_review: "No stories are currently awaiting review.",
  approved: "No approved stories are waiting for publication.",
  scheduled: "No stories are scheduled.",
  published: "Nothing published yet.",
  rejected: "No rejected stories.",
  archived: "Nothing has been archived.",
};

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const emptyDraft = (): Partial<Article> => ({
  title: "", slug: "", excerpt: "", body: "", subheadline: "", cover_image: "", author: "",
  tags: [], category: "", subcategory: "", seo_title: "", seo_description: "",
  canonical_url: "", source: "", source_url: "",
  wordpress_imported: false, is_sponsored: false, is_featured: false, is_breaking: false,
  scheduled_at: null, business_id: null, related_event_id: null, related_deal_id: null,
  content_class: "editorial", editorial_state: "draft",
});

/** Tiny markdown renderer used for the in-editor formatting preview. */
function renderMarkdown(md: string) {
  let html = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  html = html
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h2>$1</h2>")
    .replace(/^---$/gm, "<hr/>")
    .replace(/^&gt; (.*)$/gm, "<blockquote>$1</blockquote>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2" class="rounded my-2 max-w-full" />')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="underline">$1</a>')
    .replace(/^- (.*)$/gm, "<li>$1</li>")
    .replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>")
    .replace(/\n{2,}/g, "</p><p>")
    .replace(/\n/g, "<br/>");
  return `<p>${html}</p>`;
}

export default function AdminNews() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<EditorialState | "all">("all");
  const [assignedFilter, setAssignedFilter] = useState<"all" | "me" | "unassigned">("all");
  const [caps, setCaps] = useState<NewsCaps>(NO_CAPS);
  const [editors, setEditors] = useState<{ user_id: string; full_name: string }[]>([]);
  const [categories, setCategories] = useState<NewsCategoryDef[]>([]);
  const [topics, setTopics] = useState<NewsTopicDef[]>([]);

  // editor sheet
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Article> | null>(null);
  const [baseline, setBaseline] = useState<string>("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [busy, setBusy] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [taxonomy, setTaxonomy] = useState<ArticleTaxonomy>(EMPTY_TAXONOMY);
  const [coverMeta, setCoverMeta] = useState<PickedMedia | null>(null);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [postPublish, setPostPublish] = useState<Article | null>(null);
  const [editorTab, setEditorTab] = useState("content");

  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<{ id: string; name: string; state: string }[]>([]);
  const loadedAtRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("news_articles")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (error) toast.error(newsErrorMessage(error));
    setRows((data as Article[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    loadNewsCaps().then(setCaps).catch(() => setCaps(NO_CAPS));
    newsWorkspace.editors().then(setEditors).catch(() => setEditors([]));
    newsPublic.categories().then(setCategories).catch(() => setCategories([]));
    newsDiscovery.topics().then(setTopics).catch(() => setTopics([]));
  }, []);

  const assign = async (articleId: string, editorId: string | null) => {
    try {
      await newsWorkspace.assignEditor(articleId, editorId);
      toast.success(editorId ? "Editor assigned" : "Assignment cleared");
      load();
    } catch (e) {
      toast.error(consoleErrorMessage(e));
    }
  };

  const filtered = useMemo(() => rows.filter((r) => {
    if (stateFilter !== "all" && r.editorial_state !== stateFilter) return false;
    if (assignedFilter === "me" && r.assigned_editor_id !== caps.userId) return false;
    if (assignedFilter === "unassigned" && r.assigned_editor_id) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        (r.author || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  }), [rows, search, stateFilter, assignedFilter, caps.userId]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    STATE_FLOW.forEach((s) => { c[s] = rows.filter((r) => r.editorial_state === s).length; });
    return c;
  }, [rows]);

  /* ---------------- editor sheet ---------------- */

  const snapshot = (a: Partial<Article> | null) => JSON.stringify(a ? stripProtectedFields(a as never) : {});

  const openEditor = async (r: Partial<Article> | null) => {
    const next = r ? { ...r } : emptyDraft();
    setEditing(next);
    setBaseline(snapshot(next));
    setSaveState("idle");
    setTaxonomy(EMPTY_TAXONOMY);
    setCoverMeta(null);
    loadedAtRef.current = (r?.updated_at as string) || null;
    setOpen(true);
    if (r?.id) {
      newsTaxonomy.load(r.id).then(setTaxonomy).catch(() => setTaxonomy(EMPTY_TAXONOMY));
      loadMediaByUrl(r.cover_image).then(setCoverMeta).catch(() => setCoverMeta(null));
    }
  };

  const dirty = editing ? snapshot(editing) !== baseline : false;
  useEffect(() => {
    if (saveState === "saved" && dirty) setSaveState("dirty");
    if (saveState === "idle" && dirty) setSaveState("dirty");
  }, [dirty, saveState]);

  // Browser-level guard for reloads/tab closes with unsaved copy.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const updateField = (k: keyof Article, v: unknown) =>
    setEditing((prev) => (prev ? { ...prev, [k]: v } as Partial<Article> : prev));

  const requestClose = () => {
    if (dirty) { setConfirmClose(true); return; }
    setOpen(false);
    setEditing(null);
  };

  const save = async (): Promise<Article | null> => {
    if (!editing) return null;
    if (!editing.title || editing.title.trim().length < 5) {
      toast.error("A headline of at least 5 characters is required.");
      return null;
    }
    const content = stripProtectedFields(editing as never) as Record<string, unknown>;
    if (!content.slug) content.slug = newsSlugify(editing.title);
    ["business_id", "related_event_id", "related_deal_id"].forEach((k) => { if (!content[k]) content[k] = null; });

    setSaveState("saving");
    setBusy(true);
    try {
      let id = editing.id;
      if (!id) {
        const { data, error } = await supabase.from("news_articles").insert(content as never).select("*").single();
        if (error) throw new Error(newsErrorMessage(error));
        id = (data as Article).id;
        await newsLifecycle.recordContentSave(id, "Article created");
      } else {
        // Concurrency: refuse to overwrite a newer copy silently.
        const { data: current } = await supabase.from("news_articles").select("updated_at").eq("id", id).single();
        if (current && loadedAtRef.current && new Date(current.updated_at as string) > new Date(loadedAtRef.current)) {
          setSaveState("error");
          setBusy(false);
          toast.error("The article changed while you were editing it. Reload it before saving.");
          return null;
        }
        const { error } = await supabase.from("news_articles").update(content as never).eq("id", id);
        if (error) throw new Error(newsErrorMessage(error));
        if (editing.editorial_state === "published") await newsLifecycle.updatePublished(id);
        else await newsLifecycle.recordContentSave(id, "Content saved");
      }

      // Server-owned metadata that lives outside the content columns.
      if (editing.content_class) {
        await newsLifecycle.setClassification(id, editing.content_class).catch(() => undefined);
      }

      const { data: fresh } = await supabase.from("news_articles").select("*").eq("id", id).single();
      const article = fresh as Article;
      loadedAtRef.current = article?.updated_at ?? null;
      setEditing(article);
      setBaseline(snapshot(article));
      setSaveState("saved");
      toast.success("Saved");
      load();
      return article;
    } catch (e) {
      setSaveState("error");
      toast.error(consoleErrorMessage(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const refreshEditing = async () => {
    if (!editing?.id) { load(); return; }
    const { data } = await supabase.from("news_articles").select("*").eq("id", editing.id).single();
    if (data) {
      setEditing(data as Article);
      setBaseline(snapshot(data as Article));
      loadedAtRef.current = (data as Article).updated_at;
    }
    newsTaxonomy.load(editing.id).then(setTaxonomy).catch(() => undefined);
    load();
  };

  const searchCities = async (q: string) => {
    setCityQuery(q);
    if (q.trim().length < 2) { setCityResults([]); return; }
    const { data } = await supabase.from("cities").select("id,name,state").ilike("name", `${q.trim()}%`).limit(8);
    setCityResults((data as { id: string; name: string; state: string }[]) || []);
  };

  /* ---------------- row actions ---------------- */

  const runRowAction = async (r: Article, key: string) => {
    switch (key) {
      case "preview": navigate(`/dashboard/news/${r.id}/preview`); return;
      case "view_live": { const p = newsPublicPath(r); if (p) window.open(p, "_blank", "noopener"); return; }
      case "copy_url": {
        const u = newsPublicUrl(r);
        if (u) copyToClipboard(u).then((ok) => ok ? toast.success("Public URL copied") : toast.error("Could not copy"));
        return;
      }
      case "performance": navigate(`/admin/news-analytics?article=${r.id}`); return;
      case "newsletter": navigate(`/admin/news-audience?article=${r.id}`); return;
      case "assign": openEditor(r); return;
      default: {
        // Everything else needs the dialogs in the editor (feedback, schedule…).
        openEditor(r);
        if (key === "submit" || key === "approve" || key === "publish") {
          const issues = blockingIssues(r);
          if (issues.length) toast.error(`Missing: ${issues.map((i) => i.label).join(", ")}`);
        }
      }
    }
  };

  const needsReview = counts.in_review || 0;

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="News publishing console"
        description="Create, review, approve, schedule and publish DesiHerald stories. Every state change is recorded server-side."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="outline">{roleLabel(caps)}</Badge>
            <Button variant="outline" onClick={() => navigate("/admin/news-operations")}>
              <Inbox className="w-4 h-4 mr-1" aria-hidden /> Contributor submissions
            </Button>
            <Button onClick={() => openEditor(null)}>
              <Plus className="w-4 h-4 mr-1" aria-hidden /> New article
            </Button>
          </div>
        }
      />

      {needsReview > 0 && (
        <button
          type="button"
          onClick={() => setStateFilter("in_review")}
          className="w-full text-left border rounded-lg px-3 py-2 bg-amber-500/10 text-sm flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden />
          <span><strong>{needsReview}</strong> {needsReview === 1 ? "story is" : "stories are"} waiting for editor review.</span>
          <span className="ml-auto underline text-xs">Show review queue</span>
        </button>
      )}

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden />
          <Input
            className="pl-8"
            aria-label="Search articles"
            placeholder="Search headline, byline, category or tag…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={assignedFilter} onValueChange={(v) => setAssignedFilter(v as typeof assignedFilter)}>
          <SelectTrigger className="w-full lg:w-48" aria-label="Filter by assignment"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All assignments</SelectItem>
            <SelectItem value="me">Assigned to me</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs value={stateFilter} onValueChange={(v) => setStateFilter(v as EditorialState | "all")}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">All ({counts.all || 0})</TabsTrigger>
          {STATE_FLOW.map((s) => (
            <TabsTrigger key={s} value={s}>{NEWS_STATE_LABELS[s]} ({counts[s] || 0})</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="border rounded-lg overflow-x-auto bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">DesiHerald News articles and their editorial state</caption>
          <thead className="bg-muted/50 text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Story</th>
              <th scope="col" className="px-3 py-2 font-medium">Byline</th>
              <th scope="col" className="px-3 py-2 font-medium">Category</th>
              <th scope="col" className="px-3 py-2 font-medium">State</th>
              <th scope="col" className="px-3 py-2 font-medium">Assigned editor</th>
              <th scope="col" className="px-3 py-2 font-medium">Flags</th>
              <th scope="col" className="px-3 py-2 font-medium">Date</th>
              <th scope="col" className="px-3 py-2 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">Loading stories…</td></tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center">
                  <p className="text-sm text-muted-foreground">{EMPTY_COPY[stateFilter]}</p>
                  {stateFilter === "all" && (
                    <Button className="mt-3" size="sm" onClick={() => openEditor(null)}>
                      <Plus className="w-4 h-4 mr-1" aria-hidden /> New article
                    </Button>
                  )}
                </td>
              </tr>
            ) : filtered.map((r) => {
              const { primary, menu } = rowActions(r.editorial_state, caps);
              const dateLabel =
                r.editorial_state === "published" && r.published_at ? `Published ${new Date(r.published_at).toLocaleDateString()}`
                : r.editorial_state === "scheduled" && r.scheduled_at ? `Scheduled ${new Date(r.scheduled_at).toLocaleString()}`
                : `Updated ${relativeTime(r.updated_at)}`;
              return (
                <tr key={r.id} className="border-t hover:bg-muted/30 align-top">
                  <td className="px-3 py-2">
                    <button type="button" className="font-medium text-left hover:underline line-clamp-1" onClick={() => openEditor(r)}>
                      {r.title}
                    </button>
                    <div className="text-xs text-muted-foreground line-clamp-1">/{r.slug}</div>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.author || <span className="text-amber-600">No byline</span>}</td>
                  <td className="px-3 py-2 text-muted-foreground">{r.category || <span className="text-amber-600">None</span>}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs ${STATE_COLORS[r.editorial_state]}`}>
                      {NEWS_STATE_LABELS[r.editorial_state]}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {caps.isEditor ? (
                      <Select
                        value={r.assigned_editor_id ?? "unassigned"}
                        onValueChange={(v) => assign(r.id, v === "unassigned" ? null : v)}
                      >
                        <SelectTrigger className="h-8 w-40 text-xs" aria-label={`Assigned editor for ${r.title}`}>
                          <SelectValue placeholder="Unassigned" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Unassigned</SelectItem>
                          {editors.map((e) => <SelectItem key={e.user_id} value={e.user_id}>{e.full_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {editors.find((e) => e.user_id === r.assigned_editor_id)?.full_name || "Unassigned"}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {r.is_breaking && <Badge variant="destructive" className="text-[10px]">Breaking</Badge>}
                      {r.is_featured && <Badge className="text-[10px]">Featured</Badge>}
                      {r.content_class === "sponsored" && <Badge variant="secondary" className="text-[10px]">Sponsored</Badge>}
                      {r.content_class === "press_release" && <Badge variant="secondary" className="text-[10px]">Press release</Badge>}
                      {!r.is_breaking && !r.is_featured && r.content_class === "editorial" && (
                        <span className="text-xs text-muted-foreground">Editorial</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">{dateLabel}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      {primary ? (
                        <Button size="sm" variant="outline" onClick={() => runRowAction(r, primary.key)}>{primary.label}</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => openEditor(r)}>Open</Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost" aria-label={`More actions for ${r.title}`}>
                            <MoreHorizontal className="w-4 h-4" aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditor(r)}>Edit article</DropdownMenuItem>
                          {menu.map((a) => (
                            <DropdownMenuItem key={a.key} onClick={() => runRowAction(r, a.key)}>{a.label}</DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ------------------------------- Editor ------------------------------- */}
      <Sheet open={open} onOpenChange={(v) => { if (!v) requestClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-4xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editing?.id ? "Edit article" : "New article"}</SheetTitle>
            <SheetDescription>
              {editing?.id
                ? `${NEWS_STATE_LABELS[(editing.editorial_state as EditorialState) || "draft"]} · saved changes are versioned in the article history.`
                : "Creates a staff draft. Workflow actions appear after the first save."}
            </SheetDescription>
          </SheetHeader>

          {editing && (
            <div className="mt-4 space-y-5">
              {/* progress strip */}
              <div className="flex items-center gap-1 flex-wrap">
                {(["draft", "in_review", "approved", "scheduled", "published"] as EditorialState[]).map((s, i, arr) => (
                  <div key={s} className="flex items-center gap-1">
                    <span className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      editing.editorial_state === s ? `${STATE_COLORS[s]} border-transparent` : "text-muted-foreground"
                    }`}>{NEWS_STATE_LABELS[s]}</span>
                    {i < arr.length - 1 && <span className="text-muted-foreground" aria-hidden>→</span>}
                  </div>
                ))}
                {(editing.editorial_state === "rejected" || editing.editorial_state === "archived") && (
                  <span className={`px-2.5 py-1 rounded text-xs font-medium ${STATE_COLORS[editing.editorial_state]}`}>
                    {NEWS_STATE_LABELS[editing.editorial_state]}
                  </span>
                )}
              </div>

              {editing.id ? (
                <WorkflowPanel
                  article={editing as Article}
                  caps={caps}
                  onChanged={refreshEditing}
                  onPublished={async () => {
                    const { data } = await supabase.from("news_articles").select("*").eq("id", editing.id!).single();
                    if (data) setPostPublish(data as Article);
                  }}
                  onAssign={() => document.getElementById("assigned-editor-field")?.scrollIntoView({ behavior: "smooth" })}
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Save the draft to unlock Submit for review, scheduling and publishing.
                </p>
              )}

              <PublishingReadiness article={editing} taxonomy={taxonomy} coverAlt={coverMeta?.alt} />

              <PlacementPanel
                article={editing}
                taxonomy={taxonomy}
                categoryLabel={categories.find((c) => c.slug === editing.category)?.label ?? null}
              />


              {editing.id && (
                <EditorialContext
                  key={`${editing.id}:${editing.editorial_state}`}
                  articleId={editing.id}
                  onOpenNotes={() => setEditorTab("notes")}
                  onOpenHistory={() => setEditorTab("history")}
                />
              )}

              <Tabs value={editorTab} onValueChange={setEditorTab}>

                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="content">Content</TabsTrigger>
                  <TabsTrigger value="meta">Metadata</TabsTrigger>
                  <TabsTrigger value="seo">SEO</TabsTrigger>
                  <TabsTrigger value="related">Related</TabsTrigger>
                  {editing.id && <TabsTrigger value="distribution">Distribution</TabsTrigger>}
                  {editing.id && <TabsTrigger value="notes">Notes</TabsTrigger>}
                  {editing.id && <TabsTrigger value="history">History</TabsTrigger>}
                </TabsList>

                {/* -------- Content -------- */}
                <TabsContent value="content" className="space-y-4 pt-3">
                  <div>
                    <Label htmlFor="article-title">Headline</Label>
                    <Input
                      id="article-title"
                      value={editing.title || ""}
                      onChange={(e) => {
                        updateField("title", e.target.value);
                        if (!editing.id && (!editing.slug || editing.slug === newsSlugify(editing.title || ""))) {
                          updateField("slug", newsSlugify(e.target.value));
                        }
                      }}
                      placeholder="The story headline (this is the page H1)"
                    />
                  </div>
                  <div>
                    <Label htmlFor="article-slug">URL slug</Label>
                    <Input id="article-slug" value={editing.slug || ""} onChange={(e) => updateField("slug", e.target.value)} />
                  </div>

                  <div className="space-y-2">
                    <Label>Cover image</Label>
                    {editing.cover_image ? (
                      <div className="flex gap-3">
                        <img src={editing.cover_image} alt={coverMeta?.alt || ""} className="rounded border h-28 w-44 object-cover" />
                        <div className="text-xs space-y-1">
                          <p><span className="text-muted-foreground">Alt text: </span>{coverMeta?.alt || <span className="text-amber-600">not set</span>}</p>
                          <p><span className="text-muted-foreground">Caption: </span>{coverMeta?.caption || "—"}</p>
                          <p><span className="text-muted-foreground">Credit: </span>{coverMeta?.credit || "—"}</p>
                          <div className="flex gap-2 pt-1">
                            <Button size="sm" variant="outline" onClick={() => setCoverPickerOpen(true)}>Change</Button>
                            <Button size="sm" variant="ghost" onClick={() => { updateField("cover_image", ""); setCoverMeta(null); }}>Remove</Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <Button variant="outline" onClick={() => setCoverPickerOpen(true)}>
                        <ImageIcon className="w-4 h-4 mr-1" aria-hidden /> Choose cover image
                      </Button>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="article-excerpt">Excerpt</Label>
                    <Textarea
                      id="article-excerpt"
                      rows={2}
                      value={editing.excerpt || ""}
                      onChange={(e) => updateField("excerpt", e.target.value)}
                      placeholder="One- or two-sentence summary shown on cards and in search."
                    />
                  </div>

                  <ArticleBodyEditor value={editing.body || ""} onChange={(v) => updateField("body", v)} renderPreview={renderMarkdown} />
                </TabsContent>

                {/* -------- Metadata -------- */}
                <TabsContent value="meta" className="space-y-4 pt-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="article-author">Author / public byline</Label>
                      <Input
                        id="article-author"
                        value={editing.author || ""}
                        onChange={(e) => updateField("author", e.target.value)}
                        placeholder="Name printed on the story"
                      />
                      <p className="text-xs text-muted-foreground mt-1">This is the public byline — it is not the assigned editor.</p>
                    </div>
                    <div id="assigned-editor-field">
                      <Label>Assigned editor</Label>
                      <Select
                        value={editing.assigned_editor_id ?? "unassigned"}
                        disabled={!editing.id || !caps.isEditor}
                        onValueChange={async (v) => {
                          await assign(editing.id!, v === "unassigned" ? null : v);
                          updateField("assigned_editor_id", v === "unassigned" ? null : v);
                        }}
                      >
                        <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Unassigned</SelectItem>
                          {editors.map((e) => <SelectItem key={e.user_id} value={e.user_id}>{e.full_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {editing.assigned_at && (
                        <p className="text-xs text-muted-foreground mt-1">Assigned {relativeTime(editing.assigned_at)}. Responsible for review, not the byline.</p>
                      )}
                    </div>

                    <div>
                      <Label>News section / category</Label>
                      <Select value={editing.category || ""} onValueChange={(v) => updateField("category", v)}>
                        <SelectTrigger><SelectValue placeholder="Select a News section" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label || c.slug}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Determines the primary section where this story is organised in the News portal, and the
                        canonical URL. DesiHerald has one canonical grouping — section and category are the same
                        record in the News taxonomy, so there is nothing else to pick.
                      </p>
                      {editing.category && editing.editorial_state === "published" && (
                        <a
                          href={`/news/${editing.category}`}
                          target="_blank"
                          rel="noopener"
                          className="text-xs underline underline-offset-2 mt-1 inline-block"
                        >
                          View section page
                        </a>
                      )}
                    </div>


                    <div>
                      <Label>Content classification</Label>
                      <Select
                        value={editing.content_class || "editorial"}
                        disabled={!caps.isEditor}
                        onValueChange={(v) => updateField("content_class", v as NewsContentClass)}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="editorial">Editorial</SelectItem>
                          <SelectItem value="sponsored">Sponsored</SelectItem>
                          <SelectItem value="press_release">Press release</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Trust-critical. Commercial classifications are editor-controlled and shown to readers.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Topics */}
                  <div>
                    <Label>Topics</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {topics.map((t) => {
                        const on = (taxonomy.topic_slugs || []).includes(t.slug);
                        return (
                          <Button
                            key={t.slug}
                            type="button"
                            size="sm"
                            variant={on ? "default" : "outline"}
                            disabled={!editing.id}
                            aria-pressed={on}
                            onClick={async () => {
                              const next = on
                                ? taxonomy.topic_slugs.filter((s) => s !== t.slug)
                                : [...taxonomy.topic_slugs, t.slug];
                              try {
                                await newsTaxonomy.setTopics(editing.id!, next);
                                setTaxonomy({ ...taxonomy, topic_slugs: next });
                              } catch (e) { toast.error(consoleErrorMessage(e)); }
                            }}
                          >
                            {t.name}
                          </Button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Canonical topics only. New topics are created in News taxonomy management, not here.
                    </p>
                  </div>

                  {/* Geography */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <Label>Geographic scope</Label>
                      <Select
                        value={taxonomy.geo_scope || "local"}
                        disabled={!editing.id}
                        onValueChange={async (v) => {
                          try {
                            await newsTaxonomy.setGeography(editing.id!, {
                              scope: v, cityId: taxonomy.primary_city_id, stateCode: taxonomy.primary_state_code,
                            });
                            setTaxonomy(await newsTaxonomy.load(editing.id!));
                          } catch (e) { toast.error(consoleErrorMessage(e)); }
                        }}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["local", "state", "regional", "national", "international"].map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-2">
                      <Label htmlFor="city-search">Primary place</Label>
                      <Input
                        id="city-search"
                        value={cityQuery}
                        disabled={!editing.id}
                        onChange={(e) => searchCities(e.target.value)}
                        placeholder={taxonomy.primary_city_name || "Search a city (optional for national stories)"}
                      />
                      {cityResults.length > 0 && (
                        <div className="border rounded mt-1 divide-y">
                          {cityResults.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              className="block w-full text-left px-2 py-1 text-sm hover:bg-muted"
                              onClick={async () => {
                                try {
                                  await newsTaxonomy.setGeography(editing.id!, {
                                    scope: taxonomy.geo_scope || "local", cityId: c.id, stateCode: c.state,
                                  });
                                  setTaxonomy(await newsTaxonomy.load(editing.id!));
                                  setCityQuery(""); setCityResults([]);
                                } catch (e) { toast.error(consoleErrorMessage(e)); }
                              }}
                            >
                              {c.name}, {c.state}
                            </button>
                          ))}
                        </div>
                      )}
                      {taxonomy.primary_city_name && (
                        <p className="text-xs text-muted-foreground mt-1">Current: {taxonomy.primary_city_name}</p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <Label htmlFor="tag-input">Tags</Label>
                    <div className="flex gap-2">
                      <Input
                        id="tag-input"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const t = tagInput.trim();
                            if (t && !(editing.tags || []).includes(t)) updateField("tags", [...(editing.tags || []), t]);
                            setTagInput("");
                          }
                        }}
                        placeholder="Add a tag and press Enter"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {(editing.tags || []).map((t) => (
                        <Badge key={t} variant="secondary" className="cursor-pointer"
                          onClick={() => updateField("tags", (editing.tags || []).filter((x) => x !== t))}>
                          {t} ×
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <Label>Portal promotion</Label>
                      <p className="text-xs text-muted-foreground">
                        Publishing and promotion are separate. Publishing alone puts the story in the latest rails
                        (News hub, section page, homepage rail) — it never pins it. These two flags are the only
                        promotion controls DesiHerald has.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <ToggleRow
                        label="Featured"
                        description="Candidate for the News hub lead slot — the newest Featured published story wins it. It does not publish or pin to the homepage."
                        value={!!editing.is_featured}
                        disabled={!caps.isEditor}
                        onChange={(v) => updateField("is_featured", v)}
                      />
                      <ToggleRow
                        label="Breaking"
                        description="Marks urgency on News rails and cards. A breaking draft is still private."
                        value={!!editing.is_breaking}
                        disabled={!caps.isEditor}
                        onChange={(v) => updateField("is_breaking", v)}
                      />
                    </div>
                  </div>


                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="article-source">Source</Label>
                      <Input id="article-source" value={editing.source || ""} onChange={(e) => updateField("source", e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="article-source-url">Source URL</Label>
                      <Input id="article-source-url" value={editing.source_url || ""} onChange={(e) => updateField("source_url", e.target.value)} />
                    </div>
                  </div>
                </TabsContent>

                {/* -------- SEO -------- */}
                <TabsContent value="seo" className="space-y-4 pt-3">
                  <div className="text-xs rounded-md border p-2 bg-muted/30">
                    {editing.editorial_state === "published"
                      ? "Indexable — this story is emitted into the News sitemap under the shared N5 eligibility rules."
                      : "SEO eligible after publication. Unpublished stories are noindex and never enter the sitemap."}
                  </div>
                  <div>
                    <Label htmlFor="seo-title">SEO title</Label>
                    <Input id="seo-title" value={editing.seo_title || ""} maxLength={70}
                      onChange={(e) => updateField("seo_title", e.target.value)} placeholder={editing.title} />
                    <p className="text-xs text-muted-foreground mt-1">{(editing.seo_title || "").length}/60 recommended</p>
                  </div>
                  <div>
                    <Label htmlFor="seo-description">Meta description</Label>
                    <Textarea id="seo-description" rows={3} maxLength={200} value={editing.seo_description || ""}
                      onChange={(e) => updateField("seo_description", e.target.value)} placeholder={editing.excerpt || ""} />
                    <p className="text-xs text-muted-foreground mt-1">{(editing.seo_description || "").length}/160 recommended</p>
                  </div>
                  <div>
                    <Label>Canonical preview</Label>
                    <p className="font-mono text-xs break-all border rounded p-2">
                      {newsPublicUrl(editing) || "A slug and category are needed to build the public URL."}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="canonical-url">External canonical (syndicated content only)</Label>
                    <Input id="canonical-url" value={editing.canonical_url || ""}
                      onChange={(e) => updateField("canonical_url", e.target.value)} placeholder="https://original-publisher.com/story" />
                  </div>
                </TabsContent>

                {/* -------- Related -------- */}
                <TabsContent value="related" className="space-y-4 pt-3">
                  <p className="text-xs text-muted-foreground">
                    Optional cross-module links. They add context modules to the public article and are never required to publish.
                  </p>
                  <div>
                    <Label htmlFor="rel-business">Related directory business (ID)</Label>
                    <Input id="rel-business" value={editing.business_id || ""} onChange={(e) => updateField("business_id", e.target.value || null)} />
                  </div>
                  <div>
                    <Label htmlFor="rel-event">Related event (ID)</Label>
                    <Input id="rel-event" value={editing.related_event_id || ""} onChange={(e) => updateField("related_event_id", e.target.value || null)} />
                  </div>
                  <div>
                    <Label htmlFor="rel-deal">Related deal (ID)</Label>
                    <Input id="rel-deal" value={editing.related_deal_id || ""} onChange={(e) => updateField("related_deal_id", e.target.value || null)} />
                  </div>
                </TabsContent>

                {editing.id && (
                  <TabsContent value="distribution" className="pt-3">
                    <DistributionPanel article={editing} taxonomy={taxonomy} />
                  </TabsContent>
                )}

                {editing.id && (
                  <TabsContent value="notes" className="pt-3">
                    <EditorialNotes articleId={editing.id} canBeInternal={caps.isEditor} />
                  </TabsContent>
                )}

                {editing.id && (
                  <TabsContent value="history" className="pt-3 space-y-5">
                    <ActivityTimeline articleId={editing.id} />
                    <RevisionHistory articleId={editing.id} />
                    <p className="text-xs text-muted-foreground">
                      Every submit, return, approval, schedule change, publication, update and archive is recorded
                      server-side with the actor, timestamp and any reason given. Each save also stores a numbered
                      revision so you can see exactly which fields changed.
                    </p>
                  </TabsContent>
                )}

              </Tabs>
            </div>
          )}

          <SheetFooter className="mt-6 gap-2 sticky bottom-0 bg-background py-3 border-t flex-row items-center">
            <span className="text-xs mr-auto flex items-center gap-1" aria-live="polite">
              {saveState === "saving" && <><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> Saving…</>}
              {saveState === "saved" && !dirty && <><Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden /> Saved</>}
              {saveState === "error" && <span className="text-destructive">Save failed</span>}
              {dirty && saveState !== "saving" && <span className="text-amber-600">Unsaved changes</span>}
            </span>
            <Button variant="ghost" onClick={requestClose}>Close</Button>
            <Button onClick={() => save()} disabled={busy}>Save</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <MediaPicker
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        title="Choose a cover image"
        onSelect={(m) => { updateField("cover_image", m.url); setCoverMeta(m); }}
      />

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              This article has edits that have not been saved. Closing now loses them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmClose(false); setOpen(false); setEditing(null); }}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PostPublishDialog
        open={!!postPublish}
        onOpenChange={(v) => { if (!v) setPostPublish(null); }}
        article={postPublish}
        taxonomy={taxonomy}
      />
    </div>
  );
}

function ToggleRow({
  label, description, value, onChange, disabled,
}: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between border rounded-md px-3 py-2 gap-3">
      <div>
        <Label className="cursor-pointer">{label}</Label>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <Switch checked={value} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </div>
  );
}

