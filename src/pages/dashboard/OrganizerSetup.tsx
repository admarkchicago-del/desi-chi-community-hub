import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Building2, Plus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useMyOrganizers, upsertOrganizer } from "@/hooks/useOrganizer";
import { eventErrorMessage } from "@/lib/events/workflow";

/**
 * Organizer identity workspace.
 * A DesiHerald account may hold several organizer identities: one personal
 * profile plus one per business the user actually owns.
 */
export default function OrganizerSetup() {
  const { organizers, businesses, loading, error, refetch } = useMyOrganizers();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = params.get("next");

  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", bio: "", email: "", phone: "", website: "" });

  const current = useMemo(() => organizers.find((o) => o.id === editing) ?? null, [organizers, editing]);

  useEffect(() => {
    if (current) {
      setForm({
        name: current.name ?? "",
        bio: current.bio ?? "",
        email: current.email ?? "",
        phone: current.phone ?? "",
        website: current.website ?? "",
      });
    }
  }, [current]);

  const save = async (businessId?: string | null) => {
    setSaving(true);
    try {
      const id = await upsertOrganizer({
        organizer_id: editing,
        business_id: businessId ?? null,
        name: form.name.trim(),
        bio: form.bio.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
      });
      toast.success(editing ? "Organizer profile updated" : "Organizer profile created");
      setEditing(null);
      setCreating(false);
      setForm({ name: "", bio: "", email: "", phone: "", website: "" });
      await refetch();
      if (returnTo && !editing) navigate(`${returnTo}${returnTo.includes("?") ? "&" : "?"}organizer=${id}`);
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const linkBusiness = async (bizId: string, name: string) => {
    setSaving(true);
    try {
      await upsertOrganizer({ business_id: bizId, name });
      toast.success(`${name} can now publish events`);
      await refetch();
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const showForm = creating || !!editing;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Organizer profile</h1>
          <p className="text-sm text-muted-foreground">
            Your public identity on events. Contact details stay private — only your name, bio and links are shown.
          </p>
        </div>
        {!showForm && (
          <Button onClick={() => { setCreating(true); setEditing(null); }}>
            <Plus className="h-4 w-4 mr-1.5" />New organizer
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      )}

      {showForm && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold">{editing ? "Edit organizer" : "New organizer profile"}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="org-name">Organizer name *</Label>
                <Input id="org-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Chicago Tamil Sangam" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="org-bio">About (public)</Label>
                <Textarea id="org-bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="org-email">Contact email (private)</Label>
                <Input id="org-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="org-phone">Contact phone (private)</Label>
                <Input id="org-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="org-website">Website or social link</Label>
                <Input id="org-website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => save(current?.business_id)} disabled={saving || !form.name.trim()}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create organizer"}
              </Button>
              <Button variant="ghost" onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : organizers.length === 0 && !showForm ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <User className="h-8 w-8 mx-auto text-muted-foreground" />
            <h3 className="font-semibold">You don't have an organizer profile yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Create one to submit events. You can publish as yourself, or as a business you own.
            </p>
            <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4 mr-1.5" />Create organizer profile</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {organizers.map((o) => (
            <Card key={o.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 flex-wrap">
                  {o.source === "business" ? <Building2 className="h-4 w-4 text-muted-foreground" /> : <User className="h-4 w-4 text-muted-foreground" />}
                  <span className="font-semibold">{o.name}</span>
                  {o.verified && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Verified organizer" />}
                </div>
                {o.business_name && <div className="text-xs text-muted-foreground mt-1">Publishing for {o.business_name}</div>}
                <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{o.bio || "No public bio yet."}</p>
                <div className="text-xs text-muted-foreground mt-2">{o.event_count} event{o.event_count === 1 ? "" : "s"} · /organizer/{o.slug}</div>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" onClick={() => { setEditing(o.id); setCreating(false); }}>Edit</Button>
                  <Button size="sm" variant="ghost" asChild><Link to={`/events/submit?organizer=${o.id}`}>Create event</Link></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {businesses.some((b) => !b.already_linked) && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <h2 className="font-semibold">Publish as one of your businesses</h2>
            <p className="text-sm text-muted-foreground">These are businesses you own on DesiHerald.</p>
            <div className="space-y-2">
              {businesses.filter((b) => !b.already_linked).map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{b.name}</div>
                    <div className="text-xs text-muted-foreground">{[b.city, b.state].filter(Boolean).join(", ")}</div>
                  </div>
                  <Button size="sm" variant="outline" disabled={saving} onClick={() => linkBusiness(b.id, b.name)}>
                    Enable events
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
