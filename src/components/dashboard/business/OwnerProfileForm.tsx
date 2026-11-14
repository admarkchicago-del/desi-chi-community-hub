import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Info } from "lucide-react";
import OwnerSaveBar from "./OwnerSaveBar";
import { saveOwnerBusiness, friendlyError, type SaveState } from "@/lib/directory/ownerSave";
import { addressChanged, normalizeUrl, validateProfile } from "@/lib/directory/ownerPortal";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";

const SOCIAL_KEYS = ["facebook", "instagram", "tiktok", "youtube", "linkedin"] as const;
const LINK_KEYS = ["menu", "order_online", "reservations", "booking", "tickets"] as const;
const LINK_LABELS: Record<string, string> = {
  menu: "Menu",
  order_online: "Online ordering",
  reservations: "Reservations",
  booking: "Booking",
  tickets: "Tickets",
  whatsapp: "WhatsApp",
};

function buildForm(b: OwnerBusiness) {
  const s = (b.social_links && typeof b.social_links === "object" ? b.social_links : {}) as Record<string, string>;
  return {
    name: b.name ?? "",
    description: b.description ?? "",
    phone: b.phone ?? "",
    email: b.email ?? "",
    website: b.website ?? "",
    address: b.address ?? "",
    city: b.city ?? "",
    state: b.state ?? "",
    zip: b.zip ?? "",
    neighborhood: b.neighborhood ?? "",
    price_range: b.price_range ?? "",
    whatsapp: s.whatsapp ?? "",
    ...Object.fromEntries(SOCIAL_KEYS.map((k) => [k, s[k] ?? ""])),
    ...Object.fromEntries(LINK_KEYS.map((k) => [k, s[k] ?? ""])),
  } as Record<string, string>;
}

export default function OwnerProfileForm({
  business,
  onSaved,
}: {
  business: OwnerBusiness;
  onSaved: (row: any) => void;
}) {
  const initial = useMemo(() => buildForm(business), [business]);
  const [form, setForm] = useState<Record<string, string>>(initial);
  const [state, setState] = useState<SaveState>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (state === "saving") return; // prevents duplicate requests
    const { ok, errors: errs } = validateProfile(form);
    setErrors(errs);
    if (!ok) {
      setState("error");
      setSaveError("Please fix the highlighted fields.");
      return;
    }
    setState("saving");
    setSaveError(null);

    const social: Record<string, string> = {
      ...(business.social_links && typeof business.social_links === "object" ? business.social_links : {}),
    };
    for (const k of [...SOCIAL_KEYS, ...LINK_KEYS]) {
      const v = normalizeUrl(form[k] || "");
      if (v) social[k] = v; else delete social[k];
    }
    if (form.whatsapp.trim()) social.whatsapp = form.whatsapp.trim(); else delete social.whatsapp;

    const patch: Record<string, any> = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      website: normalizeUrl(form.website) || null,
      address: form.address.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim() || null,
      zip: form.zip.trim() || null,
      neighborhood: form.neighborhood.trim() || null,
      price_range: form.price_range.trim() || null,
      social_links: social,
    };

    // Address change invalidates existing coordinates — server/admin geocoding refreshes them.
    if (addressChanged(business, patch)) {
      patch.geocode_status = "pending";
      patch.latitude = null;
      patch.longitude = null;
      patch.formatted_address = null;
    }

    const { data, error } = await saveOwnerBusiness(business.id, patch);
    if (error || !data) {
      setState("error");
      setSaveError(friendlyError(error));
      toast.error(friendlyError(error));
      return;
    }
    onSaved(data);
    setState("saved");
    toast.success("Business profile saved");
  };


  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">General</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="name" label="Business name" error={errors.name} className="sm:col-span-2">
            <Input id="name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} />
          </Field>
          <Field id="description" label="Description" error={errors.description} hint={`${form.description.length}/4000`} className="sm:col-span-2">
            <Textarea id="description" rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} />
          </Field>
          <Field id="price_range" label="Price range" hint="e.g. $, $$, $$$">
            <Input id="price_range" value={form.price_range} onChange={(e) => set("price_range", e.target.value)} maxLength={10} />
          </Field>
          <div className="flex items-end">
            <div className="text-xs text-muted-foreground flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              Category is managed by Desi Herald. Current: <Badge variant="secondary" className="ml-1">{business.category}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Contact</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="phone" label="Public phone" error={errors.phone}>
            <Input id="phone" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field id="email" label="Public email" error={errors.email}>
            <Input id="email" inputMode="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field id="website" label="Website" error={errors.website}>
            <Input id="website" inputMode="url" placeholder="https://" value={form.website} onChange={(e) => set("website", e.target.value)} />
          </Field>
          <Field id="whatsapp" label="WhatsApp number">
            <Input id="whatsapp" inputMode="tel" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Address</CardTitle>
          <p className="text-xs text-muted-foreground">
            Changing the address clears the map pin. Desi Herald re-verifies coordinates after review.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="address" label="Street address" className="sm:col-span-2">
            <Input id="address" value={form.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <Field id="city" label="City"><Input id="city" value={form.city} onChange={(e) => set("city", e.target.value)} /></Field>
          <Field id="neighborhood" label="Neighborhood"><Input id="neighborhood" value={form.neighborhood} onChange={(e) => set("neighborhood", e.target.value)} /></Field>
          <Field id="state" label="State"><Input id="state" value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={40} /></Field>
          <Field id="zip" label="ZIP" error={errors.zip}><Input id="zip" inputMode="numeric" value={form.zip} onChange={(e) => set("zip", e.target.value)} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Social profiles</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_KEYS.map((k) => (
            <Field key={k} id={k} label={k[0].toUpperCase() + k.slice(1)} error={errors[k]}>
              <Input id={k} inputMode="url" placeholder="https://" value={form[k]} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Business links</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {LINK_KEYS.map((k) => (
            <Field key={k} id={k} label={LINK_LABELS[k]} error={errors[k]}>
              <Input id={k} inputMode="url" placeholder="https://" value={form[k]} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
        </CardContent>
      </Card>

      <OwnerSaveBar
        state={state}
        dirty={dirty}
        errorText={saveError}
        onSave={handleSave}
        onReset={() => { setForm(initial); setErrors({}); setState("idle"); }}
      />
    </div>
  );
}

function Field({
  id, label, error, hint, className, children,
}: { id: string; label: string; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <div className="mt-1">{children}</div>
      {error ? <p className="text-xs text-destructive mt-1">{error}</p> : hint ? <p className="text-xs text-muted-foreground mt-1">{hint}</p> : null}
    </div>
  );
}
