import MediaUploadField from "@/components/media/MediaUploadField";
import { attachMedia } from "@/lib/media/client";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, Info, Loader2, Save, Send } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { EVENT_CATEGORIES } from "@/data/eventsMockData";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMyOrganizers } from "@/hooks/useOrganizer";
import { duplicateCandidates, type DuplicateCandidate } from "@/lib/events/activation";
import {
  completeness,
  eventErrorMessage,
  missingRequirements,
  stateMeta,
  submitEventForReview,
  toneClass,
} from "@/lib/events/workflow";


const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

interface Draft {
  title: string;
  description: string;
  description_long: string;
  category: string;
  tags: string;
  cover_image: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  location: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  is_virtual: boolean;
  is_hybrid: boolean;
  virtual_url: string;
  external_url: string;
  organizer_id: string;
}

const EMPTY: Draft = {
  title: "", description: "", description_long: "", category: "community", tags: "", cover_image: "",
  starts_at: "", ends_at: "", timezone: "America/Chicago", location: "", address: "", city: "",
  state: "IL", zip: "", is_virtual: false, is_hybrid: false, virtual_url: "", external_url: "", organizer_id: "",
};

/**
 * E2 — event creation & editing.
 * Saving a draft and submitting for review are two distinct, server-verified
 * steps. Success is only reported when the database confirms the write.
 */
