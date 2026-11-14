import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { AlertTriangle, Copy, Link2, Plus, RefreshCw, Send, Star } from "lucide-react";
import {
  checkProspectDuplicates, getProspectBoard, inviteEmployer, upsertJobProspect,
  recordProspectOutreach, setEmployerFoundingPilot, OUTREACH_STATE_LABELS,
  type ProspectBoardRow, type ProspectDuplicate,
} from "@/lib/jobs/api";

/**
 * Employer prospect workbench — the staff surface for turning legitimate
 * employer prospects into real published supply. No synthetic data, no scores:
 * every signal is derived from actual pipeline state on the server.
 */

const SIGNAL_FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "All prospects" },
  { value: "not_contacted", label: "State: Not contacted" },
  { value: "contacted", label: "State: Contacted" },
  { value: "interested", label: "State: Interested" },
  { value: "follow_up_required", label: "State: Follow-up required" },
  { value: "invitation_created", label: "State: Invitation created" },
  { value: "invitation_shared", label: "State: Invitation shared" },
  { value: "invitation_accepted", label: "State: Invitation accepted" },
  { value: "employer_activated", label: "State: Employer activated" },
  { value: "first_job_started", label: "State: First job started" },
  { value: "first_job_published", label: "State: First job published" },
  { value: "not_interested", label: "State: Not interested" },
  { value: "founding_pilot", label: "Founding Employer Pilot" },
  { value: "category_needed", label: "Fills a needed category" },
  { value: "city_needed", label: "Fills a needed city" },
  { value: "in_directory", label: "Already in Directory" },
  { value: "has_contact", label: "Has contact details" },
  { value: "not_invited", label: "Not invited yet" },
  { value: "needs_reinvite", label: "Needs new invitation (pre-fix link)" },
  { value: "pre_fix_invitation", label: "Invited before the invitation fix" },
  { value: "awaiting_response", label: "Invited — awaiting response" },
  { value: "accepted_no_employer", label: "Accepted — no employer setup" },
  { value: "employer_no_job", label: "Employer — no job" },
  { value: "draft_not_submitted", label: "Draft never submitted" },
  { value: "pending_review", label: "Job pending review" },
  { value: "expiring_soon", label: "Job expiring soon" },
  { value: "no_active_jobs", label: "No active jobs" },
];

const OUTREACH_STAGES: { value: string; label: string }[] = [
  { value: "contacted", label: "Contacted" },
  { value: "interested", label: "Interested" },
  { value: "follow_up", label: "Follow-up required" },
  { value: "declined", label: "Not interested" },
];

const CHANNELS = ["email", "phone", "whatsapp", "in_person", "referral", "other"];


const copyInviteLink = async (token: string) => {
  const url = `${window.location.origin}/jobs/invite/${token}`;
  try { await navigator.clipboard.writeText(url); toast.success("Invitation link copied"); }
  catch { toast.message("Invitation link", { description: url }); }
};

