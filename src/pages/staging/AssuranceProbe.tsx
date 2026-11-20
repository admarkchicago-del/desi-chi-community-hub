// STAGING-ONLY page. Strip from any portable patch.
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { runAssuranceProbe, type CaseResult } from "@/lib/staging/assuranceProbe";
import { runSuspensionProbe, type SuspensionResult } from "@/lib/staging/suspensionProbe";

export default function AssuranceProbe() {
  const [busy, setBusy] = useState(false);
  const suspensionStarted = useRef(false);
  const [suspension, setSuspension] = useState<SuspensionResult | null>(null);
  const [suspending, setSuspending] = useState(false);
  const suspend = async () => {
    if (suspensionStarted.current || busy) return;
    suspensionStarted.current = true;
    setSuspending(true);
    try { setSuspension(await runSuspensionProbe(supabase)); }
    finally { setSuspending(false); }
  };
  const [out, setOut] = useState<{ fresh: boolean | null; results: CaseResult[] } | { blocked: string } | null>(null);
  const run = async () => {
    if (busy || suspensionStarted.current) return;
    setBusy(true);
    try { setOut(await runAssuranceProbe(supabase as never)); } catch { setOut({ blocked: "The check could not finish. Nothing was changed." }); }
    finally { setBusy(false); }
  };
  return (
    <main className="container max-w-2xl py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Staging security check</h1>
      <p className="text-muted-foreground">Runs four protected-action checks with your current sign-in. Each one either only reads or is refused before anything is saved. Nothing is exported, requested or deleted.</p>
      <Button onClick={run} disabled={busy || suspensionStarted.current}>{busy ? "Checking…" : "Run check"}</Button>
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
      <section className="space-y-3 border-t border-border pt-6">
        <h2 className="text-xl font-semibold text-foreground">Temporary suspension</h2>
        <p className="text-muted-foreground">This suspends only your disposable test account for five minutes. You will be unable to sign in during that time. It expires automatically; no password or authenticator change is needed.</p>
        <p className="text-muted-foreground">The app should refuse your existing sign-in immediately. The provider’s suspension may not revoke existing sessions. Refresh and sign-in checks are separate, manual steps.</p>
        <Button variant="destructive" onClick={suspend} disabled={busy || suspensionStarted.current}> {suspending ? "Checking suspension…" : "Begin 5-minute suspension test"}</Button>
        {suspension && <p role="status" className={suspension.pass ? "text-foreground" : "text-destructive"}>{suspension.message}</p>}
      </section>
    </main>
  );
}
