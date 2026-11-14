import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Building2, Mail, RefreshCw, Send, Star, Users,
} from "lucide-react";
import {
  clearJobFeatured, getAdminJobReports, getDirectoryJobOpportunities, getJobInvitations,
  getJobsEngagement, inviteEmployer, resolveJobReport, revokeJobInvitation, setJobFeatured,
  upsertJobProspect,
  type AdminJobEngagement, type AdminJobReport, type DirectoryJobOpportunity, type JobInvitation,
} from "@/lib/jobs/api";
import PilotReadinessBoard from "@/components/admin/jobs/PilotReadinessBoard";
import ProspectWorkbench from "@/components/admin/jobs/ProspectWorkbench";

/* ------------------------------------------------------------------ atoms */

const Empty = ({ text }: { text: string }) => (
  <p className="text-sm text-muted-foreground text-center py-10">{text}</p>
);

const num = (v: any) => Number(v ?? 0);

/* --------------------------------------------------------- supply health */
/* Readiness lives entirely in PilotReadinessBoard, which renders only what the
   canonical `jobs_pilot_readiness` RPC reports and fails closed otherwise. */


/* ------------------------------------------------------- acquisition */

function AcquisitionPipeline() {
  const [opps, setOpps] = useState<DirectoryJobOpportunity[]>([]);
  const [invites, setInvites] = useState<JobInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteFor, setInviteFor] = useState<{ company: string; email: string; prospect_id?: string; business_id?: string } | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [o, i] = await Promise.all([getDirectoryJobOpportunities(), getJobInvitations()]);
      setOpps(o); setInvites(i);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not load the pipeline.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const sendInvite = async () => {
    if (!inviteFor) return;
    try {
      const res = await inviteEmployer({
        email: inviteFor.email,
        company_name: inviteFor.company,
        prospect_id: inviteFor.prospect_id ?? null,
        business_id: inviteFor.business_id ?? null,
        note: note || null,
        source: inviteFor.business_id ? "directory" : "outreach",
      });
      const url = `${window.location.origin}/jobs/invite/${res.token}`;
      await navigator.clipboard?.writeText(url).catch(() => {});
      toast.success("Invitation created", {
        description: res.delivery_state === "sent"
          ? "Email sent to the employer."
          : "Email delivery is not enabled — the invite link was copied to your clipboard.",
      });
      setInviteFor(null); setNote("");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not create the invitation.");
    }
  };

  const addProspect = async (o: DirectoryJobOpportunity) => {
    try {
      await upsertJobProspect({
        source: "directory",
        business_id: o.business_id,
        company_name: o.name,
        contact_email: o.email,
        city: o.city,
        state: o.state,
        stage: "prospect",
      });
      toast.success("Added to the pipeline");
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Could not add the prospect."); }
  };

  if (loading) return <Empty text="Loading pipeline…" />;

  return (
    <div className="space-y-5">
      <ProspectWorkbench />

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Directory → Jobs opportunities</CardTitle></CardHeader>
        <CardContent>
          {opps.length === 0 ? <Empty text="No directory businesses available for outreach." /> : (
            <div className="space-y-2">
              {opps.slice(0, 25).map((o) => (
                <div key={o.business_id} className="flex items-center justify-between gap-3 flex-wrap border-b border-border/40 last:border-0 py-2">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />{o.name}
                      {o.already_employer && <Badge variant="secondary">Employer</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">{[o.city, o.state].filter(Boolean).join(", ") || "—"} · {o.email ?? "no email"}</div>
                  </div>
                  <div className="flex gap-2">
                    {!o.already_prospect && <Button size="sm" variant="ghost" onClick={() => void addProspect(o)}>Add to pipeline</Button>}
                    {o.email && (
                      <Button size="sm" variant="outline" onClick={() => setInviteFor({ company: o.name, email: o.email!, business_id: o.business_id })}>
                        <Send className="h-3.5 w-3.5 mr-1.5" />Invite
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Invitations</CardTitle></CardHeader>
        <CardContent>
          {invites.length === 0 ? <Empty text="No invitations issued yet." /> : (
            <div className="space-y-2">
              {invites.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 flex-wrap border-b border-border/40 last:border-0 py-2">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-2">
                      {i.company_name}
                      <Badge variant={i.status === "accepted" ? "default" : "outline"} className="capitalize">{i.status}</Badge>
                      {i.delivery_state && i.delivery_state !== "sent" && (
                        <Badge variant="outline" className="text-amber-600 border-amber-500/40">
                          <Mail className="h-3 w-3 mr-1" />{i.delivery_state.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {i.email} · expires {new Date(i.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => {
                      void navigator.clipboard?.writeText(`${window.location.origin}/jobs/invite/${i.token}`);
                      toast.success("Invite link copied");
                    }}>Copy link</Button>
                    {i.status === "pending" && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => {
                        await revokeJobInvitation(i.id); toast.success("Invitation revoked"); await load();
                      }}>Revoke</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!inviteFor} onOpenChange={(o) => !o && setInviteFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite {inviteFor?.company}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Email</Label><Input value={inviteFor?.email ?? ""} readOnly /></div>
            <div><Label>Note (shown on the invite page)</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} />
            </div>
            <p className="text-xs text-muted-foreground">
              The invitation creates a single-use, expiring link that lets this employer set up their hiring
              profile. Accepting never grants staff permissions.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteFor(null)}>Cancel</Button>
            <Button onClick={() => void sendInvite()}>Create invitation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------ trust: reports queue */

function ReportsQueue() {
  const [status, setStatus] = useState("open");
  const [rows, setRows] = useState<AdminJobReport[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (s: string) => {
    setLoading(true);
    try { setRows(await getAdminJobReports(s)); } catch (e: any) { toast.error(e?.message ?? "Could not load reports."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(status); }, [status, load]);

  const resolve = async (r: AdminJobReport, action: "none" | "unpublish") => {
    try {
      await resolveJobReport(r.id, action === "unpublish" ? "Removed from public discovery" : "Reviewed — no action", action);
      toast.success("Report resolved");
      await load(status);
    } catch (e: any) { toast.error(e?.message ?? "Could not resolve the report."); }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {["open", "resolved"].map((s) => (
          <Button key={s} size="sm" variant={status === s ? "secondary" : "ghost"} onClick={() => setStatus(s)} className="capitalize">{s}</Button>
        ))}
      </div>
      {loading ? <Empty text="Loading reports…" /> : rows.length === 0 ? <Empty text={`No ${status} reports.`} /> : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl border border-border/60 bg-card p-4 flex justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="text-sm font-medium flex items-center gap-2 flex-wrap">
                  <Link to={`/jobs/${r.job_slug}`} className="hover:text-primary">{r.job_title}</Link>
                  <Badge variant="outline" className="capitalize">{r.reason.replace(/_/g, " ")}</Badge>
                  <Badge variant="secondary" className="capitalize">{r.job_status}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {r.employer_name ?? "Unknown employer"} · reported {new Date(r.created_at).toLocaleString()}
                </div>
                {r.details && <p className="text-sm mt-2">{r.details}</p>}
                {r.resolution && <p className="text-xs text-emerald-700 mt-1">{r.resolution}</p>}
              </div>
              {r.status === "open" && (
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => void resolve(r, "none")}>Dismiss</Button>
                  <Button size="sm" variant="destructive" onClick={() => void resolve(r, "unpublish")}>Unpublish job</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------- featured inventory & perf */

function FeaturedAndPerformance() {
  const [rows, setRows] = useState<AdminJobEngagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<AdminJobEngagement | null>(null);
  const [end, setEnd] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await getJobsEngagement()); } catch (e: any) { toast.error(e?.message ?? "Could not load performance."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const featuredCount = useMemo(() => rows.filter((r) => r.featured_active).length, [rows]);

  const apply = async () => {
    if (!target || !end) return;
    try {
      await setJobFeatured(target.job_id, null, new Date(end).toISOString());
      toast.success("Featured window set");
      setTarget(null); setEnd(""); await load();
    } catch (e: any) { toast.error(e?.message ?? "Could not feature this job."); }
  };

  if (loading) return <Empty text="Loading performance…" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Star className="h-4 w-4 text-amber-500" />
        {featuredCount} job{featuredCount === 1 ? "" : "s"} currently featured. Featuring is staff-only and always time-boxed.
      </div>
      {rows.length === 0 ? <Empty text="No published jobs to measure yet." /> : (
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">Job</th><th className="text-right p-3">Views</th>
                <th className="text-right p-3">Apply clicks</th><th className="text-right p-3">Applications</th>
                <th className="text-right p-3">Conv.</th><th className="text-right p-3">Featured</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const conv = r.views > 0 ? Math.round((r.applications / r.views) * 100) : 0;
                return (
                  <tr key={r.job_id} className="border-t border-border/40">
                    <td className="p-3">
                      <Link to={`/jobs/${r.slug}`} className="font-medium hover:text-primary">{r.title}</Link>
                      <div className="text-xs text-muted-foreground">{r.employer_name ?? "—"}</div>
                    </td>
                    <td className="p-3 text-right">{r.views}</td>
                    <td className="p-3 text-right">{r.apply_clicks}</td>
                    <td className="p-3 text-right">{r.applications}</td>
                    <td className={`p-3 text-right ${conv === 0 && r.views > 20 ? "text-destructive" : ""}`}>{conv}%</td>
                    <td className="p-3 text-right">
                      {r.featured_active ? (
                        <Button size="sm" variant="ghost" onClick={async () => { await clearJobFeatured(r.job_id); toast.success("Removed"); await load(); }}>Remove</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setTarget(r)}>Feature</Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Feature “{target?.title}”</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Featured until</Label><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
            <p className="text-xs text-muted-foreground">
              Placement is capacity-limited; the server rejects the request if the featured inventory for this
              period is already full.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
            <Button onClick={() => void apply()} disabled={!end}>Feature job</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------- export */

export default function JobsActivationPanel() {
  return (
    <Tabs defaultValue="supply" className="space-y-4">
      <TabsList>
        <TabsTrigger value="supply"><Users className="h-3.5 w-3.5 mr-1.5" />Supply health</TabsTrigger>
        <TabsTrigger value="pipeline">Acquisition</TabsTrigger>
        <TabsTrigger value="reports">Reports</TabsTrigger>
        <TabsTrigger value="performance">Performance</TabsTrigger>
      </TabsList>
      <TabsContent value="supply" className="mt-0"><PilotReadinessBoard /></TabsContent>
      <TabsContent value="pipeline" className="mt-0"><AcquisitionPipeline /></TabsContent>
      <TabsContent value="reports" className="mt-0"><ReportsQueue /></TabsContent>
      <TabsContent value="performance" className="mt-0"><FeaturedAndPerformance /></TabsContent>
    </Tabs>
  );
}
