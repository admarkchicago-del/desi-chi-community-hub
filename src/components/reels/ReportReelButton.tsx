import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Flag, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const REASONS = [
  { value: "inappropriate", label: "Inappropriate or unsafe content" },
  { value: "harassment", label: "Harassment or hate" },
  { value: "misleading", label: "Misleading or spam" },
  { value: "copyright", label: "Copyright or ownership issue" },
  { value: "other", label: "Something else" },
];

/**
 * Viewer-facing report control. Writes through `reels_report_submit`, which
 * enforces sign-in, one report per person per reel, and a rate limit — the
 * client never touches `reel_reports` directly.
 */
const ReportReelButton = ({ reelId, className = "" }: { reelId: string; className?: string }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("inappropriate");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("reels_report_submit", {
        _reel_id: reelId, _reason: reason, _details: details.trim() || null,
      } as never);
      if (error) throw error;
      toast({ title: "Thanks for the report", description: "Our team will take a look." });
      setOpen(false); setDetails("");
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? "";
      toast({
        title: "Couldn't send report",
        description: /already reported/i.test(msg)
          ? "You've already reported this reel."
          : /too many/i.test(msg)
            ? "You've sent several reports recently. Please try again later."
            : msg || "Please try again.",
        variant: "destructive",
      });
    } finally { setBusy(false); }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (user ? setOpen(true) : navigate("/auth"))}
        className={`h-10 w-10 grid place-items-center rounded-full bg-black/50 backdrop-blur text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${className}`}
        aria-label="Report this reel"
      >
        <Flag className="h-4 w-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this reel</DialogTitle>
            <DialogDescription>
              Reports go to the DesiHerald moderation team. The creator isn't told who reported them.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <RadioGroup value={reason} onValueChange={setReason} className="space-y-2">
              {REASONS.map((r) => (
                <div key={r.value} className="flex items-center gap-2">
                  <RadioGroupItem value={r.value} id={`reason-${r.value}`} />
                  <Label htmlFor={`reason-${r.value}`} className="font-normal">{r.label}</Label>
                </div>
              ))}
            </RadioGroup>
            <Textarea
              placeholder="Add any detail that helps us review this (optional)"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={1000}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={submit} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Send report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ReportReelButton;
