import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Loader2, Search, Inbox, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import {
  newsSubmissionsAdmin, SUBMISSION_TONE,
  type AdminSubmissionRow, type SubmissionStatus,
} from "@/lib/news/submissions";

const TABS: { value: SubmissionStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "submitted", label: "New" },
  { value: "under_review", label: "In review" },
  { value: "accepted", label: "Accepted" },
  { value: "converted", label: "Converted" },
  { value: "rejected", label: "Not selected" },
];

type Detail = Record<string, any>;

export default function AdminNewsSubmissions() {
  const [tab, setTab] = useState<SubmissionStatus | "all">("submitted");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AdminSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await newsSubmissionsAdmin.list({
        status: tab === "all" ? null : tab,
        search: q || undefined,
      }));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const open = async (id: string) => {
    try {
      setDetail(await newsSubmissionsAdmin.detail(id));
      setNote("");
    } catch (e) { toast.error((e as Error).message); }
  };

  const act = async (action: "begin_review" | "accept" | "reject" | "note") => {
    if (!detail) return;
    setBusy(true);
    try {
      await newsSubmissionsAdmin.review(detail.id, action, note || undefined);
      toast.success("Submission updated");
      setNote("");
      await open(detail.id);
      await load();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const convert = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await newsSubmissionsAdmin.convert(detail.id);
      toast.success(`Converted to an editorial draft (${res.editorial_state}).`);
      await open(detail.id);
      await load();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Community submissions</h1>
        <p className="text-sm text-muted-foreground">
          Stories sent in by DesiHerald members. Accepting a submission converts it into a normal
          editorial draft — it is never published from here.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">Intake queue</CardTitle>
          <div className="relative w-64">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search submissions…" className="pl-8 h-8" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={tab} onValueChange={(v) => setTab(v as SubmissionStatus | "all")}>
            <TabsList className="flex-wrap h-auto">
              {TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading submissions…
            </div>
          ) : error ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={load}>Try again</Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              <Inbox className="h-6 w-6 mx-auto mb-2" /> Nothing in this view.
            </div>
          ) : (
            <ul className="divide-y border rounded-md">
              {rows.map((r) => (
                <li key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${SUBMISSION_TONE[r.status]}`}>
                        {r.status.replace("_", " ")}
                      </span>
                      {r.suggested_category && <Badge variant="outline" className="text-[10px]">{r.suggested_category}</Badge>}
                      {(r.city || r.state_code) && (
                        <span className="text-[11px] text-muted-foreground">
                          {[r.city, r.state_code].filter(Boolean).join(", ")}
                        </span>
                      )}
                    </div>
                    <p className="font-medium mt-1 truncate">{r.title || "Untitled submission"}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.submitter_name || "Member"} ·{" "}
                      {r.submitted_at ? new Date(r.submitted_at).toLocaleString() : "not submitted"}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => open(r.id)}>Review</Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {detail && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-6">{detail.title || "Untitled submission"}</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-4 text-sm">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${SUBMISSION_TONE[detail.status as SubmissionStatus]}`}>
                    {String(detail.status).replace("_", " ")}
                  </span>
                  {detail.suggested_category && <Badge variant="outline">{detail.suggested_category}</Badge>}
                </div>

                <div className="text-xs text-muted-foreground">
                  From {detail.submitter_display_name || "Member"}
                  {detail.submitter_email ? ` · ${detail.submitter_email}` : ""}
                  {detail.submitter_phone ? ` · ${detail.submitter_phone}` : ""}
                </div>

                {detail.converted_article_id && (
                  <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3">
                    <p className="font-medium">Converted to article</p>
                    <Button asChild size="sm" variant="outline" className="mt-2">
                      <Link to="/admin/news">
                        Open in the newsroom <ExternalLink className="h-3.5 w-3.5 ml-1" />
                      </Link>
                    </Button>
                  </div>
                )}

                <div>
                  <p className="font-medium">Summary</p>
                  <p className="text-muted-foreground whitespace-pre-wrap">{detail.summary}</p>
                </div>
                <div>
                  <p className="font-medium">Story</p>
                  <p className="text-muted-foreground whitespace-pre-wrap">{detail.body}</p>
                </div>
                {detail.source_url && (
                  <p className="text-xs break-all">
                    Source: <a className="underline" href={detail.source_url} target="_blank" rel="noreferrer">{detail.source_url}</a>
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Rights attested: {detail.rights_attested ? "Yes" : "No"}
                </p>

                {detail.staff_notes && (
                  <div className="rounded-md bg-muted p-3">
                    <p className="font-medium text-xs">Internal notes</p>
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap">{detail.staff_notes}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note / decision reason…" />
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={busy || !note} onClick={() => act("note")}>Add note</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => act("begin_review")}>Start review</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => act("accept")}>Accept</Button>
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => act("reject")}>Reject</Button>
                    <Button size="sm" disabled={busy || !!detail.converted_article_id} onClick={convert}>
                      Convert to editorial draft
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