export default function ProspectWorkbench() {
  const [rows, setRows] = useState<ProspectBoardRow[]>([]);
  const [options, setOptions] = useState<{ cities: string[]; categories: string[] }>({ cities: [], categories: [] });
  const [signal, setSignal] = useState("all");
  const [city, setCity] = useState("all");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [inviteFor, setInviteFor] = useState<ProspectBoardRow | null>(null);
  const [inviteNote, setInviteNote] = useState("");
  const [noteFor, setNoteFor] = useState<ProspectBoardRow | null>(null);
  const [noteText, setNoteText] = useState("");
  const [outreachFor, setOutreachFor] = useState<ProspectBoardRow | null>(null);
  const [outreach, setOutreach] = useState({ stage: "contacted", channel: "email", note: "" });
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ company_name: "", contact_email: "", contact_phone: "", city: "", state: "", category_slug: "" });
  const [dupes, setDupes] = useState<ProspectDuplicate[] | null>(null);

  const load = useCallback(async (s: string, c: string, cat: string) => {
    setLoading(true);
    try {
      const data = await getProspectBoard(s === "all" ? undefined : s, c, cat);
      setRows(data);
      if (s === "all" && c === "all" && cat === "all") {
        setOptions({
          cities: Array.from(new Set(data.map((r) => r.city).filter(Boolean) as string[])).sort(),
          categories: Array.from(new Set(data.map((r) => r.category_slug).filter(Boolean) as string[])).sort(),
        });
      }
    } catch (e: any) { toast.error(e?.message ?? "Could not load the prospect board."); }
    finally { setLoading(false); }
  }, []);

  const reload = useCallback(() => load(signal, city, category), [load, signal, city, category]);

  useEffect(() => { void load(signal, city, category); }, [signal, city, category, load]);

  const logOutreach = async () => {
    if (!outreachFor) return;
    try {
      await recordProspectOutreach({
        id: outreachFor.id, stage: outreach.stage, channel: outreach.channel,
        note: outreach.note || null, contacted: true,
      });
      toast.success("Outreach recorded");
      setOutreachFor(null); setOutreach({ stage: "contacted", channel: "email", note: "" });
      await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not record the outreach."); }
  };

  const markLinkShared = async (p: ProspectBoardRow) => {
    try {
      await recordProspectOutreach({ id: p.id, linkShared: true, contacted: true, channel: p.outreach_channel });
      toast.success("Invitation marked as shared");
      await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not update the prospect."); }
  };

  const toggleFounding = async (p: ProspectBoardRow) => {
    if (!p.employer_id) return;
    try {
      await setEmployerFoundingPilot(p.employer_id, !p.founding_pilot);
      toast.success(p.founding_pilot ? "Removed from Founding Employer Pilot" : "Added to Founding Employer Pilot");
      await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not update the pilot label."); }
  };


  const invite = async () => {
    if (!inviteFor?.contact_email) return;
    try {
      const res = await inviteEmployer({
        email: inviteFor.contact_email,
        company_name: inviteFor.company_name,
        prospect_id: inviteFor.id,
        business_id: inviteFor.business_id,
        city: inviteFor.city,
        state: inviteFor.state,
        note: inviteNote || null,
        source: inviteFor.business_id ? "directory" : "outreach",
      });
      await copyInviteLink(res.token);
      // Never claim delivery that did not happen.
      if (res.delivery_state === "sent" || res.delivery_state === "delivered") {
        toast.success("Invitation sent", { description: "The employer was emailed and the link was copied." });
      } else {
        toast.success("Invitation link created", {
          description: "Email delivery unavailable — share the copied link through an approved channel.",
        });
      }
      setInviteFor(null); setInviteNote(""); await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not create the invitation."); }
  };

  const runDupeCheck = async () => {
    if (!draft.company_name.trim()) { toast.error("Company name is required."); return; }
    try { setDupes(await checkProspectDuplicates(draft)); }
    catch (e: any) { toast.error(e?.message ?? "Could not check for duplicates."); }
  };

  const createProspect = async () => {
    try {
      await upsertJobProspect({ ...draft, source: "manual", stage: "prospect" });
      toast.success("Prospect added to the Jobs pipeline");
      setAdding(false); setDupes(null);
      setDraft({ company_name: "", contact_email: "", contact_phone: "", city: "", state: "", category_slug: "" });
      await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not add the prospect."); }
  };

  const saveNote = async () => {
    if (!noteFor) return;
    try {
      await upsertJobProspect({ notes: noteText }, noteFor.id);
      toast.success("Activation note saved");
      setNoteFor(null); await reload();
    } catch (e: any) { toast.error(e?.message ?? "Could not save the note."); }
  };

  return (
    <Card>
      <CardHeader className="pb-3 flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle className="text-base">Employer prospect workbench</CardTitle>
        <div className="flex items-center gap-2">
          <Select value={signal} onValueChange={setSignal}>
            <SelectTrigger className="h-8 w-[220px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SIGNAL_FILTERS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue placeholder="City" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All cities</SelectItem>
              {options.cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-8 w-[170px] text-xs"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {options.categories.map((c) => <SelectItem key={c} value={c}>{c.replace(/-/g, " ")}</SelectItem>)}
            </SelectContent>
          </Select>

          <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5 mr-1.5" />Add prospect</Button>
          <Button size="sm" variant="ghost" onClick={() => void reload()}><RefreshCw className="h-3.5 w-3.5" /></Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Loading prospects…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            No prospects match this filter. Add a legitimate employer manually, or pull one from the Directory list below.
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((p) => (
              <div key={p.id} className="rounded-xl border border-border/50 p-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-sm flex items-center gap-2 flex-wrap">
                    {p.company_name}
                    <Badge variant="secondary">{OUTREACH_STATE_LABELS[p.outreach_state] ?? p.outreach_state}</Badge>
                    {p.founding_pilot && (
                      <Badge className="bg-amber-500/10 text-amber-700 hover:bg-amber-500/10">
                        <Star className="h-3 w-3 mr-1" />Founding pilot
                      </Badge>
                    )}
                    {p.invitation_status && <Badge variant="outline" className="capitalize">invite: {p.invitation_status}</Badge>}
                    {p.invitation_epoch === "pre_fix" && (
                      <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">
                        <AlertTriangle className="h-3 w-3 mr-1" />Pre-fix link — not a valid attempt
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {[p.city, p.state].filter(Boolean).join(", ") || "no location"} ·{" "}
                    {p.category_slug ?? "no category"} · {p.contact_email ?? p.contact_phone ?? "no contact"} ·{" "}
                    {p.jobs_active} active / {p.jobs_pending} pending / {p.jobs_draft} draft · source {p.source ?? "—"}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {p.last_contacted_at
                      ? `Last contacted ${new Date(p.last_contacted_at).toLocaleDateString()}${p.outreach_channel ? ` via ${p.outreach_channel.replace(/_/g, " ")}` : ""}`
                      : "Never contacted"}
                    {p.link_shared_at && ` · link shared ${new Date(p.link_shared_at).toLocaleDateString()}`}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {(p.signals ?? []).map((s) => (
                      <Badge key={s} variant="outline" className="text-[10px] capitalize">{s.replace(/_/g, " ")}</Badge>
                    ))}
                  </div>
                  {p.notes && <p className="text-xs text-muted-foreground mt-1.5 italic whitespace-pre-line">“{p.notes}”</p>}
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge className="bg-primary/10 text-primary hover:bg-primary/10">{p.next_action}</Badge>
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {p.invitation_token && p.invitation_epoch === "post_fix" && (
                      <Button size="sm" variant="ghost" onClick={() => void copyInviteLink(p.invitation_token!)}>
                        <Copy className="h-3.5 w-3.5 mr-1" />Copy link
                      </Button>
                    )}
                    {p.invitation_token && p.invitation_epoch === "post_fix" && !p.link_shared_at && (
                      <Button size="sm" variant="ghost" onClick={() => void markLinkShared(p)}>
                        <Link2 className="h-3.5 w-3.5 mr-1" />Mark shared
                      </Button>
                    )}
                    {p.contact_email && p.invitation_status !== "accepted" && (
                      <Button
                        size="sm"
                        variant={p.needs_reinvite ? "default" : "outline"}
                        onClick={() => setInviteFor(p)}
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        {p.needs_reinvite
                          ? "Generate new invitation"
                          : p.invitation_id ? "Re-invite" : "Invite"}
                      </Button>
                    )}
                    {p.employer_id && (
                      <Button size="sm" variant="ghost" onClick={() => void toggleFounding(p)}>
                        <Star className={`h-3.5 w-3.5 mr-1 ${p.founding_pilot ? "fill-current text-amber-600" : ""}`} />
                        {p.founding_pilot ? "Remove pilot" : "Founding pilot"}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => { setOutreachFor(p); setOutreach({ stage: "contacted", channel: p.outreach_channel ?? "email", note: "" }); }}>
                      Log outreach
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setNoteFor(p); setNoteText(p.notes ?? ""); }}>Note</Button>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Invite */}
      <Dialog open={!!inviteFor} onOpenChange={(o) => !o && setInviteFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite {inviteFor?.company_name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Email</Label><Input value={inviteFor?.contact_email ?? ""} readOnly /></div>
            <div><Label>Note shown on the invite page</Label>
              <Textarea value={inviteNote} onChange={(e) => setInviteNote(e.target.value)} rows={3} maxLength={500} />
            </div>
            <p className="text-xs text-muted-foreground">
              Creates an expiring, single-use link for this employer. If email delivery is unavailable the link is
              copied for manual distribution — the UI will not claim the invitation was sent.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteFor(null)}>Cancel</Button>
            <Button onClick={() => void invite()}>Create invitation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual prospect with duplicate guard */}
      <Dialog open={adding} onOpenChange={(o) => { if (!o) { setAdding(false); setDupes(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add employer prospect</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label>Company name</Label>
              <Input value={draft.company_name} onChange={(e) => { setDraft({ ...draft, company_name: e.target.value }); setDupes(null); }} />
            </div>
            <div><Label>Email</Label><Input value={draft.contact_email} onChange={(e) => { setDraft({ ...draft, contact_email: e.target.value }); setDupes(null); }} /></div>
            <div><Label>Phone</Label><Input value={draft.contact_phone} onChange={(e) => setDraft({ ...draft, contact_phone: e.target.value })} /></div>
            <div><Label>City</Label><Input value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} /></div>
            <div><Label>State</Label><Input value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Category slug</Label>
              <Input value={draft.category_slug} onChange={(e) => setDraft({ ...draft, category_slug: e.target.value })} placeholder="restaurant-food-service" />
            </div>
          </div>
          {dupes && dupes.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm space-y-1">
              <div className="flex items-center gap-2 font-medium text-amber-700">
                <AlertTriangle className="h-4 w-4" />Possible duplicates — review before creating
              </div>
              {dupes.map((d) => (
                <div key={`${d.kind}-${d.ref}`} className="text-xs text-muted-foreground">
                  {d.kind.replace(/_/g, " ")}: <span className="font-medium">{d.label}</span> {d.detail && `· ${d.detail}`} · matched on {d.match_on}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Records are never merged automatically — create only if this is genuinely a different employer.</p>
            </div>
          )}
          {dupes && dupes.length === 0 && <p className="text-xs text-emerald-700">No existing employer, prospect, invitation or Directory business matched.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAdding(false); setDupes(null); }}>Cancel</Button>
            <Button variant="secondary" onClick={() => void runDupeCheck()}>Check for duplicates</Button>
            <Button onClick={() => void createProspect()} disabled={!dupes}>Create prospect</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activation note */}
      <Dialog open={!!noteFor} onOpenChange={(o) => !o && setNoteFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Activation note — {noteFor?.company_name}</DialogTitle></DialogHeader>
          <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={5} maxLength={1000}
            placeholder="Contacted by phone · callback requested · hiring next month · invitation link sent manually" />
          <p className="text-xs text-muted-foreground">Internal to DesiHerald staff. Never shown to employers or candidates.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteFor(null)}>Cancel</Button>
            <Button onClick={() => void saveNote()}>Save note</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Outreach log */}
      <Dialog open={!!outreachFor} onOpenChange={(o) => !o && setOutreachFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log outreach — {outreachFor?.company_name}</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Outcome</Label>
              <Select value={outreach.stage} onValueChange={(v) => setOutreach({ ...outreach, stage: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OUTREACH_STAGES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Channel</Label>
              <Select value={outreach.channel} onValueChange={(v) => setOutreach({ ...outreach, channel: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((c) => <SelectItem key={c} value={c}>{c.replace(/_/g, " ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>What happened</Label>
              <Textarea value={outreach.note} onChange={(e) => setOutreach({ ...outreach, note: e.target.value })}
                rows={4} maxLength={500} placeholder="Spoke to the owner · hiring two cooks next month · will send details Friday" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Appends a dated entry to the internal activation notes and records the touch in the admin audit log.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOutreachFor(null)}>Cancel</Button>
            <Button onClick={() => void logOutreach()}>Record outreach</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </Card>
  );
}
