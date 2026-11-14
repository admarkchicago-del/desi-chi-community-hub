import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, XCircle, Save, MailX } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { newsPublic, newsDiscovery, type NewsCategoryDef, type NewsTopicDef } from "@/lib/news/public";
import {
  subscriberByToken,
  updatePreferences,
  unsubscribeByToken,
  resubscribeByToken,
  emptyPreferences,
  type NewsPreferences as Prefs,
} from "@/lib/news/audience";

/**
 * Preference center. Reached only through a signed manage-token link that the
 * newsletter footer carries — no login, no email enumeration.
 */
export default function NewsPreferencesPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { toast } = useToast();

  const [phase, setPhase] = useState<"loading" | "ready" | "invalid">("loading");
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("active");
  const [prefs, setPrefs] = useState<Prefs>(emptyPreferences());
  const [sections, setSections] = useState<NewsCategoryDef[]>([]);
  const [topics, setTopics] = useState<NewsTopicDef[]>([]);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);

  useDocumentMeta({
    title: "Your DesiHerald News email preferences",
    description: "Choose which DesiHerald News emails you receive.",
    canonicalPath: "/news/preferences",
    noindex: true,
  });

  useEffect(() => {
    let cancelled = false;
    if (!token) { setPhase("invalid"); return; }
    Promise.all([subscriberByToken(token), newsPublic.categories(), newsDiscovery.topics()])
      .then(([sub, cats, tps]) => {
        if (cancelled) return;
        if (sub.state !== "ok") { setPhase("invalid"); return; }
        setEmail(sub.email ?? null);
        setStatus(sub.status ?? "active");
        setPrefs({ ...emptyPreferences(), ...(sub.preferences ?? {}) });
        setSections((cats ?? []).filter((c) => c.article_count > 0));
        setTopics((tps ?? []).filter((t) => t.article_count > 0));
        setPhase("ready");
      })
      .catch(() => !cancelled && setPhase("invalid"));
    return () => { cancelled = true; };
  }, [token]);

  const toggle = (kind: "sections" | "topics", value: string) =>
    setPrefs((p) => ({
      ...p,
      [kind]: p[kind].includes(value) ? p[kind].filter((v) => v !== value) : [...p[kind], value],
    }));

  const everything = useMemo(
    () => prefs.sections.length === 0 && prefs.topics.length === 0,
    [prefs],
  );

  const save = async () => {
    setSaving(true);
    try {
      const res = await updatePreferences(token, prefs);
      toast({ title: res.message ?? "Preferences saved." });
    } catch {
      toast({ title: "We could not save your preferences.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const stopEmails = async () => {
    setBusy(true);
    try {
      const res = await unsubscribeByToken(token, "preference_center");
      setStatus("unsubscribed");
      toast({ title: res.message ?? "You have been unsubscribed." });
    } finally {
      setBusy(false);
    }
  };

  const resume = async () => {
    setBusy(true);
    try {
      const res = await resubscribeByToken(token);
      setStatus("active");
      toast({ title: res.message ?? "Your subscription is active again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-12">
        {phase === "loading" && (
          <div className="py-20 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" /></div>
        )}

        {phase === "invalid" && (
          <div className="max-w-md mx-auto text-center rounded-2xl border border-border bg-card p-8">
            <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 text-destructive grid place-items-center">
              <XCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-secondary">This link is not valid</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Preference links come from DesiHerald News emails. Open the most recent one and try again.
            </p>
            <Button asChild className="mt-6" variant="outline"><Link to="/news">Back to News</Link></Button>
          </div>
        )}

        {phase === "ready" && (
          <div className="max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">DesiHerald News</p>
            <h1 className="mt-1 text-2xl md:text-3xl font-extrabold text-secondary">Email preferences</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {email && <>Settings for <span className="font-medium text-foreground">{email}</span>. </>}
              {status === "unsubscribed" || status === "suppressed"
                ? "You are not currently receiving DesiHerald News."
                : "Pick the sections and topics you want. Choose nothing to receive everything."}
            </p>

            {(status === "unsubscribed" || status === "suppressed") && (
              <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4 flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">Your emails are paused.</p>
                {status === "unsubscribed" && (
                  <Button size="sm" onClick={resume} disabled={busy}>Resume emails</Button>
                )}
              </div>
            )}

            {sections.length > 0 && (
              <section className="mt-8">
                <h2 className="text-sm font-bold uppercase tracking-widest text-secondary">Sections</h2>
                <div className="mt-3 grid sm:grid-cols-2 gap-2">
                  {sections.map((c) => (
                    <label key={c.slug} className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-3 cursor-pointer hover:border-primary/50 transition-smooth">
                      <Checkbox
                        checked={prefs.sections.includes(c.slug)}
                        onCheckedChange={() => toggle("sections", c.slug)}
                      />
                      <span className="text-sm font-medium text-secondary">{c.label}</span>
                    </label>
                  ))}
                </div>
              </section>
            )}

            {topics.length > 0 && (
              <section className="mt-8">
                <h2 className="text-sm font-bold uppercase tracking-widest text-secondary">Topics</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {topics.map((t) => {
                    const on = prefs.topics.includes(t.slug);
                    return (
                      <button
                        key={t.slug}
                        type="button"
                        onClick={() => toggle("topics", t.slug)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-smooth ${
                          on
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/50"
                        }`}
                        aria-pressed={on}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <p className="mt-6 text-xs text-muted-foreground">
              {everything
                ? "You will receive every DesiHerald News edition."
                : "You will only receive editions matching your selections."}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={save} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save preferences
              </Button>
              {status === "active" && (
                <Button variant="outline" onClick={stopEmails} disabled={busy}>
                  <MailX className="h-4 w-4 mr-2" /> Unsubscribe from all
                </Button>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
