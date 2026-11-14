import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QrCode, CheckCircle2, XCircle, Clock, Search } from "lucide-react";
import { redeemVoucher, type Voucher } from "@/lib/vouchers";
import { lookupVoucher, type VoucherLookup } from "@/lib/deals/engagement";
import { useAuth } from "@/hooks/useAuth";

const MerchantRedeem = () => {
  const { user, loading: authLoading } = useAuth();
  const [code, setCode] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState<VoucherLookup | null>(null);
  const [result, setResult] = useState<{ ok: true; v: Voucher } | { ok: false; error: string } | null>(null);
  const [history, setHistory] = useState<Voucher[]>([]);

  // Verify the code belongs to a business this account actually owns before
  // anyone taps "redeem" — the server enforces it again on redemption.
  const check = async () => {
    if (!code.trim()) return;
    setChecking(true); setResult(null); setPreview(null);
    try {
      const v = await lookupVoucher(code.trim().toUpperCase());
      if (!v) setResult({ ok: false, error: "No voucher with that code for your business." });
      else setPreview(v);
    } catch (err: any) {
      setResult({ ok: false, error: err.message || "Lookup failed" });
    } finally {
      setChecking(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setResult(null);
    try {
      const v = await redeemVoucher(code.trim().toUpperCase(), location || undefined, notes || undefined);
      setResult({ ok: true, v });
      setHistory((h) => [v, ...h].slice(0, 10));
      setCode(""); setNotes(""); setPreview(null);
    } catch (err: any) {
      setResult({ ok: false, error: err.message || "Failed to redeem" });
    } finally {
      setBusy(false);
    }
  };


  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8 max-w-2xl">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold inline-flex items-center gap-2">
              <QrCode className="h-6 w-6 text-primary" /> Redeem a Voucher
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Enter the customer's voucher code to mark it redeemed.
            </p>
          </div>
          <Button asChild variant="outline"><Link to="/merchant/deals">Back to dashboard</Link></Button>
        </div>

        {authLoading ? null : !user ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="text-sm">Sign in as a merchant to redeem vouchers.</p>
            <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="mt-6 rounded-2xl border border-border/60 bg-card p-5 space-y-4">
              <div>
                <Label htmlFor="code">Voucher code</Label>
                <Input
                  id="code" value={code}
                  onChange={(e) => { setCode(e.target.value.toUpperCase()); setPreview(null); }}
                  placeholder="e.g. K8M2RQ9PXA" autoFocus
                  className="mt-1 font-mono tracking-widest text-lg"
                />
                <p className="text-[11px] text-muted-foreground mt-1">Scan the QR with your phone camera — most camera apps will copy the code automatically.</p>
              </div>

              <Button type="button" variant="outline" className="w-full" disabled={checking || !code.trim()} onClick={check}>
                <Search className="h-4 w-4 mr-1.5" /> {checking ? "Checking…" : "Check code"}
              </Button>

              {preview && (
                <div className="rounded-xl border border-border/60 bg-muted/30 p-3 text-sm">
                  <p className="font-semibold">{preview.deal_title}</p>
                  <p className="text-xs text-muted-foreground">
                    {preview.business_name} · status <span className="font-medium">{preview.status}</span>
                    {preview.expires_at ? ` · expires ${new Date(preview.expires_at).toLocaleDateString()}` : ""}
                  </p>
                  {preview.redeemed_at && (
                    <p className="text-xs text-rose-600 mt-1">
                      Already redeemed on {new Date(preview.redeemed_at).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="loc">Location (optional)</Label>
                  <Input id="loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Main location" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="notes">Notes (optional)</Label>
                  <Textarea id="notes" rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1" />
                </div>
              </div>
              <Button type="submit" disabled={busy || !code.trim()} className="w-full" size="lg">
                {busy ? "Redeeming…" : "Mark redeemed"}
              </Button>
            </form>


            {result && (result.ok ? (
              <div className="mt-4 rounded-2xl border p-4 border-emerald-500/40 bg-emerald-500/5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5" />
                  <div>
                    <p className="font-bold text-emerald-700">Redeemed successfully</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Code <code className="font-bold">{result.v.code}</code> · {new Date(result.v.redeemed_at!).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border p-4 border-rose-500/40 bg-rose-500/5">
                <div className="flex items-start gap-3">
                  <XCircle className="h-5 w-5 text-rose-600 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-700">Could not redeem</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{(result as { ok: false; error: string }).error}</p>
                  </div>
                </div>
              </div>
            ))}

            {history.length > 0 && (
              <div className="mt-8">
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Recent redemptions</h2>
                <ul className="mt-3 space-y-2">
                  {history.map((v) => (
                    <li key={v.id} className="flex items-center justify-between rounded-xl border border-border/60 bg-card px-3 py-2 text-sm">
                      <code className="font-bold">{v.code}</code>
                      <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {new Date(v.redeemed_at || v.issued_at).toLocaleTimeString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default MerchantRedeem;
