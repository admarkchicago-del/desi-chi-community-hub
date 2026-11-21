// TEMPORARY STAGING-ONLY. No automatic RPCs or role changes.
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { approvalGate, APPROVAL_PENDING_KEY, runApprovalReplayProbe, type ApprovalClient, type ApprovalReport } from "@/lib/staging/approvalReplayProbe";

export default function ApprovalReplayProbe() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ApprovalReport | null>(null);
  const [review, setReview] = useState(() => sessionStorage.getItem(APPROVAL_PENDING_KEY) === "1");
  const running = useRef(false);
  const generation = useRef(0);
  const gate = approvalGate(user?.id);
  useEffect(() => {
    generation.current += 1;
    setReport(null);
    setBusy(false);
    return () => { generation.current += 1; };
  }, [user?.id]);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
        generation.current += 1;
        setReport(null);
        setBusy(false);
        setReview(sessionStorage.getItem(APPROVAL_PENDING_KEY) === "1");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const run = async (mode: "stale" | "positive") => {
    if (gate || running.current || review) return;
    running.current = true;
    setBusy(true);
    const current = generation.current;
    const active = () => current === generation.current;
    const out = await runApprovalReplayProbe(supabase as unknown as ApprovalClient, mode, active, (pending) => {
      if (pending) sessionStorage.setItem(APPROVAL_PENDING_KEY, "1");
      else sessionStorage.removeItem(APPROVAL_PENDING_KEY);
      if (active()) setReview(pending);
    });
    if (active()) { setReport(out); setBusy(false); }
    running.current = false;
  };
  return <main className="container max-w-2xl py-10 space-y-6">
    <h1 className="text-2xl font-semibold text-foreground">Staging approval check</h1>
    {gate ? <p className="text-destructive">{gate}</p> : <>
      <p className="text-muted-foreground">The exact check creates one temporary approval and uses it once. It never renews a job or changes a business record. A moderator role must be arranged separately.</p>
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy || review} onClick={() => void run("stale")}>Check without recent verification</Button>
        <Button disabled={busy || review} onClick={() => void run("positive")}>Run exact approval and replay check</Button>
      </div>
      {busy && <p role="status">Checking…</p>}
      {review && <p className="text-destructive">An approval may remain. Operator review and cleanup are required before another run. Do not retry in another tab.</p>}
      {report && <section className="space-y-3" aria-live="polite">
        <p>Recent authenticator verification: {report.fresh === null ? "unknown" : report.fresh ? "yes" : "no"}</p>
        <ul className="space-y-2">{report.results.map(r => <li key={r.id} className={r.pass ? "text-foreground" : "text-destructive"}>
          {r.pass ? "PASS" : "FAIL"} — {r.label} (expected {r.expected}, observed {r.actual}{r.code ? `, SQLSTATE ${r.code}` : ""})
        </li>)}</ul>
        <p>{report.message}</p>
      </section>}
    </>}
  </main>;
}