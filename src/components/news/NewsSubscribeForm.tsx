import { useState } from "react";
import { Loader2, Mail, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { subscribeToNews } from "@/lib/news/audience";
import { cn } from "@/lib/utils";

/**
 * DesiHerald News signup.
 *
 * The form never claims an email was sent unless the server confirms it was
 * accepted for delivery. Consent is explicit and is recorded with the source
 * surface so the audience can be audited later.
 */
export default function NewsSubscribeForm({
  source,
  variant = "card",
  heading = "Get DesiHerald News in your inbox",
  blurb = "Original reporting on South Asian America — sent only when there is something worth your time.",
  className,
}: {
  source: string;
  variant?: "card" | "inline" | "footer";
  heading?: string;
  blurb?: string;
  className?: string;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "warn" | "error"; message: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!consent) {
      setResult({ tone: "warn", message: "Please confirm you want to receive DesiHerald News emails." });
      return;
    }
    setBusy(true);
    setResult(null);
    const res = await subscribeToNews({ email: email.trim(), source, consent: true });
    setBusy(false);

    if (res.state === "error") {
      setResult({ tone: "error", message: res.message ?? "Something went wrong. Please try again." });
      return;
    }
    if (res.state === "active") {
      setResult({ tone: "ok", message: res.message ?? "You are already subscribed." });
      return;
    }
    if (res.state === "blocked" || res.state === "suppressed") {
      setResult({
        tone: "error",
        message: res.message ?? "We cannot send DesiHerald News to this address.",
      });
      return;
    }
    // pending_verification
    setResult({
      tone: res.email_sent === false ? "warn" : "ok",
      message:
        res.email_sent === false
          ? res.message ??
            "Your request is saved, but confirmation emails are paused right now. We will email you when sending resumes."
          : "Almost there — check your inbox and confirm your subscription.",
    });
    setEmail("");
    setConsent(false);
  };

  const done = result?.tone === "ok";

  return (
    <div
      className={cn(
        variant === "card" && "rounded-2xl border border-border bg-card p-6",
        variant === "footer" && "",
        className,
      )}
    >
      {variant !== "footer" && (
        <>
          <div className="flex items-center gap-2 text-primary">
            <Mail className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-widest">Newsletter</span>
          </div>
          <h2 className="mt-2 text-xl font-bold text-secondary">{heading}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">{blurb}</p>
        </>
      )}

      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="Email address"
            className={variant === "footer" ? "bg-white/10 border-white/20 placeholder:text-white/50" : ""}
          />
          <Button type="submit" disabled={busy} className="shrink-0">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
          </Button>
        </div>

        <label className="flex items-start gap-2 text-xs cursor-pointer">
          <Checkbox
            checked={consent}
            onCheckedChange={(v) => setConsent(v === true)}
            className="mt-0.5"
            aria-label="Consent to receive DesiHerald News emails"
          />
          <span className={variant === "footer" ? "opacity-70" : "text-muted-foreground"}>
            Yes, email me DesiHerald News. You can change your preferences or unsubscribe from any email.
          </span>
        </label>

        {result && (
          <p
            className={cn(
              "flex items-start gap-2 text-xs",
              result.tone === "ok" && "text-emerald-600",
              result.tone === "warn" && "text-amber-600",
              result.tone === "error" && "text-destructive",
            )}
            role="status"
          >
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            )}
            {result.message}
          </p>
        )}
      </form>
    </div>
  );
}