const EventSubmit = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const eventId = params.get("id");
  const { organizers, loading: orgLoading } = useMyOrganizers();

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [record, setRecord] = useState<any | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(!!eventId);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [dupeAcknowledged, setDupeAcknowledged] = useState(false);


  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // Default organizer selection
  useEffect(() => {
    if (draft.organizer_id || organizers.length === 0) return;
    const preferred = params.get("organizer");
    const pick = organizers.find((o) => o.id === preferred) ?? organizers[0];
    set("organizer_id", pick.id);
  }, [organizers]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load an existing event for editing (RLS decides visibility).
  useEffect(() => {
    if (!eventId || !user) return;
    let active = true;
    (async () => {
      setLoadingEvent(true);
      setLoadError(null);
      const { data, error } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
      if (!active) return;
      if (error) {
        setLoadError(eventErrorMessage(error));
      } else if (!data) {
        setLoadError("We couldn't find that event, or you don't manage it.");
      } else {
        setRecord(data);
        setDraft({
          title: data.title ?? "",
          description: data.description ?? "",
          description_long: (data as any).description_long ?? "",
          category: (data.category as string) ?? "community",
          tags: (data.tags ?? []).join(", "),
          cover_image: data.cover_image ?? "",
          starts_at: toLocalInput(data.starts_at),
          ends_at: toLocalInput(data.ends_at),
          timezone: data.timezone ?? "America/Chicago",
          location: data.location ?? "",
          address: (data as any).address ?? "",
          city: data.city ?? "",
          state: data.state ?? "IL",
          zip: (data as any).zip ?? "",
          is_virtual: !!data.is_virtual,
          is_hybrid: !!data.is_hybrid,
          virtual_url: data.virtual_url ?? "",
          external_url: (data as any).external_url ?? "",
          organizer_id: (data as any).organizer_id ?? "",
        });
      }
      setLoadingEvent(false);
    })();
    return () => { active = false; };
  }, [eventId, user]);

  const missing = useMemo(
    () =>
      missingRequirements({
        title: draft.title,
        description: draft.description,
        starts_at: draft.starts_at || null,
        ends_at: draft.ends_at || null,
        category: draft.category,
        organizer_id: draft.organizer_id || null,
        is_virtual: draft.is_virtual,
        is_hybrid: draft.is_hybrid,
        virtual_url: draft.virtual_url,
        location: draft.location,
        city: draft.city,
      }),
    [draft],
  );
  const percent = completeness({ ...draft, starts_at: draft.starts_at || null, organizer_id: draft.organizer_id || null });

  const payload = () => ({
    title: draft.title.trim(),
    description: draft.description.trim(),
    description_long: draft.description_long.trim() || null,
    category: draft.category as any,
    tags: draft.tags.split(",").map((t) => t.trim()).filter(Boolean),
    cover_image: draft.cover_image.trim() || null,
    starts_at: draft.starts_at ? new Date(draft.starts_at).toISOString() : null,
    ends_at: draft.ends_at ? new Date(draft.ends_at).toISOString() : null,
    timezone: draft.timezone || "America/Chicago",
    location: draft.location.trim(),
    address: draft.address.trim() || null,
    city: draft.city.trim(),
    state: draft.state.trim() || "IL",
    zip: draft.zip.trim() || null,
    is_virtual: draft.is_virtual,
    is_hybrid: draft.is_hybrid,
    virtual_url: draft.virtual_url.trim() || null,
    external_url: draft.external_url.trim() || null,
    organizer_id: draft.organizer_id || null,
    is_free: true,
  });

  // The public URL slug is generated server-side (events_set_slug trigger) so it is
  // always unique and can never be spoofed by the client.


  /** Persists the draft and returns the event id, or null when the write failed. */
  const persist = async (): Promise<string | null> => {
    if (!draft.title.trim()) {
      toast.error("Add an event title before saving");
      return null;
    }
    if (!draft.organizer_id) {
      toast.error("Choose an organizer profile first");
      return null;
    }
    try {
      if (record?.id) {
        const { data, error } = await supabase
          .from("events").update(payload() as any).eq("id", record.id).select("*").maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("The event could not be saved.");
        setRecord(data);
        return data.id;
      }
      const { data, error } = await supabase
        .from("events")
        .insert({ ...payload() } as any)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data?.id) throw new Error("No event was created.");
      if (data.submitter_id !== user!.id) throw new Error("The saved event is not owned by your account.");
      await attachMedia(draft.cover_image,data.id);
      setRecord(data);
      navigate(`/events/submit?id=${data.id}`, { replace: true });
      return data.id;
    } catch (err) {
      toast.error(eventErrorMessage(err));
      return null;
    }
  };

  const onSaveDraft = async () => {
    setSaving(true);
    const id = await persist();
    setSaving(false);
    if (id) toast.success("Draft saved", { description: "Only you can see it until it's approved." });
  };

  /** Looks for events that already exist so organizers don't post the same thing twice. */
  const checkDuplicates = async (excludeId?: string | null) => {
    if (!draft.title.trim()) return [];
    try {
      const rows = await duplicateCandidates(
        draft.title.trim(),
        draft.starts_at ? new Date(draft.starts_at).toISOString() : null,
        draft.city.trim() || null,
        excludeId ?? record?.id ?? null,
      );
      setDuplicates(rows);
      return rows;
    } catch {
      return [];
    }
  };

  // Live duplicate hints while the organizer types the title / date / city.
  useEffect(() => {
    if (!user || draft.title.trim().length < 4) { setDuplicates([]); return; }
    const t = setTimeout(() => { void checkDuplicates(); }, 600);
    return () => clearTimeout(t);
  }, [draft.title, draft.starts_at, draft.city, user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDupeAcknowledged(false); }, [duplicates.length]);



  const onSubmit = async () => {
    if (missing.length) {
      toast.error("A few details are still missing", { description: missing.join(" · ") });
      return;
    }
    setSubmitting(true);
    const dupes = await checkDuplicates();
    if (dupes.length && !dupeAcknowledged) {
      setSubmitting(false);
      toast.warning("This looks like an event we already have", {
        description: "Check the matches above, then confirm it's a different event.",
      });
      return;
    }
    const id = await persist();
    if (!id) { setSubmitting(false); return; }
    try {
      const result = await submitEventForReview(id);
      toast.success("Submitted for review", {
        description: `Status: ${stateMeta(result.moderation_status).label}. We review within 24 hours.`,
      });
      navigate("/dashboard/events");
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };


  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header />
        <main className="container max-w-lg py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold">Sign in to submit an event</h1>
          <p className="text-muted-foreground">Events are tied to your organizer profile so you can manage them later.</p>
          <Button asChild size="lg"><Link to={`/auth?redirect=${encodeURIComponent("/events/submit")}`}>Sign in or create an account</Link></Button>
        </main>
        <Footer />
        <MobileNav />
      </div>
    );
  }

  const status = record?.moderation_status as string | undefined;
  const meta = stateMeta(status);
  const cancelled = !!record?.cancelled_at;

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-0">
      <Header />
      <section className="border-b border-border/60 bg-gradient-warm">
        <div className="container py-8 md:py-10">
          <Link to="/dashboard/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3">
            <ArrowLeft className="h-4 w-4" /> Back to my events
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl md:text-4xl font-bold tracking-tight">{record ? "Edit event" : "Create an event"}</h1>
            {record && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${toneClass(meta.tone)}`}>{meta.label}</span>}
          </div>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            {record ? meta.organizerHint : "Save a draft at any time. Submit when you're ready — our team reviews within 24 hours."}
          </p>
        </div>
      </section>

      <section className="py-8 md:py-12">
        <div className="container max-w-3xl space-y-6">
          {loadError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{loadError}</div>
          )}
          {record?.correction_notes && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
              <div className="font-semibold">Changes requested by our team</div>
              <p className="mt-1 text-muted-foreground">{record.correction_notes}</p>
            </div>
          )}
          {record?.rejection_reason && status === "rejected" && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <div className="font-semibold text-destructive">Not approved</div>
              <p className="mt-1 text-muted-foreground">{record.rejection_reason}</p>
            </div>
          )}
          {cancelled && (
            <div className="rounded-xl border bg-muted p-4 text-sm">
              This event was cancelled and can no longer be edited.
            </div>
          )}

          {/* Organizer */}
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <h2 className="text-lg font-bold">Organizer</h2>
            {orgLoading ? (
              <div className="h-10 rounded-md bg-muted animate-pulse" />
            ) : organizers.length === 0 ? (
              <div className="rounded-xl border border-dashed p-4 text-sm">
                <p className="text-muted-foreground">You need an organizer profile before you can publish events.</p>
                <Button asChild size="sm" className="mt-3">
                  <Link to={`/dashboard/events/organizer?next=${encodeURIComponent("/events/submit")}`}>Create organizer profile</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Publishing as *</Label>
                <Select value={draft.organizer_id} onValueChange={(v) => set("organizer_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Choose organizer" /></SelectTrigger>
                  <SelectContent>
                    {organizers.map((o) => (
                      <SelectItem key={o.id} value={o.id}>{o.name}{o.business_name ? ` — ${o.business_name}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Manage identities in <Link to="/dashboard/events/organizer" className="text-primary underline">organizer settings</Link>.
                </p>
              </div>
            )}
          </div>

          {/* Basics */}
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <h2 className="text-lg font-bold">Event basics</h2>
            <div className="space-y-1.5">
              <Label htmlFor="title">Event title *</Label>
              <Input id="title" value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Diwali Mela 2026" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Short description *</Label>
              <Textarea id="description" rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} placeholder="One or two sentences shown in listings (30+ characters)." />
              <p className="text-xs text-muted-foreground">{draft.description.trim().length}/30 characters minimum</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description_long">Full details</Label>
              <Textarea id="description_long" rows={6} value={draft.description_long} onChange={(e) => set("description_long", e.target.value)} placeholder="Schedule, performers, parking, what to bring…" />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <Select value={draft.category} onValueChange={(v) => set("category", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tags">Tags (comma separated)</Label>
                <Input id="tags" value={draft.tags} onChange={(e) => set("tags", e.target.value)} placeholder="diwali, family, fireworks" />
              </div>
            </div>
            <div className="space-y-1.5">
              <MediaUploadField label="Upload event poster" module="events" role="poster" recordId={record?.id} value={draft.cover_image} onChange={v=>set("cover_image",v)}/>
            </div>
          </div>

          {/* Date & Time */}
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <h2 className="text-lg font-bold">Date & time</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="starts_at">Start *</Label>
                <Input id="starts_at" type="datetime-local" value={draft.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ends_at">End</Label>
                <Input id="ends_at" type="datetime-local" value={draft.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timezone">Timezone</Label>
              <Input id="timezone" value={draft.timezone} onChange={(e) => set("timezone", e.target.value)} />
            </div>
          </div>

          {/* Location */}
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <h2 className="text-lg font-bold">Location</h2>
            <div className="flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2">
                <Switch checked={draft.is_virtual} onCheckedChange={(v) => set("is_virtual", v)} /> <span className="text-sm">Online event</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <Switch checked={draft.is_hybrid} onCheckedChange={(v) => set("is_hybrid", v)} /> <span className="text-sm">Hybrid event</span>
              </label>
            </div>
            {(!draft.is_virtual || draft.is_hybrid) && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="venue">Venue name *</Label>
                  <Input id="venue" value={draft.location} onChange={(e) => set("location", e.target.value)} placeholder="e.g. Schaumburg Convention Center" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="address">Street address</Label>
                  <Input id="address" value={draft.address} onChange={(e) => set("address", e.target.value)} />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="city">City *</Label>
                    <Input id="city" value={draft.city} onChange={(e) => set("city", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="state">State</Label>
                    <Input id="state" value={draft.state} onChange={(e) => set("state", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="zip">ZIP</Label>
                    <Input id="zip" value={draft.zip} onChange={(e) => set("zip", e.target.value)} />
                  </div>
                </div>
              </>
            )}
            {(draft.is_virtual || draft.is_hybrid) && (
              <div className="space-y-1.5">
                <Label htmlFor="virtual_url">Online access link *</Label>
                <Input id="virtual_url" value={draft.virtual_url} onChange={(e) => set("virtual_url", e.target.value)} placeholder="https://zoom.us/…" />
              </div>
            )}
          </div>

          {/* Registration */}
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <h2 className="text-lg font-bold">Registration</h2>
            <p className="text-sm text-muted-foreground inline-flex items-start gap-2">
              <Info className="h-4 w-4 mt-0.5 shrink-0" />
              DesiHerald ticketing isn't open yet. Point attendees to your own registration page and we'll show it as the
              official link on your event.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="external_url">Registration / RSVP link</Label>
              <Input id="external_url" value={draft.external_url} onChange={(e) => set("external_url", e.target.value)} placeholder="https://" />
            </div>
          </div>

          {/* Possible duplicates */}
          {duplicates.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 p-5 md:p-6">
              <h2 className="text-lg font-bold inline-flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" /> This might already be listed
              </h2>
              <p className="text-sm text-muted-foreground">
                We found {duplicates.length === 1 ? "an event" : "events"} that look similar. Posting the same event twice
                confuses attendees — check these first.
              </p>
              <ul className="space-y-2">
                {duplicates.map((d) => (
                  <li key={d.id} className="rounded-xl border border-border/60 bg-card p-3 text-sm">
                    <div className="font-medium">
                      {d.is_public ? (
                        <a className="hover:underline" href={`/events/${d.slug}`} target="_blank" rel="noreferrer">{d.title}</a>
                      ) : d.title}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {new Date(d.starts_at).toLocaleString()}
                      {d.city ? ` · ${d.city}` : ""}
                      {d.location ? ` · ${d.location}` : ""}
                      {d.organizer_name ? ` · ${d.organizer_name}` : ""}
                      {" · "}{d.reason}
                      {!d.is_public && " · not published yet"}
                    </div>
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={dupeAcknowledged}
                  onChange={(e) => setDupeAcknowledged(e.target.checked)} />
                <span>This is a different event — submit it anyway.</span>
              </label>
            </div>
          )}


          {/* Readiness */}
          <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-5 md:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Ready to submit?</h2>
              <span className="text-sm font-semibold">{percent}% complete</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
            </div>
            {missing.length === 0 ? (
              <p className="text-sm inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Everything we need is here.
              </p>
            ) : (
              <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-0.5">
                {missing.map((m) => <li key={m}>{m}</li>)}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Sticky actions */}
      <div className="sticky bottom-16 lg:bottom-0 z-30 border-t border-border/60 bg-background/95 backdrop-blur">
        <div className="container max-w-3xl py-3 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" size="lg" className="h-12 rounded-xl sm:flex-1" onClick={onSaveDraft} disabled={saving || submitting || cancelled || loadingEvent}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
            Save draft
          </Button>
          <Button variant="hero" size="lg" className="h-12 rounded-xl sm:flex-1" onClick={onSubmit} disabled={submitting || saving || cancelled || loadingEvent || organizers.length === 0}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Send className="h-4 w-4 mr-1.5" />}
            Submit for review
          </Button>
        </div>
      </div>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default EventSubmit;
