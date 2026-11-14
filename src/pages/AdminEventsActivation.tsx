import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  AlertTriangle, BadgeCheck, CalendarPlus, CheckCircle2, Copy, Flame, Mail,
  RefreshCw, Send, ShieldOff, TrendingUp, Users,
} from "lucide-react";
import { toast } from "sonner";
import { eventErrorMessage } from "@/lib/events/workflow";
import {
  ActivationOverview, FeaturedRow, InvitationRow, NotificationRow, OrganizerPipelineRow,
  PerformanceRow, PromotionInterestRow, SupplyGap,
  clearFeatured, getActivationOverview, getAdminPerformance, getFeaturedInventory, getInvitations,
  getNotifications, getOrganizerPipeline, getPromotionInterest, getSupplyGaps, inviteOrganizer,
  pilotReadiness, retryNotification, revokeInvitation, setFeatured, setOrganizerVerification,
  setPromotionStatus, staffCreateEvent,
} from "@/lib/events/activation";

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");

function Stat({ label, value, target, hint }: { label: string; value: number; target?: number; hint?: string }) {
  const ok = target === undefined || value >= target;
  return (
    <div className="rounded-xl border p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-2xl font-bold">{value}</span>
        {target !== undefined && <span className={`text-xs ${ok ? "text-emerald-600" : "text-amber-600"}`}>/ {target} target</span>}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export default function AdminEventsActivation() {
  const [overview, setOverview] = useState<ActivationOverview | null>(null);
  const [gaps, setGaps] = useState<SupplyGap[]>([]);
  const [organizers, setOrganizers] = useState<OrganizerPipelineRow[]>([]);
  const [invites, setInvites] = useState<InvitationRow[]>([]);
  const [featured, setFeaturedRows] = useState<FeaturedRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [performance, setPerformance] = useState<PerformanceRow[]>([]);
  const [promos, setPromos] = useState<PromotionInterestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: "", organizer_name: "", city: "", state: "", note: "" });
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: "", starts_at: "", city: "", state: "", location: "", category: "community",
    organizer_name: "", organizer_email: "", external_url: "", description: "",
  });
  const [featureFor, setFeatureFor] = useState<PerformanceRow | FeaturedRow | null>(null);
  const [featureForm, setFeatureForm] = useState({ from: "", until: "", note: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [o, g, p, i, f, n, perf, pr] = await Promise.all([
        getActivationOverview(), getSupplyGaps(), getOrganizerPipeline(), getInvitations(),
        getFeaturedInventory(), getNotifications(), getAdminPerformance(30), getPromotionInterest(),
      ]);
      setOverview(o); setGaps(g); setOrganizers(p); setInvites(i);
      setFeaturedRows(f); setNotifications(n); setPerformance(perf); setPromos(pr);
    } catch (e) {
      setError(eventErrorMessage(e));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const readiness = useMemo(() => (overview ? pilotReadiness(overview) : null), [overview]);
  const cityGaps = gaps.filter((g) => g.dimension === "city");
  const categoryGaps = gaps.filter((g) => g.dimension === "category");
  const weekGaps = gaps.filter((g) => g.dimension === "week");

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      await load();
    } catch (e) {
      toast.error(eventErrorMessage(e));
    }
    setBusy(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10 space-y-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </main>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-16 text-center space-y-4">
          <AlertTriangle className="h-8 w-8 mx-auto text-amber-500" />
          <h1 className="text-xl font-semibold">Activation data unavailable</h1>
          <p className="text-muted-foreground">{error ?? "This area is limited to events staff."}</p>
          <Button onClick={load}>Try again</Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 pb-24 md:pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold">Events Activation</h1>
            <p className="text-sm text-muted-foreground">
              Acquire organizers, grow real supply and track pilot readiness.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-1.5" />Refresh</Button>
            <Button variant="outline" size="sm" asChild><Link to="/admin/events/moderation">Review queue</Link></Button>
            <Button size="sm" onClick={() => setInviteOpen(true)}><Send className="h-4 w-4 mr-1.5" />Invite organizer</Button>
          </div>
        </div>

        {/* Pilot readiness */}
        <section className="rounded-2xl border p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-semibold">Controlled pilot readiness</h2>
            <Badge variant={readiness?.ready ? "default" : "secondary"}>
              {readiness?.met}/{readiness?.total} thresholds met
            </Badge>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {readiness?.checks.map((c) => (
              <Stat key={c.key} label={c.label} value={c.value} target={c.target} />
            ))}
          </div>
          {!readiness?.ready && (
            <p className="mt-3 text-sm text-amber-600 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              DesiHerald Events is not yet ready for a public pilot. Keep inviting organizers and adding real upcoming events.
            </p>
          )}
          {!overview.email.delivery_enabled && (
            <p className="mt-2 text-sm text-amber-600 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              Blocking dependency: organizer email delivery is off — no sending domain is configured.
              {overview.notifications.blocked > 0 && ` ${overview.notifications.blocked} message(s) are held.`}
              {" "}Invitations and approval notices must be sent manually until this is connected.
            </p>
          )}
        </section>


        <Tabs defaultValue="supply">
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="supply">Supply</TabsTrigger>
            <TabsTrigger value="organizers">Organizers</TabsTrigger>
            <TabsTrigger value="invitations">Invitations</TabsTrigger>
            <TabsTrigger value="featured">Featured</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="promotions">Promotion interest</TabsTrigger>
          </TabsList>

          {/* SUPPLY */}
          <TabsContent value="supply" className="space-y-6 pt-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Live upcoming events" value={overview.supply.upcoming_total} />
              <Stat label="Next 7 days" value={overview.supply.next_7_days} />
              <Stat label="Next 30 days" value={overview.supply.next_30_days} />
              <Stat label="Featured right now" value={overview.supply.featured_active} />
              <Stat label="Awaiting review" value={overview.pipeline.pending} hint="Organizer submissions in the queue" />
              <Stat label="Changes requested" value={overview.pipeline.correction_required} />
              <Stat label="Awaiting organizer confirmation" value={overview.pipeline.awaiting_organizer_confirmation} hint="Staff-created or imported" />
              <Stat label="Possible duplicates" value={overview.pipeline.possible_duplicates} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <CalendarPlus className="h-4 w-4 mr-1.5" />Add event for an organizer
              </Button>
              <Button size="sm" variant="outline" asChild><Link to="/admin/events/imports">Reviewed import</Link></Button>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {[
                { title: "Cities", rows: cityGaps },
                { title: "Categories", rows: categoryGaps },
                { title: "Weeks ahead", rows: weekGaps },
              ].map((block) => (
                <div key={block.title} className="rounded-xl border overflow-hidden">
                  <div className="px-4 py-2.5 border-b bg-muted/40 text-sm font-medium">{block.title}</div>
                  {block.rows.length === 0 ? (
                    <p className="p-4 text-sm text-muted-foreground">No live supply yet.</p>
                  ) : (
                    <ul className="divide-y">
                      {block.rows.slice(0, 12).map((g) => (
                        <li key={g.label} className="flex items-center justify-between px-4 py-2 text-sm">
                          <span className="truncate">{g.label}</span>
                          <span className={g.upcoming_count < 3 ? "text-amber-600" : "text-muted-foreground"}>
                            {g.upcoming_count} {g.upcoming_count < 3 && "· thin"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </TabsContent>

          {/* ORGANIZERS */}
          <TabsContent value="organizers" className="space-y-4 pt-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Organizer profiles" value={overview.organizers.total} />
              <Stat label="With a live event" value={overview.organizers.with_live_event} target={overview.thresholds.organizers} />
              <Stat label="Repeat organizers" value={overview.organizers.repeat} />
              <Stat label="Verified" value={overview.organizers.verified} />
            </div>
            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Organizer</th>
                    <th className="px-4 py-2 font-medium">Stage</th>
                    <th className="px-4 py-2 font-medium">Live</th>
                    <th className="px-4 py-2 font-medium">In review</th>
                    <th className="px-4 py-2 font-medium">Verification</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {organizers.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{o.name}</div>
                        <div className="text-xs text-muted-foreground">{o.email ?? "No email"} · joined {fmt(o.created_at)}</div>
                      </td>
                      <td className="px-4 py-2"><Badge variant="secondary">{o.stage.replace("_", " ")}</Badge></td>
                      <td className="px-4 py-2">{o.live_events}</td>
                      <td className="px-4 py-2">{o.pending_events}</td>
                      <td className="px-4 py-2">
                        <Badge variant={o.verification_state === "verified" ? "default" : "secondary"}>
                          {o.verification_state}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <Button size="sm" variant="ghost" disabled={busy === o.id}
                          onClick={() => run(o.id, () => setOrganizerVerification(o.id, "verified"), "Organizer verified")}>
                          <BadgeCheck className="h-4 w-4 mr-1" />Verify
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy === o.id}
                          onClick={() => run(o.id, () => setOrganizerVerification(o.id, "suspended"), "Organizer suspended")}>
                          <ShieldOff className="h-4 w-4 mr-1" />Suspend
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {organizers.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      No organizers yet. Start by inviting one.
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* INVITATIONS */}
          <TabsContent value="invitations" className="space-y-4 pt-5">
            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Invitee</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Sent</th>
                    <th className="px-4 py-2 font-medium">Expires</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invites.map((i) => (
                    <tr key={i.id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{i.organizer_name}</div>
                        <div className="text-xs text-muted-foreground">{i.email}{i.city ? ` · ${i.city}` : ""}</div>
                      </td>
                      <td className="px-4 py-2"><Badge variant={i.status === "accepted" ? "default" : "secondary"}>{i.status}</Badge></td>
                      <td className="px-4 py-2">{fmt(i.created_at)}</td>
                      <td className="px-4 py-2">{fmt(i.expires_at)}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <Button size="sm" variant="ghost" onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/events/invite/${i.token}`);
                          toast.success("Invitation link copied");
                        }}><Copy className="h-4 w-4 mr-1" />Link</Button>
                        {["sent", "opened"].includes(i.status) && (
                          <Button size="sm" variant="ghost" disabled={busy === i.id}
                            onClick={() => run(i.id, () => revokeInvitation(i.id), "Invitation revoked")}>Revoke</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {invites.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No invitations sent yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* FEATURED */}
          <TabsContent value="featured" className="space-y-4 pt-5">
            <p className="text-sm text-muted-foreground">
              Featured placement is an editorial tool only — there is no paid checkout for events yet.
              Windows expire on their own; expired rows stop being promoted immediately.
            </p>
            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Event</th>
                    <th className="px-4 py-2 font-medium">Window</th>
                    <th className="px-4 py-2 font-medium">State</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {featured.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{f.title}</div>
                        <div className="text-xs text-muted-foreground">{f.city ?? "—"} · starts {fmt(f.starts_at)}</div>
                      </td>
                      <td className="px-4 py-2 text-xs">{fmt(f.featured_from)} → {fmt(f.featured_until)}</td>
                      <td className="px-4 py-2">
                        <Badge variant={f.window_state === "active" ? "default" : "secondary"}>{f.window_state}</Badge>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Button size="sm" variant="ghost" disabled={busy === f.id}
                          onClick={() => run(f.id, () => clearFeatured(f.id), "Featured placement removed")}>Remove</Button>
                      </td>
                    </tr>
                  ))}
                  {featured.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      Nothing is featured. Feature a live event from the Performance tab.
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* PERFORMANCE */}
          <TabsContent value="performance" className="space-y-4 pt-5">
            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Event</th>
                    <th className="px-4 py-2 font-medium">Organizer</th>
                    <th className="px-4 py-2 font-medium">Impressions</th>
                    <th className="px-4 py-2 font-medium">Detail views</th>
                    <th className="px-4 py-2 font-medium">Registration clicks</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {performance.map((p) => (
                    <tr key={p.event_id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{p.title}</div>
                        <div className="text-xs text-muted-foreground">{p.city ?? "—"} · {fmt(p.starts_at)}</div>
                      </td>
                      <td className="px-4 py-2">{p.organizer_name ?? "—"}</td>
                      <td className="px-4 py-2">{p.impressions}</td>
                      <td className="px-4 py-2">{p.detail_views}</td>
                      <td className="px-4 py-2">{p.registration_clicks}</td>
                      <td className="px-4 py-2 text-right">
                        <Button size="sm" variant="ghost" onClick={() => {
                          setFeatureFor(p);
                          setFeatureForm({ from: "", until: "", note: "" });
                        }}><Flame className="h-4 w-4 mr-1" />Feature</Button>
                      </td>
                    </tr>
                  ))}
                  {performance.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      No published events with measured activity yet.
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* NOTIFICATIONS */}
          <TabsContent value="notifications" className="space-y-4 pt-5">
            {!overview.email.delivery_enabled && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
                <div className="font-medium flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Email delivery is not connected</div>
                <p className="mt-1 text-muted-foreground">
                  {overview.email.reason ?? "No sending domain is configured."} Messages are held as
                  <strong> blocked</strong> instead of pretending to send, and retry stays disabled until a
                  sending domain is connected. Contact these organizers manually in the meantime — invitation
                  links can be copied from the Invitations tab.
                </p>
              </div>
            )}

            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Message</th>
                    <th className="px-4 py-2 font-medium">Recipient</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Attempts</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {notifications.map((n) => (
                    <tr key={n.id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{n.subject}</div>
                        <div className="text-xs text-muted-foreground">{n.kind} · {fmt(n.created_at)}{n.last_error ? ` · ${n.last_error}` : ""}</div>
                      </td>
                      <td className="px-4 py-2">{n.recipient}</td>
                      <td className="px-4 py-2">
                        <Badge variant={n.status === "sent" ? "default" : n.status === "pending" ? "secondary" : "destructive"}>{n.status}</Badge>
                      </td>
                      <td className="px-4 py-2">{n.attempts}</td>
                      <td className="px-4 py-2 text-right">
                        {["failed", "blocked"].includes(n.status) && (
                          <Button size="sm" variant="ghost"
                            disabled={busy === n.id || !overview.email.delivery_enabled}
                            title={overview.email.delivery_enabled ? undefined : "Connect a sending domain first"}
                            onClick={() => run(n.id, () => retryNotification(n.id), "Queued for another attempt")}>Retry</Button>
                        )}
                      </td>

                    </tr>
                  ))}
                  {notifications.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No organizer emails queued yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* PROMOTIONS */}
          <TabsContent value="promotions" className="space-y-4 pt-5">
            <div className="rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Request</th>
                    <th className="px-4 py-2 font-medium">Contact</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {promos.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2">
                        <div className="font-medium">{p.event_title ?? p.package_interest ?? "General enquiry"}</div>
                        <div className="text-xs text-muted-foreground">{p.notes ?? "No notes"} · {fmt(p.created_at)}</div>
                      </td>
                      <td className="px-4 py-2">{p.contact_email ?? p.organizer_name ?? "—"}</td>
                      <td className="px-4 py-2"><Badge variant="secondary">{p.status}</Badge></td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <Button size="sm" variant="ghost" disabled={busy === p.id}
                          onClick={() => run(p.id, () => setPromotionStatus(p.id, "contacted"), "Marked as contacted")}>Contacted</Button>
                        <Button size="sm" variant="ghost" disabled={busy === p.id}
                          onClick={() => run(p.id, () => setPromotionStatus(p.id, "declined"), "Marked as declined")}>Decline</Button>
                      </td>
                    </tr>
                  ))}
                  {promos.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No promotion enquiries yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Invite dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite an organizer</DialogTitle>
            <DialogDescription>
              We create an invitation link and queue an email. You can copy the link and send it yourself too.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Organizer name</Label><Input value={inviteForm.organizer_name} onChange={(e) => setInviteForm({ ...inviteForm, organizer_name: e.target.value })} /></div>
            <div><Label>Email</Label><Input type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={inviteForm.city} onChange={(e) => setInviteForm({ ...inviteForm, city: e.target.value })} /></div>
              <div><Label>State</Label><Input value={inviteForm.state} onChange={(e) => setInviteForm({ ...inviteForm, state: e.target.value })} /></div>
            </div>
            <div><Label>Note</Label><Textarea rows={2} value={inviteForm.note} onChange={(e) => setInviteForm({ ...inviteForm, note: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button disabled={busy === "invite"} onClick={async () => {
              setBusy("invite");
              try {
                const inv = await inviteOrganizer(inviteForm);
                await navigator.clipboard.writeText(`${window.location.origin}/events/invite/${inv.token}`);
                toast.success("Invitation created", { description: "Link copied to your clipboard." });
                setInviteOpen(false);
                setInviteForm({ email: "", organizer_name: "", city: "", state: "", note: "" });
                await load();
              } catch (e) { toast.error(eventErrorMessage(e)); }
              setBusy(null);
            }}><Mail className="h-4 w-4 mr-1.5" />Create invitation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Staff-assisted create */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add an event for an organizer</DialogTitle>
            <DialogDescription>
              Saved as a draft attributed to you. It still needs review, and the organizer can confirm it as theirs.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} /></div>
            <div><Label>Starts at</Label><Input type="datetime-local" value={createForm.starts_at} onChange={(e) => setCreateForm({ ...createForm, starts_at: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={createForm.city} onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })} /></div>
              <div><Label>State</Label><Input value={createForm.state} onChange={(e) => setCreateForm({ ...createForm, state: e.target.value })} /></div>
            </div>
            <div><Label>Venue / location</Label><Input value={createForm.location} onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Organizer name</Label><Input value={createForm.organizer_name} onChange={(e) => setCreateForm({ ...createForm, organizer_name: e.target.value })} /></div>
              <div><Label>Organizer email</Label><Input type="email" value={createForm.organizer_email} onChange={(e) => setCreateForm({ ...createForm, organizer_email: e.target.value })} /></div>
            </div>
            <div><Label>Event link</Label><Input value={createForm.external_url} onChange={(e) => setCreateForm({ ...createForm, external_url: e.target.value })} /></div>
            <div><Label>Description</Label><Textarea rows={3} value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button disabled={busy === "create"} onClick={async () => {
              setBusy("create");
              try {
                await staffCreateEvent({
                  ...createForm,
                  starts_at: createForm.starts_at ? new Date(createForm.starts_at).toISOString() : null,
                });
                toast.success("Draft created", { description: "Send it through review when the details are complete." });
                setCreateOpen(false);
                await load();
              } catch (e) { toast.error(eventErrorMessage(e)); }
              setBusy(null);
            }}>Create draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feature dialog */}
      <Dialog open={!!featureFor} onOpenChange={(o) => !o && setFeatureFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Feature this event</DialogTitle>
            <DialogDescription>
              Leave the dates empty to feature from now until the event starts. Placement ends automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Starts</Label><Input type="datetime-local" value={featureForm.from} onChange={(e) => setFeatureForm({ ...featureForm, from: e.target.value })} /></div>
            <div><Label>Ends</Label><Input type="datetime-local" value={featureForm.until} onChange={(e) => setFeatureForm({ ...featureForm, until: e.target.value })} /></div>
            <div><Label>Internal note</Label><Input value={featureForm.note} onChange={(e) => setFeatureForm({ ...featureForm, note: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeatureFor(null)}>Cancel</Button>
            <Button disabled={busy === "feature"} onClick={async () => {
              if (!featureFor) return;
              const id = "event_id" in featureFor ? featureFor.event_id : featureFor.id;
              setBusy("feature");
              try {
                await setFeatured(
                  id,
                  featureForm.from ? new Date(featureForm.from).toISOString() : null,
                  featureForm.until ? new Date(featureForm.until).toISOString() : null,
                  featureForm.note,
                );
                toast.success("Featured placement scheduled");
                setFeatureFor(null);
                await load();
              } catch (e) { toast.error(eventErrorMessage(e)); }
              setBusy(null);
            }}><CheckCircle2 className="h-4 w-4 mr-1.5" />Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
      <MobileNav />
    </div>
  );
}
