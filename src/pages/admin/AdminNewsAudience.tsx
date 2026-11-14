import { useCallback, useEffect, useMemo, useState } from "react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { useCan } from "@/components/admin/Can";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle, CheckCircle2, Loader2, Mail, RefreshCw, Send, Users, ShieldAlert,
} from "lucide-react";
import {
  newsAudience, newsCampaigns, STATUS_LABEL, STATUS_TONE,
  type CampaignRow, type SubscriberRow,
} from "@/lib/news/audience";
import { newsPublic, type NewsCard, type NewsCategoryDef } from "@/lib/news/public";

const fmt = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "warn" | "good" }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone === "warn" ? "text-destructive" : tone === "good" ? "text-emerald-600" : "text-secondary"}`}>
        {value}
      </p>
    </div>
  );
}

/**
 * /admin/news-audience — subscriber CRM + campaign operations.
 *
 * Nothing here decides delivery: the console prepares campaigns and the
 * server-side worker performs every send.
 */
export default function AdminNewsAudience() {
  const { toast } = useToast();
  const canSend = useCan("news", "publish");

  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [delivery, setDelivery] = useState<Record<string, any> | null>(null);
  const [sources, setSources] = useState<{ source: string; signups: number; active: number }[]>([]);
  const [prefDist, setPrefDist] = useState<{ kind: string; label: string; subscribers: number }[]>([]);
  const [subs, setSubs] = useState<SubscriberRow[]>([]);
  const [subSearch, setSubSearch] = useState("");
  const [subStatus, setSubStatus] = useState<string>("all");
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  // composer
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", subject: "", preheader: "", heading: "", intro: "" });
  const [audSections, setAudSections] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [reach, setReach] = useState<{ matched: number; active_total: number } | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [published, setPublished] = useState<NewsCard[]>([]);
  const [categories, setCategories] = useState<NewsCategoryDef[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 864e5);
    try {
      const [ov, src, pd, sb, cl, rep, arts, cats] = await Promise.all([
        newsAudience.overview(from, to),
        newsAudience.sources(from, to),
        newsAudience.preferenceDistribution(),
        newsAudience.subscribers({ limit: 25 }),
        newsCampaigns.list(),
        newsAudience.deliveryReport().catch(() => null),
        newsPublic.cards({ limit: 25 }),
        newsPublic.categories(),
      ]);
      setOverview(ov);
      setDelivery((rep as any) ?? ov?.delivery ?? null);
      setSources(src);
      setPrefDist(pd);
      setSubs(sb);
      setCampaigns(cl);
      setPublished(arts ?? []);
      setCategories((cats ?? []).filter((c) => c.article_count > 0));
    } catch (e) {
      toast({ title: "Could not load the audience console", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const refreshSubs = useCallback(async () => {
    const rows = await newsAudience.subscribers({
      search: subSearch || undefined,
      status: subStatus === "all" ? undefined : subStatus,
      limit: 25,
    });
    setSubs(rows);
  }, [subSearch, subStatus]);

  const audience = useMemo(
    () => (audSections.length ? { sections: audSections } : {}),
    [audSections],
  );

  useEffect(() => {
    if (!open) return;
    newsAudience.audiencePreview(audience).then(setReach).catch(() => setReach(null));
  }, [open, audience]);

  const deliveryLive = (delivery?.delivery?.status ?? delivery?.status) === "live";

  const openComposer = (c?: CampaignRow) => {
    setEditingId(c?.id ?? null);
    setForm({
      name: c?.name ?? "",
      subject: c?.subject ?? "",
      preheader: "",
      heading: "",
      intro: "",
    });
    setAudSections((c?.audience as any)?.sections ?? []);
    setPicked([]);
    setDetail(null);
    setOpen(true);
    if (c) {
      newsCampaigns.detail(c.id).then((d) => {
        setDetail(d);
        setForm({
          name: d.campaign.name ?? "",
          subject: d.campaign.subject ?? "",
          preheader: d.campaign.preheader ?? "",
          heading: d.campaign.heading ?? "",
          intro: d.campaign.intro ?? "",
        });
        setPicked(d.articles.map((a) => a.article_id));
      });
    }
  };

  const saveCampaign = async () => {
    setBusy("save");
    try {
      const id = await newsCampaigns.upsert({
        id: editingId,
        name: form.name,
        subject: form.subject,
        preheader: form.preheader,
        heading: form.heading,
        intro: form.intro,
        audience,
      });
      const res = await newsCampaigns.setArticles(id, picked);
      if ((res as any)?.rejected) {
        toast({
          title: "Some stories were rejected",
          description: `${(res as any).rejected} selected stories are not published and were removed.`,
        });
      }
      const d = await newsCampaigns.detail(id);
      setEditingId(id);
      setDetail(d);
      await load();
      toast({ title: "Campaign saved" });
    } catch (e) {
      toast({ title: "Save failed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const prepare = async () => {
    if (!editingId) return;
    setBusy("prepare");
    try {
      const res = await newsCampaigns.prepare(editingId);
      setDetail(await newsCampaigns.detail(editingId));
      await load();
      toast({
        title: (res as any)?.ok === false ? "Campaign is blocked" : "Recipients built",
        description: (res as any)?.blockers?.join(" • ") ?? `${(res as any)?.recipients ?? 0} recipients queued.`,
        variant: (res as any)?.ok === false ? "destructive" : undefined,
      });
    } catch (e) {
      toast({ title: "Prepare failed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    if (!editingId || !testEmail.trim()) return;
    setBusy("test");
    try {
      const res = await newsCampaigns.sendTest(editingId, testEmail.trim());
      toast({
        title: (res as any)?.ok ? "Test email sent" : "Test email not sent",
        description: (res as any)?.ok ? `Accepted for delivery to ${testEmail}.` : (res as any)?.reason,
        variant: (res as any)?.ok ? undefined : "destructive",
      });
    } catch (e) {
      toast({ title: "Test failed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const sendNow = async () => {
    if (!editingId) return;
    setBusy("send");
    try {
      const res = await newsCampaigns.send(editingId);
      setDetail(await newsCampaigns.detail(editingId));
      await load();
      toast({
        title: (res as any)?.ok === false ? "Send blocked" : "Send complete",
        description: (res as any)?.ok === false
          ? JSON.stringify((res as any).preflight?.blockers ?? (res as any).reason ?? "")
          : `${(res as any).sent} accepted, ${(res as any).failed} failed.`,
        variant: (res as any)?.ok === false ? "destructive" : undefined,
      });
    } catch (e) {
      toast({ title: "Send failed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const blockers: string[] = detail?.validation?.blockers ?? [];
  const canSendNow = canSend && deliveryLive && detail && blockers.length === 0 &&
    ["ready", "scheduled"].includes(detail.campaign?.status);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="News Audience"
        description="Subscribers, preferences and newsletter delivery — all sends are executed server-side."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={() => openComposer()}>
              <Mail className="h-4 w-4 mr-2" /> New campaign
            </Button>
          </div>
        }
      />

      {/* Delivery state — never hidden, never guessed */}
      <div
        className={`rounded-xl border p-4 flex items-start gap-3 ${
          deliveryLive ? "border-emerald-500/30 bg-emerald-500/5" : "border-destructive/30 bg-destructive/5"
        }`}
      >
        {deliveryLive ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5" />
        ) : (
          <ShieldAlert className="h-5 w-5 text-destructive mt-0.5" />
        )}
        <div className="text-sm">
          <p className="font-semibold text-secondary">
            {deliveryLive ? "Email delivery is live" : "Email delivery is blocked"}
          </p>
          <p className="text-muted-foreground">
            {deliveryLive
              ? `Sending as ${delivery?.delivery?.from ?? delivery?.from ?? "the configured sender"}. Campaigns can be sent.`
              : `Sends are disabled${delivery?.reason ? `: ${delivery.reason}` : ""}. Subscribers can still sign up; nothing will be emailed.`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Active" value={overview?.active ?? 0} tone="good" />
        <Stat label="Pending confirm" value={overview?.pending ?? 0} />
        <Stat label="Unsubscribed" value={overview?.unsubscribed ?? 0} />
        <Stat label="Suppressed" value={overview?.suppressed ?? 0} tone={overview?.suppressed ? "warn" : undefined} />
        <Stat label="Emails sent" value={overview?.recipients_sent ?? 0} />
      </div>

      <Tabs defaultValue="campaigns">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
          <TabsTrigger value="insights">Audience insights</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Stories</TableHead>
                    <TableHead className="text-right">Recipients</TableHead>
                    <TableHead className="text-right">Sent</TableHead>
                    <TableHead className="text-right">Failed</TableHead>
                    <TableHead>Sent at</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-10 text-sm text-muted-foreground">
                        No campaigns yet. Create one to send the newsroom's next edition.
                      </TableCell>
                    </TableRow>
                  )}
                  {campaigns.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="font-medium text-secondary">{c.name}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1">{c.subject}</p>
                      </TableCell>
                      <TableCell>
                        <Badge className={STATUS_TONE[c.status] ?? ""} variant="secondary">
                          {STATUS_LABEL[c.status] ?? c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{c.articles}</TableCell>
                      <TableCell className="text-right">{c.recipients}</TableCell>
                      <TableCell className="text-right">{c.sent_count}</TableCell>
                      <TableCell className={`text-right ${c.failed_count ? "text-destructive font-medium" : ""}`}>
                        {c.failed_count}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{fmt(c.sent_at)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openComposer(c)}>Open</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscribers" className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Input
              value={subSearch}
              onChange={(e) => setSubSearch(e.target.value)}
              placeholder="Search by email…"
              className="max-w-xs"
            />
            <Select value={subStatus} onValueChange={setSubStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="pending_verification">Pending</SelectItem>
                <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
                <SelectItem value="suppressed">Suppressed</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={refreshSubs}>Apply</Button>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Preferences</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-10 text-sm text-muted-foreground">
                        No subscribers match this view.
                      </TableCell>
                    </TableRow>
                  )}
                  {subs.map((s) => {
                    const p = s.preferences ?? { sections: [], topics: [], states: [], cities: [] };
                    const total = (p.sections?.length ?? 0) + (p.topics?.length ?? 0);
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">
                          {s.email}
                          {s.is_canary && <Badge variant="outline" className="ml-2 text-[10px]">canary</Badge>}
                        </TableCell>
                        <TableCell><Badge variant="secondary">{s.status.replace("_", " ")}</Badge></TableCell>
                        <TableCell className="text-xs text-muted-foreground">{s.source}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {total === 0 ? "Everything" : `${total} selected`}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{fmt(s.created_at)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="mt-4 grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> Where subscribers come from</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {sources.length === 0 && <p className="text-sm text-muted-foreground">No signups in the last 30 days.</p>}
              {sources.map((s) => (
                <div key={s.source} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{s.source}</span>
                  <span className="font-medium">{s.signups} <span className="text-xs text-muted-foreground">({s.active} active)</span></span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">What they asked for</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {prefDist.length === 0 && <p className="text-sm text-muted-foreground">No preferences selected yet — everyone receives every edition.</p>}
              {prefDist.slice(0, 12).map((p) => (
                <div key={`${p.kind}-${p.label}`} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{p.label} <span className="text-xs">({p.kind})</span></span>
                  <span className="font-medium">{p.subscribers}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ---------------------------------------------------------- composer */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Campaign" : "New campaign"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Internal name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Weekly edition — Aug 14" />
              </div>
              <div>
                <Label>Subject line</Label>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="This week in South Asian America" />
              </div>
            </div>
            <div>
              <Label>Preheader</Label>
              <Input value={form.preheader} onChange={(e) => setForm({ ...form, preheader: e.target.value })} placeholder="The five stories we think matter" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Heading</Label>
                <Input value={form.heading} onChange={(e) => setForm({ ...form, heading: e.target.value })} />
              </div>
              <div>
                <Label>Intro</Label>
                <Textarea rows={2} value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} />
              </div>
            </div>

            <div>
              <Label>Audience</Label>
              <p className="text-xs text-muted-foreground">Leave empty to send to every active subscriber.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {categories.map((c) => {
                  const on = audSections.includes(c.slug);
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() =>
                        setAudSections((a) => (on ? a.filter((x) => x !== c.slug) : [...a, c.slug]))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              {reach && (
                <p className="mt-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-secondary">{reach.matched}</span> of {reach.active_total} active
                  subscribers match this audience.
                </p>
              )}
            </div>

            <div>
              <Label>Stories (published only)</Label>
              <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-border divide-y">
                {published.length === 0 && (
                  <p className="p-4 text-sm text-muted-foreground">No published stories available yet.</p>
                )}
                {published.map((a) => (
                  <label key={a.id} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/40">
                    <Checkbox
                      checked={picked.includes(a.id)}
                      onCheckedChange={() =>
                        setPicked((p) => (p.includes(a.id) ? p.filter((x) => x !== a.id) : [...p, a.id]))
                      }
                    />
                    <span className="text-sm">
                      <span className="font-medium text-secondary">{a.title}</span>
                      <span className="block text-xs text-muted-foreground">{a.category} • {fmt(a.published_at)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {detail && (
              <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <Badge className={STATUS_TONE[detail.campaign.status] ?? ""} variant="secondary">
                    {STATUS_LABEL[detail.campaign.status] ?? detail.campaign.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Recipient ledger</span>
                  <span>
                    {detail.recipients.total} total • {detail.recipients.sent} sent • {detail.recipients.failed} failed
                    {detail.recipients.skipped ? ` • ${detail.recipients.skipped} skipped` : ""}
                  </span>
                </div>
                {blockers.length > 0 && (
                  <div className="flex items-start gap-2 text-destructive">
                    <AlertTriangle className="h-4 w-4 mt-0.5" />
                    <span>{blockers.join(" • ")}</span>
                  </div>
                )}
              </div>
            )}

            {editingId && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[200px]">
                  <Label>Send a test to</Label>
                  <Input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="editor@desiherald.com" />
                </div>
                <Button variant="outline" onClick={sendTest} disabled={!deliveryLive || busy === "test"}>
                  {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send test"}
                </Button>
              </div>
            )}
          </div>

          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={saveCampaign} disabled={busy === "save"}>
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null} Save
            </Button>
            <Button variant="outline" onClick={prepare} disabled={!editingId || busy === "prepare"}>
              {busy === "prepare" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null} Build recipients
            </Button>
            <Button onClick={sendNow} disabled={!canSendNow || busy === "send"}>
              {busy === "send" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
              Send now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
