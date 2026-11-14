import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Mail, MessageSquare, FileText, CalendarClock, Loader2, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { track, getAttribution, analyticsSessionId } from "@/lib/analytics/track";
import type { DirectorySurface } from "@/lib/analytics/events";

type LeadType = "contact" | "quote" | "consultation";
type Props = {
  businessId: string;
  businessName: string;
  defaultType?: LeadType;
  trigger?: React.ReactNode;
  /** Where this form was opened from — stored on the lead for attribution. */
  surface?: DirectorySurface;
  /** Search keyword that led here, when known. */
  searchQuery?: string | null;
};

const baseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  message: z.string().trim().min(5, "Please add a short message").max(2000),
});
const quoteSchema = baseSchema.extend({
  budget: z.string().trim().max(60).optional().or(z.literal("")),
});
const consultSchema = baseSchema.extend({
  preferred_date: z.string().trim().min(1, "Pick a preferred date"),
});

const LeadFormsDialog = ({
  businessId,
  businessName,
  defaultType = "contact",
  trigger,
  surface = "business_profile",
  searchQuery = null,
}: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<LeadType>(defaultType);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<LeadType | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>, type: LeadType) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload = {
      name: form.get("name"), email: form.get("email"),
      phone: form.get("phone")?.toString() || "",
      message: form.get("message"),
      budget: form.get("budget")?.toString() || "",
      preferred_date: form.get("preferred_date")?.toString() || "",
    };
    const schema = type === "quote" ? quoteSchema : type === "consultation" ? consultSchema : baseSchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    const attribution = getAttribution();
    setSubmitting(true);
    const { error } = await supabase.from("leads").insert({
      business_id: businessId,
      user_id: user?.id ?? null,
      type,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      message: parsed.data.message,
      budget: (parsed.data as { budget?: string }).budget || null,
      preferred_date: (parsed.data as { preferred_date?: string }).preferred_date || null,
      source_surface: surface,
      search_query: searchQuery,
      session_id: analyticsSessionId(),
      referrer_kind: attribution.referrer_kind,
      utm_source: attribution.utm_source,
      utm_medium: attribution.utm_medium,
      utm_campaign: attribution.utm_campaign,
    } as never);
    setSubmitting(false);
    if (error) toast.error(error.message);
    else {
      setSent(type);
      track({ type: "lead_submitted", business_id: businessId, surface, query: searchQuery, metadata: { lead_type: type } });
      toast.success("Request sent — the business will get back to you.");
    }
  };


  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setSent(null);
        else track({ type: "lead_form_opened", business_id: businessId, surface, query: searchQuery, metadata: { lead_type: tab } });
      }}
    >
      <DialogTrigger asChild>
        {trigger || <Button variant="hero" className="w-full"><Mail className="h-4 w-4" /> Contact business</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Get in touch with {businessName}</DialogTitle>
          <DialogDescription>Send a message, request a quote, or book a consultation.</DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="bg-success/10 border border-success/30 rounded-xl p-5 text-center">
            <CheckCircle2 className="h-8 w-8 text-success mx-auto" />
            <div className="mt-3 font-semibold text-secondary">Request sent</div>
            <p className="text-sm text-muted-foreground mt-1">The business has received your {sent}. Expect a reply soon.</p>
            <Button variant="outline" className="mt-4" onClick={() => setOpen(false)}>Close</Button>
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(v) => setTab(v as LeadType)}>
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="contact" className="gap-1.5"><MessageSquare className="h-3.5 w-3.5" /> Contact</TabsTrigger>
              <TabsTrigger value="quote" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> Quote</TabsTrigger>
              <TabsTrigger value="consultation" className="gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> Consult</TabsTrigger>
            </TabsList>

            <TabsContent value="contact">
              <form onSubmit={(e) => submit(e, "contact")} className="space-y-3 mt-4">
                <SharedFields />
                <FieldText id="message" label="Message" rows={4} required placeholder="What would you like to ask?" />
                <SubmitBtn submitting={submitting} label="Send message" />
              </form>
            </TabsContent>

            <TabsContent value="quote">
              <form onSubmit={(e) => submit(e, "quote")} className="space-y-3 mt-4">
                <SharedFields />
                <div>
                  <Label htmlFor="budget">Budget <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Input id="budget" name="budget" placeholder="e.g. $500–1000" maxLength={60} className="mt-1.5" />
                </div>
                <FieldText id="message" label="Project details" rows={4} required placeholder="Describe what you need quoted…" />
                <SubmitBtn submitting={submitting} label="Request quote" />
              </form>
            </TabsContent>

            <TabsContent value="consultation">
              <form onSubmit={(e) => submit(e, "consultation")} className="space-y-3 mt-4">
                <SharedFields />
                <div>
                  <Label htmlFor="preferred_date">Preferred date & time</Label>
                  <Input id="preferred_date" name="preferred_date" type="datetime-local" required className="mt-1.5" />
                </div>
                <FieldText id="message" label="What would you like to discuss?" rows={3} required placeholder="Tell the business what you'd like to cover…" />
                <SubmitBtn submitting={submitting} label="Book consultation" />
              </form>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};

const SharedFields = () => (
  <>
    <div className="grid grid-cols-2 gap-3">
      <div>
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" required maxLength={100} className="mt-1.5" />
      </div>
      <div>
        <Label htmlFor="phone">Phone <span className="text-muted-foreground font-normal">(optional)</span></Label>
        <Input id="phone" name="phone" type="tel" maxLength={30} className="mt-1.5" />
      </div>
    </div>
    <div>
      <Label htmlFor="email">Email</Label>
      <Input id="email" name="email" type="email" required maxLength={255} className="mt-1.5" />
    </div>
  </>
);

const FieldText = ({ id, label, rows, required, placeholder }: { id: string; label: string; rows: number; required?: boolean; placeholder?: string }) => (
  <div>
    <Label htmlFor={id}>{label}</Label>
    <Textarea id={id} name={id} rows={rows} required={required} maxLength={2000} placeholder={placeholder} className="mt-1.5" />
  </div>
);

const SubmitBtn = ({ submitting, label }: { submitting: boolean; label: string }) => (
  <Button type="submit" variant="hero" className="w-full" disabled={submitting}>
    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {label}
  </Button>
);

export default LeadFormsDialog;
