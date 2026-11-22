// STAGING-ONLY page. Strip from any portable patch.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { runAssuranceProbe, type CaseResult } from "@/lib/staging/assuranceProbe";
import { runM5ReadProbe, type M5ReadOutput } from "@/lib/staging/m5ReadProbe";
import { bootstrapAttemptAvailable, runBootstrapOnce, type BootstrapOutcome } from "@/lib/staging/m5BootstrapProbe";

export default function AssuranceProbe() {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ fresh: boolean | null; results: CaseResult[] } | { blocked: string } | null>(null);
  const [m5, setM5] = useState<M5ReadOutput | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapOutcome | null>(null);
  const [attemptAvailable, setAttemptAvailable] = useState(() => {
    try { return bootstrapAttemptAvailable(window.localStorage); } catch { return false; }
  });
  const bootstrapBusy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const runBootstrap = async () => {
    if (busy || bootstrapBusy.current || !attemptAvailable) return;
    bootstrapBusy.current = true;
    setAttemptAvailable(false);
    setBusy(true);
    try {
      const result = await runBootstrapOnce(supabase as never, window.localStorage, navigator.locks, undefined, () => mounted.current);
      if (mounted.current) setBootstrap(result);
    } catch {
      if (mounted.current) setBootstrap({ status: "BLOCKED", label: "Browser storage unavailable; do not retry. Operator review required." });
    } finally { if (mounted.current) setBusy(false); }
  };
  const runM5 = async () => {
    if (busy) return;
    setBusy(true);
    setM5(null);
    try { setM5(await runM5ReadProbe(supabase as never)); }
    finally { setBusy(false); }
  };
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try { setOut(await runAssuranceProbe(supabase as never)); } catch { setOut({ blocked: "The check could not finish. Nothing was changed." }); }
    finally { setBusy(false); }
  };
  return (
    <main className="container max-w-2xl py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Staging security check</h1>
      <p className="text-muted-foreground">Runs four protected-action checks with your current sign-in. Each one either only reads or is refused before anything is saved. Nothing is exported, requested or deleted.</p>
      <Button onClick={run} disabled={busy}>{busy ? "Checking…" : "Run check"}</Button>
      {out && "blocked" in out && <p className="text-destructive">{out.blocked}</p>}
      {out && "results" in out && (
        <div className="space-y-2">
          <p className="text-foreground">Recent authenticator verification: {out.fresh === null ? "unknown" : out.fresh ? "yes" : "no"}</p>
          <ul className="space-y-1">
            {out.results.map((r) => (
              <li key={r.id} className={r.pass ? "text-foreground" : "text-destructive"}>
                {r.pass ? "PASS" : "FAIL"} — {r.label} (expected {r.expected}, got {r.actual}{r.code ? `, ${r.code}` : ""})
              </li>
            ))}
          </ul>
        </div>
      )}
      <section className="mt-8 space-y-3 border-t pt-6">
        <h2 className="text-xl font-semibold text-foreground">M5 personal access</h2>
        <Button onClick={runM5} disabled={busy}>Run M5 read-only checks</Button>
        {m5 && "blocked" in m5 && <p className="text-destructive" role="status">{m5.blocked}</p>}
        {m5 && "results" in m5 && <ul className="space-y-2" aria-live="polite">
          {m5.results.map(r => <li key={r.id} className={r.status === "FAIL" ? "text-destructive" : "text-foreground"}>
            {r.status} — {r.label}{r.code ? ` (${r.code})` : ""}
          </li>)}
        </ul>}
      </section>
      <section className="space-y-3 border-t pt-6">
        <h2 className="text-xl font-semibold text-foreground">Authorized bootstrap attempt</h2>
        <Button onClick={runBootstrap} disabled={busy || !attemptAvailable}>Run authorized bootstrap once</Button>
        {bootstrap ? <p role="status" className={bootstrap.status === "PASS" ? "text-foreground" : "text-destructive"}>
          {bootstrap.status} — {bootstrap.label}
        </p> : !attemptAvailable && <p className="text-muted-foreground">Attempt closed or unavailable; do not retry. Operator review required.</p>}
      </section>
    </main>
  );
}
