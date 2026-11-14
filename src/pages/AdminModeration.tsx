import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Star, Check, X, Loader2, ShieldAlert, Mail, FileText, CalendarClock } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";

type Review = { id: string; business_id: string; user_id: string; rating: number; title: string | null; body: string; status: string; created_at: string };
type Claim = { id: string; business_id: string; user_id: string; full_name: string; role_at_business: string; phone: string; email: string; proof_url: string | null; message: string | null; status: string; created_at: string };
type Lead = { id: string; business_id: string; type: string; name: string; email: string; phone: string | null; message: string; preferred_date: string | null; budget: string | null; status: string; created_at: string };
type BizLite = { id: string; name: string; slug: string };

const AdminModeration = () => {
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useAuth();
  const [tab, setTab] = useState<"reviews" | "claims" | "leads">("reviews");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [businesses, setBusinesses] = useState<Record<string, BizLite>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate("/auth?redirect=/admin", { replace: true });
  }, [user, loading, navigate]);

  const loadAll = async () => {
    const [{ data: r }, { data: c }, { data: l }, { data: b }] = await Promise.all([
      supabase.from("reviews").select("*").eq("status", "pending").order("created_at", { ascending: false }),
      supabase.from("business_claims").select("*").eq("status", "pending").order("created_at", { ascending: false }),
      supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("businesses").select("id,name,slug"),
    ]);
    setReviews((r || []) as Review[]);
    setClaims((c || []) as Claim[]);
    setLeads((l || []) as Lead[]);
    const map: Record<string, BizLite> = {};
    (b || []).forEach((x) => (map[x.id] = x as BizLite));
    setBusinesses(map);
  };

  useEffect(() => { if (isAdmin) loadAll(); }, [isAdmin]);

  const setStatus = async (
    table: "reviews" | "business_claims",
    id: string,
    status: "approved" | "rejected",
  ) => {
    setBusy(id);
    // Claim decisions run through the audited D3 RPCs — they grant or deny
    // control of a business listing and must stay atomic + logged.
    let error: { message: string } | null = null;
    if (table === "business_claims") {
      const res = status === "approved"
        ? await supabase.rpc("admin_claim_approve", { _claim_id: id })
        : await supabase.rpc("admin_claim_reject", { _claim_id: id, _reason: "Rejected from moderation queue" });
      error = res.error;
    } else {
      error = (await supabase.from("reviews").update({ status }).eq("id", id)).error;
    }
    setBusy(null);
    if (error) toast.error(error.message);
    else { toast.success(`Marked ${status}`); loadAll(); }
  };

  const updateLeadStatus = async (id: string, status: "new" | "seen" | "closed") => {
    setBusy(id);
    const { error } = await supabase.from("leads").update({ status }).eq("id", id);
    setBusy(null);
    if (error) toast.error(error.message); else loadAll();
  };

  if (loading || !user) {
    return <div className="min-h-screen grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container py-20 text-center">
          <ShieldAlert className="h-12 w-12 text-warning mx-auto" />
          <h1 className="text-2xl font-bold text-secondary mt-4">Admins only</h1>
          <p className="text-muted-foreground mt-2">You don't have access to the moderation dashboard.</p>
        </main>
        <Footer /><MobileNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-8">
        <h1 className="text-3xl font-bold text-secondary">Moderation</h1>
        <p className="text-muted-foreground mt-1">Approve reviews, verify claims, and triage leads.</p>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-6">
          <TabsList>
            <TabsTrigger value="reviews">Reviews <span className="ml-2 text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">{reviews.length}</span></TabsTrigger>
            <TabsTrigger value="claims">Claims <span className="ml-2 text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">{claims.length}</span></TabsTrigger>
            <TabsTrigger value="leads">Leads <span className="ml-2 text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">{leads.length}</span></TabsTrigger>
          </TabsList>

          <TabsContent value="reviews" className="mt-6">
            {reviews.length === 0 ? <Empty msg="No pending reviews." /> : (
              <ul className="space-y-4">
                {reviews.map((r) => (
                  <li key={r.id} className="bg-card border border-border/60 rounded-2xl p-5">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <div className="font-semibold text-secondary">{businesses[r.business_id]?.name || "Business"}</div>
                        <div className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}</div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1,2,3,4,5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= r.rating ? "fill-warning text-warning" : "text-muted-foreground/30"}`} />)}
                      </div>
                    </div>
                    {r.title && <div className="mt-3 font-semibold text-secondary text-sm">{r.title}</div>}
                    <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{r.body}</p>
                    <Actions busy={busy === r.id}
                      onApprove={() => setStatus("reviews", r.id, "approved")}
                      onReject={() => setStatus("reviews", r.id, "rejected")} />
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="claims" className="mt-6">
            {claims.length === 0 ? <Empty msg="No pending claims." /> : (
              <ul className="space-y-4">
                {claims.map((c) => (
                  <li key={c.id} className="bg-card border border-border/60 rounded-2xl p-5">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <div className="font-semibold text-secondary">{businesses[c.business_id]?.name || "Business"}</div>
                        <div className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</div>
                      </div>
                    </div>
                    <div className="mt-3 grid sm:grid-cols-2 gap-2 text-sm">
                      <div><span className="text-muted-foreground">Name:</span> {c.full_name}</div>
                      <div><span className="text-muted-foreground">Role:</span> {c.role_at_business}</div>
                      <div><span className="text-muted-foreground">Phone:</span> {c.phone}</div>
                      <div><span className="text-muted-foreground">Email:</span> {c.email}</div>
                      {c.proof_url && <div className="sm:col-span-2"><span className="text-muted-foreground">Proof:</span> <a href={c.proof_url} target="_blank" rel="noreferrer" className="text-primary hover:underline break-all">{c.proof_url}</a></div>}
                      {c.message && <div className="sm:col-span-2 mt-1"><span className="text-muted-foreground">Note:</span> {c.message}</div>}
                    </div>
                    <Actions busy={busy === c.id}
                      onApprove={() => setStatus("business_claims", c.id, "approved")}
                      onReject={() => setStatus("business_claims", c.id, "rejected")} />
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="leads" className="mt-6">
            {leads.length === 0 ? <Empty msg="No leads yet." /> : (
              <ul className="space-y-3">
                {leads.map((l) => {
                  const Icon = l.type === "quote" ? FileText : l.type === "consultation" ? CalendarClock : Mail;
                  return (
                    <li key={l.id} className="bg-card border border-border/60 rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary grid place-items-center"><Icon className="h-4 w-4" /></div>
                          <div>
                            <div className="font-semibold text-secondary capitalize">{l.type} · {businesses[l.business_id]?.name || "Business"}</div>
                            <div className="text-xs text-muted-foreground">{l.name} · {l.email}{l.phone && ` · ${l.phone}`}</div>
                          </div>
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${l.status === "new" ? "bg-primary text-primary-foreground" : l.status === "seen" ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"}`}>{l.status}</span>
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground whitespace-pre-line">{l.message}</p>
                      {(l.preferred_date || l.budget) && (
                        <div className="mt-2 text-xs text-muted-foreground flex gap-3 flex-wrap">
                          {l.preferred_date && <span>Preferred: {new Date(l.preferred_date).toLocaleString()}</span>}
                          {l.budget && <span>Budget: {l.budget}</span>}
                        </div>
                      )}
                      <div className="mt-3 flex gap-2">
                        {l.status !== "seen" && <Button size="sm" variant="outline" disabled={busy === l.id} onClick={() => updateLeadStatus(l.id, "seen")}>Mark seen</Button>}
                        {l.status !== "closed" && <Button size="sm" variant="outline" disabled={busy === l.id} onClick={() => updateLeadStatus(l.id, "closed")}>Close</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

const Empty = ({ msg }: { msg: string }) => (
  <div className="bg-muted/40 border border-border/60 rounded-2xl p-10 text-center text-sm text-muted-foreground">{msg}</div>
);

const Actions = ({ busy, onApprove, onReject }: { busy: boolean; onApprove: () => void; onReject: () => void }) => (
  <div className="mt-4 flex gap-2">
    <Button size="sm" variant="hero" disabled={busy} onClick={onApprove}><Check className="h-4 w-4" /> Approve</Button>
    <Button size="sm" variant="outline" disabled={busy} onClick={onReject}><X className="h-4 w-4" /> Reject</Button>
  </div>
);

export default AdminModeration;
