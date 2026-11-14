import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import EmptyState from "@/components/dashboard/EmptyState";
import { Newspaper, PlusCircle, Loader2, Send, Save, ArrowLeft, Info } from "lucide-react";
import { toast } from "sonner";
import {
  newsSubmissions, loadNewsSections, SUBMISSION_TONE,
  type MySubmission, type SubmissionInput,
} from "@/lib/news/submissions";

const EMPTY: SubmissionInput = {
  id: null, title: "", summary: "", body: "",
  category: null, topic: null, city: null, stateCode: null,
  sourceUrl: null, rightsAttested: false,
};

/**
 * Community intake workspace for regular DesiHerald members.
 * This is NOT the contributor newsroom — nothing here touches the canonical
 * news_articles lifecycle. Staff convert accepted submissions into drafts.
 */
export default function DashboardNewsSubmissions() {
  const [rows, setRows] = useState<MySubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<{ slug: string; label: string }[]>([]);
  const [form, setForm] = useState<SubmissionInput | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await newsSubmissions.mine());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadNewsSections().then(setSections).catch(() => setSections([])); }, []);

  const set = (k: keyof SubmissionInput, v: unknown) =>
    setForm((p) => (p ? { ...p, [k]: v } as SubmissionInput : p));

  const counts = useMemo(() => ({
    drafts: rows.filter(r => r.status === "draft").length,
    open: rows.filter(r => r.status === "submitted" || r.status === "under_review").length,
    accepted: rows.filter(r => r.status === "accepted" || r.status === "converted").length,
  }), [rows]);

  const persist = async (): Promise<string | null> => {
    if (!form) return null;
    setBusy(true);
    try {
      const saved = await newsSubmissions.save(form);
      setForm({ ...form, id: saved.id });
      await load();
      return saved.id;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    const id = await persist();
    if (id) toast.success("Draft saved");
  };

  const submit = async () => {
    const id = await persist();
    if (!id) return;
    setBusy(true);
    try {
      await newsSubmissions.submit(id);
      toast.success("Sent to the DesiHerald newsroom for editorial review.");
      setForm(null);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (form) {
    return (
      <div className="space-y-6 max-w-3xl">
        <Button variant="ghost" size="sm" onClick={() => setForm(null)}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to my submissions
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Submit a story</h1>
          <p className="text-sm text-muted-foreground">
            Share community news or a tip. DesiHerald editors review every submission and may edit,
            verify, follow up or decline it. Submitting does not guarantee publication.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div>
              <Label>Headline *</Label>
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="A clear, specific headline" />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Suggested section</Label>
                <Select value={form.category ?? undefined} onValueChange={(v) => set("category", v)}>
                  <SelectTrigger><SelectValue placeholder="Select a section" /></SelectTrigger>
                  <SelectContent>
                    {sections.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">A suggestion — editors decide final placement.</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Label>City</Label>
                  <Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} placeholder="Chicago" />
                </div>
                <div>
                  <Label>State</Label>
                  <Input value={form.stateCode ?? ""} maxLength={2} onChange={(e) => set("stateCode", e.target.value.toUpperCase())} placeholder="IL" />
                </div>
              </div>
            </div>
            <div>
              <Label>Short summary *</Label>
              <Textarea rows={3} value={form.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One or two sentences that capture the story." />
            </div>
            <div>
              <Label>Full story *</Label>
              <Textarea rows={12} value={form.body} onChange={(e) => set("body", e.target.value)} placeholder="Who, what, when, where, why. Include quotes and context." />
            </div>
            <div>
              <Label>Source / reference URL</Label>
              <Input value={form.sourceUrl ?? ""} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="https://…" />
            </div>

            <label className="flex items-start gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                className="mt-1"
                checked={!!form.rightsAttested}
                onChange={(e) => set("rightsAttested", e.target.checked)}
              />
              <span>
                I confirm this story is accurate to the best of my knowledge, that I have permission to share
                any text or images included, and that DesiHerald editors may review, edit, verify or decline it.
              </span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" onClick={saveDraft} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />} Save draft
              </Button>
              <Button onClick={submit} disabled={busy}>
                <Send className="h-4 w-4 mr-1" /> Submit for review
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">News</h1>
          <p className="text-sm text-muted-foreground">
            Submit community stories and tips to the DesiHerald newsroom and track their status.
          </p>
        </div>
        <Button onClick={() => setForm({ ...EMPTY })}>
          <PlusCircle className="h-4 w-4 mr-1" /> Submit a story
        </Button>
      </div>

      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="pt-6 flex gap-3 text-sm">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <p className="text-muted-foreground">
            The DesiHerald newsroom workspace is available to approved contributors. Community members can
            submit stories here for editorial consideration — an editor reviews each one and may turn it into
            a DesiHerald article.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Drafts", value: counts.drafts },
          { label: "With the newsroom", value: counts.open },
          { label: "Accepted", value: counts.accepted },
        ].map((s) => (
          <Card key={s.label}><CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="text-2xl font-bold">{s.value}</p>
          </CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">My submissions</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your submissions…
            </div>
          ) : error ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={load}>Try again</Button>
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Newspaper}
              title="No submissions yet"
              description="Share a community story or news tip — our editors review every submission."
              ctaLabel="Submit a story"
              onCta={() => setForm({ ...EMPTY })}
            />
          ) : (
            <ul className="divide-y border rounded-md">
              {rows.map((r) => (
                <li key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${SUBMISSION_TONE[r.status]}`}>
                      {r.status_label}
                    </span>
                    <p className="font-medium mt-1 truncate">{r.title || "Untitled submission"}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">{r.summary}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {r.submitted_at
                        ? `Submitted ${new Date(r.submitted_at).toLocaleDateString()}`
                        : `Draft saved ${new Date(r.updated_at).toLocaleDateString()}`}
                    </p>
                  </div>
                  {r.status === "draft" && (
                    <Button size="sm" variant="outline" onClick={() => setForm({
                      id: r.id, title: r.title, summary: r.summary, body: r.body,
                      category: r.suggested_category, topic: r.suggested_topic,
                      city: r.city, stateCode: r.state_code, sourceUrl: r.source_url,
                      rightsAttested: r.rights_attested,
                    })}>
                      Continue
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
