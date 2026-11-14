import { useState } from "react";
import { MessageSquare, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { createInquiry, INQUIRY_TYPE_LABELS, type InquiryType } from "@/lib/marketplace/inquiries";
import { trackMarketplace } from "@/lib/analytics/marketplaceTrack";


export default function InquiryDialog({
  listingId,
  listingTitle,
  disabled,
}: {
  listingId: string;
  listingTitle?: string;
  disabled?: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(user?.user_metadata?.full_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<InquiryType>("general");
  const [message, setMessage] = useState(
    listingTitle ? `Hi, I'm interested in "${listingTitle}". Is it still available?` : "",
  );

  const submit = async () => {
    setBusy(true);
    const res = await createInquiry({ listingId, name, email, phone, message, inquiryType: type });
    setBusy(false);
    if (!res.ok) {
      // During a controlled pilot the server can require an account before
      // any seller is contacted — send the buyer somewhere useful, not a dead end.
      if ((res as any).code === "auth_required") {
        toast.error(res.error, {
          action: {
            label: "Sign in",
            onClick: () => {
              window.location.href = `/auth?redirect=${encodeURIComponent(window.location.pathname)}`;
            },
          },
        });
        return;
      }
      toast.error(res.error);
      return;
    }
    setSent(true);
    toast.success("Message sent to the seller.");
  };


  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) {
          // M7: intent to contact. Completed inquiries are counted from the
          // inquiry records themselves, so this never double-counts.
          trackMarketplace({
            type: "marketplace_inquiry_started",
            listing_id: listingId,
            surface: "listing_detail",
          });
        }
        if (!v) setSent(false);
      }}
    >

      <DialogTrigger asChild>
        <Button className="w-full" disabled={disabled}>
          <MessageSquare className="h-4 w-4" /> Message Seller
        </Button>
      </DialogTrigger>
      <DialogContent>
        {sent ? (
          <div className="py-4 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-full bg-success/10 grid place-items-center">
              <Send className="h-5 w-5 text-success" />
            </div>
            <DialogTitle>Your message is on its way</DialogTitle>
            <DialogDescription>
              The seller has been notified and can reply to {email}. Sellers usually respond within a day.
            </DialogDescription>
            <Button variant="outline" onClick={() => setOpen(false)}>Close</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Message the seller</DialogTitle>
              <DialogDescription>
                Your details are shared only with this seller so they can reply to you.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="inq-name">Your name</Label>
                  <Input id="inq-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="inq-email">Email</Label>
                  <Input id="inq-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className="mt-1" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="inq-phone">Phone (optional)</Label>
                  <Input id="inq-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={32} className="mt-1" />
                </div>
                <div>
                  <Label>What is this about?</Label>
                  <Select value={type} onValueChange={(v) => setType(v as InquiryType)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(INQUIRY_TYPE_LABELS) as InquiryType[]).map((k) => (
                        <SelectItem key={k} value={k}>{INQUIRY_TYPE_LABELS[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="inq-msg">Message</Label>
                <Textarea id="inq-msg" rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1" />
                <p className="text-xs text-muted-foreground mt-1">{message.length}/2000 · never share OTPs or bank details.</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send message
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
