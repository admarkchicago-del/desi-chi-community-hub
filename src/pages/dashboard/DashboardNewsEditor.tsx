import MediaUploadField from "@/components/media/MediaUploadField";
import { attachMedia } from "@/lib/media/client";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import EditorialNotes from "@/components/news/EditorialNotes";
import ActivityTimeline from "@/components/news/ActivityTimeline";
import { ArrowLeft, Eye, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import {
  newsLifecycle, newsSlugify, newsErrorMessage, stripProtectedFields,
  NEWS_STATE_LABELS, type NewsEditorialState,
} from "@/lib/news/lifecycle";
import { CONTRIBUTOR_EDITABLE, CONTRIBUTOR_STATE_HELP, STATE_TONE } from "@/lib/news/workspace";
import { loadNewsCaps, type NewsCaps } from "@/lib/news/console";


const CATEGORIES = [
  "community", "politics", "immigration", "business", "world",
  "entertainment", "sports", "technology", "health", "lifestyle",
];

type Draft = {
  id?: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  body: string;
  cover_image: string;
  tags: string[];
  source: string;
  source_url: string;
  editorial_state: NewsEditorialState;
};

const EMPTY: Draft = {
  title: "", slug: "", category: "", excerpt: "", body: "", cover_image: "",
  tags: [], source: "", source_url: "", editorial_state: "draft",
};

export default function DashboardNewsEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const nav = useNavigate();

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [dirty, setDirty] = useState(false);
  const [caps, setCaps] = useState<NewsCaps | null>(null);


  const load = useCallback(async () => {
    if (isNew) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from("news_articles")
      .select("id,title,slug,category,excerpt,body,cover_image,tags,source,source_url,editorial_state")
      .eq("id", id!)
      .maybeSingle();
    if (err) setError(newsErrorMessage(err));
    else if (!data) setError("This story does not exist, or you no longer have access to it.");
    else {
      const d = data as any;
      setDraft({
        id: d.id,
        title: d.title || "",
        slug: d.slug || "",
        category: d.category || "",
        excerpt: d.excerpt || "",
        body: d.body || "",
        cover_image: d.cover_image || "",
        tags: d.tags || [],
        source: d.source || "",
        source_url: d.source_url || "",
        editorial_state: d.editorial_state,
      });
      setError(null);
    }
    setLoading(false);
  }, [id, isNew]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    loadNewsCaps()
      .then(setCaps)
      .catch(() => setCaps({ userId: null, isAdmin: false, isEditor: false, isContributor: false }));
  }, []);


  const editable = isNew || CONTRIBUTOR_EDITABLE.includes(draft.editorial_state);
  const set = (k: keyof Draft, v: any) => { setDraft(p => ({ ...p, [k]: v })); setDirty(true); };

  const addTag = () => {
    const t = tagInput.trim();
    if (!t || draft.tags.includes(t)) return;
    set("tags", [...draft.tags, t]);
    setTagInput("");
  };

  const save = async (silent = false): Promise<string | null> => {
    if (!draft.title.trim() || draft.title.trim().length < 5) {
      toast.error("The headline must be at least 5 characters.");
      return null;
    }
    const content: any = stripProtectedFields({
      ...draft,
      slug: draft.slug || newsSlugify(draft.title),
    } as any);

    setBusy(true);
    try {
      if (!draft.id) {
        const { data, error: err } = await supabase.from("news_articles").insert(content).select("id").single();
        if (err) throw new Error(newsErrorMessage(err));
        if (!data) throw new Error("Draft could not be confirmed");
        await attachMedia(draft.cover_image,data.id);
        await newsLifecycle.recordContentSave(data.id, "Draft created by contributor");
        setDraft(p => ({ ...p, id: data!.id }));
        setDirty(false);
        if (!silent) toast.success("Draft saved");
        nav(`/dashboard/news/${data!.id}`, { replace: true });
        return data!.id;
      }
      const { error: err } = await supabase.from("news_articles").update(content).eq("id", draft.id);
      if (err) throw new Error(newsErrorMessage(err));
      await newsLifecycle.recordContentSave(draft.id, "Content saved");
      setDirty(false);
      if (!silent) toast.success("Draft saved");
      return draft.id;
    } catch (e: any) {
      toast.error(e.message || "Could not save the story");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const articleId = await save(true);
    if (!articleId) return;
    setBusy(true);
    try {
      await newsLifecycle.submitForReview(articleId, "Submitted from the contributor workspace");
      toast.success("Sent to the newsroom for review");
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Contributor-only surface. Community members are pointed at the intake flow
  // instead of a generic "you don't have rights" failure at submit time.
  if (caps && !caps.isContributor) {
    return (
      <div className="py-16 max-w-lg mx-auto text-center space-y-3">
        <h2 className="text-lg font-semibold">This newsroom is for approved DesiHerald contributors</h2>
        <p className="text-sm text-muted-foreground">
          You can still send a story to our editors. Community submissions are reviewed by the newsroom
          and may be turned into a DesiHerald article.
        </p>
        <Button asChild><Link to="/dashboard/news">Submit a story instead</Link></Button>
      </div>
    );
  }

  if (loading || caps === null) {

    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading story…
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm text-destructive">{error}</p>
        <Button asChild variant="outline"><Link to="/dashboard/news">Back to my newsroom</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/dashboard/news"><ArrowLeft className="h-4 w-4 mr-1" /> My newsroom</Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">
            {isNew ? "New story" : draft.title || "Untitled story"}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${STATE_TONE[draft.editorial_state]}`}>
              {NEWS_STATE_LABELS[draft.editorial_state]}
            </span>
            <span className="text-xs text-muted-foreground">{CONTRIBUTOR_STATE_HELP[draft.editorial_state]}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {draft.id && (
            <Button asChild variant="outline">
              <Link to={`/dashboard/news/${draft.id}/preview`}><Eye className="h-4 w-4 mr-1" /> Preview</Link>
            </Button>
          )}
          {editable && (
            <>
              <Button variant="outline" onClick={() => save()} disabled={busy}>
                <Save className="h-4 w-4 mr-1" /> Save draft
              </Button>
              <Button onClick={submit} disabled={busy}>
                <Send className="h-4 w-4 mr-1" /> Submit for review
              </Button>
            </>
          )}
        </div>
      </div>

      {!editable && (
        <div className="rounded-md border border-dashed bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
          This story is locked while it sits with the newsroom. You can still read the editor notes below.
          If you need a change, add a note and an editor will return it to you.
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div>
                <Label>Headline</Label>
                <Input
                  value={draft.title}
                  disabled={!editable}
                  onChange={(e) => {
                    set("title", e.target.value);
                    if (!draft.id) set("slug", newsSlugify(e.target.value));
                  }}
                  placeholder="What happened?"
                />
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <Label>URL slug</Label>
                  <Input value={draft.slug} disabled={!editable} onChange={(e) => set("slug", newsSlugify(e.target.value))} />
                </div>
                <div>
                  <Label>Category</Label>
                  <Select value={draft.category || undefined} disabled={!editable} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger><SelectValue placeholder="Choose a section" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Summary</Label>
                <Textarea rows={2} value={draft.excerpt} disabled={!editable}
                  onChange={(e) => set("excerpt", e.target.value)} placeholder="One or two sentences for listings and search." />
              </div>
              <div>
                <Label>Story</Label>
                <Textarea rows={18} className="font-mono text-sm" value={draft.body} disabled={!editable}
                  onChange={(e) => set("body", e.target.value)} placeholder="Write the story in Markdown…" />
                <p className="text-xs text-muted-foreground mt-1">
                  {draft.body.trim() ? `${draft.body.trim().split(/\s+/).length} words` : "No copy yet"}
                  {dirty && " · unsaved changes"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <MediaUploadField label="Upload story cover" module="news" role="cover" recordId={draft.id} value={draft.cover_image} disabled={!editable} onChange={v=>set("cover_image",v)}/>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <Label>Source</Label>
                  <Input value={draft.source} disabled={!editable} onChange={(e) => set("source", e.target.value)} placeholder="Original reporting / wire / etc." />
                </div>
                <div>
                  <Label>Source URL</Label>
                  <Input value={draft.source_url} disabled={!editable} onChange={(e) => set("source_url", e.target.value)} placeholder="https://…" />
                </div>
              </div>
              <div>
                <Label>Tags</Label>
                <div className="flex gap-2">
                  <Input value={tagInput} disabled={!editable} onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
                    placeholder="Add tag and press Enter" />
                  <Button type="button" variant="outline" disabled={!editable} onClick={addTag}>Add</Button>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {draft.tags.map(t => (
                    <Badge key={t} variant="secondary" className={editable ? "cursor-pointer" : ""}
                      onClick={() => editable && set("tags", draft.tags.filter(x => x !== t))}>
                      {t}{editable ? " ×" : ""}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {draft.id ? (
            <Tabs defaultValue="notes">
              <TabsList className="w-full">
                <TabsTrigger value="notes" className="flex-1">Notes</TabsTrigger>
                <TabsTrigger value="history" className="flex-1">History</TabsTrigger>
              </TabsList>
              <TabsContent value="notes" className="mt-3">
                <Card><CardContent className="pt-6"><EditorialNotes articleId={draft.id} /></CardContent></Card>
              </TabsContent>
              <TabsContent value="history" className="mt-3">
                <Card><CardContent className="pt-6"><ActivityTimeline articleId={draft.id} /></CardContent></Card>
              </TabsContent>
            </Tabs>
          ) : (
            <Card>
              <CardContent className="pt-6 text-sm text-muted-foreground">
                Save your draft to unlock editor notes, preview and the workflow history.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
