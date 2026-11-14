import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, History, StickyNote, Pin, Sparkles, FileEdit, Upload, CreditCard, Package as PackageIcon, CheckCircle2, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type AuditEvent = {
  id: string;
  kind: "audit";
  created_at: string;
  action: string;
  actor_id: string | null;
  diff: any;
};
type NoteEvent = {
  id: string;
  kind: "note";
  created_at: string;
  body: string;
  pinned: boolean;
  author_id: string | null;
};
type SyntheticEvent = {
  id: string;
  kind: "synthetic";
  created_at: string;
  action: string;            // "created" | "edited" | "published" | "imported"
  actor_id: string | null;
  detail?: string;
};
type Event = AuditEvent | NoteEvent | SyntheticEvent;

const STATUS_KEYS = new Set(["status", "workflow_status", "published_at"]);
const PAYMENT_KEYS = new Set([
  "amount", "amount_cents", "currency", "paid_at", "payment_status",
  "stripe_session_id", "stripe_payment_id", "invoice_id", "refunded_at",
]);
const PACKAGE_KEYS = new Set([
  "package_id", "package", "plan", "plan_id", "tier", "tier_id",
  "expires_at", "subscription_id",
]);

function categorize(action: string, diff: any): {
  icon: typeof History;
  tone: string;
  label: string;
  summary?: string;
} {
  const a = (action || "").toLowerCase();
  const keys = diff && typeof diff === "object" ? Object.keys(diff) : [];
  const has = (set: Set<string>) => keys.some((k) => set.has(k));

  // explicit actions
  if (a.includes("approve")) return { icon: CheckCircle2, tone: greenTone, label: "Approved", summary: fmtDiff(diff) };
  if (a === "published" || a.includes("publish")) return { icon: Send, tone: greenTone, label: "Published", summary: fmtDiff(diff) };
  if (a === "featured") return { icon: Sparkles, tone: violetTone, label: "Featured", summary: fmtDiff(diff) };
  if (a.includes("reject") || a.includes("spam") || a.includes("suspend")) return { icon: History, tone: roseTone, label: titleCase(a), summary: fmtDiff(diff) };
  if (a.includes("needs_changes") || a.includes("change")) return { icon: FileEdit, tone: amberTone, label: "Changes requested", summary: fmtDiff(diff) };
  if (a.includes("archive")) return { icon: History, tone: slateTone, label: "Archived", summary: fmtDiff(diff) };
  if (a.includes("create")) return { icon: Sparkles, tone: blueTone, label: "Created", summary: fmtDiff(diff) };
  if (a.includes("import")) return { icon: Upload, tone: blueTone, label: "Imported", summary: fmtDiff(diff) };
  if (a.includes("payment") || a.includes("invoice") || a.includes("refund") || has(PAYMENT_KEYS)) {
    return { icon: CreditCard, tone: emeraldTone, label: titleCase(a) || "Payment update", summary: fmtPayment(diff) };
  }
  if (a.includes("package") || a.includes("plan") || a.includes("subscription") || has(PACKAGE_KEYS)) {
    return { icon: PackageIcon, tone: indigoTone, label: titleCase(a) || "Package change", summary: fmtPackage(diff) };
  }
  if (has(STATUS_KEYS) || a.includes("status")) {
    return { icon: FileEdit, tone: amberTone, label: "Status change", summary: fmtStatus(diff) };
  }
  // generic edit
  return { icon: FileEdit, tone: blueTone, label: titleCase(a) || "Updated", summary: fmtDiff(diff) };
}

const greenTone   = "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200";
const emeraldTone = "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200";
const roseTone    = "text-rose-700 bg-rose-50 dark:bg-rose-950/30 border-rose-200";
const amberTone   = "text-amber-700 bg-amber-50 dark:bg-amber-950/30 border-amber-200";
const slateTone   = "text-slate-600 bg-slate-50 dark:bg-slate-900/30 border-slate-200";
const blueTone    = "text-blue-700 bg-blue-50 dark:bg-blue-950/30 border-blue-200";
const violetTone  = "text-violet-700 bg-violet-50 dark:bg-violet-950/30 border-violet-200";
const indigoTone  = "text-indigo-700 bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200";

function titleCase(s: string) {
  if (!s) return "";
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtDiff(diff: any): string | undefined {
  if (!diff || typeof diff !== "object") return undefined;
  const entries = Object.entries(diff).filter(([k]) => k !== "reason");
  if (!entries.length) return diff.reason ? String(diff.reason) : undefined;
  return entries.slice(0, 4).map(([k, v]) => `${k}: ${shortVal(v)}`).join(" · ");
}
function fmtStatus(diff: any): string | undefined {
  if (!diff) return undefined;
  if (diff.status) return `→ ${diff.status}`;
  if (diff.workflow_status) return `workflow → ${diff.workflow_status}`;
  if (diff.published_at) return `published_at set`;
  return fmtDiff(diff);
}
function fmtPayment(diff: any): string | undefined {
  if (!diff) return undefined;
  const parts: string[] = [];
  if (diff.amount_cents != null) parts.push(`$${(Number(diff.amount_cents) / 100).toFixed(2)}`);
  else if (diff.amount != null) parts.push(`${diff.currency || "$"}${diff.amount}`);
  if (diff.payment_status) parts.push(diff.payment_status);
  if (diff.paid_at) parts.push("paid");
  if (diff.refunded_at) parts.push("refunded");
  return parts.join(" · ") || fmtDiff(diff);
}
function fmtPackage(diff: any): string | undefined {
  if (!diff) return undefined;
  const parts: string[] = [];
  if (diff.plan || diff.package || diff.tier) parts.push(`${diff.plan || diff.package || diff.tier}`);
  if (diff.expires_at) parts.push(`expires ${new Date(diff.expires_at).toLocaleDateString()}`);
  return parts.join(" · ") || fmtDiff(diff);
}
function shortVal(v: any): string {
  if (v == null) return "—";
  if (typeof v === "string") return v.length > 40 ? v.slice(0, 40) + "…" : v;
  if (typeof v === "object") return JSON.stringify(v).slice(0, 40);
  return String(v);
}

const SEED_FIELDS = [
  "id", "created_at", "updated_at", "published_at",
  "submitter_id", "created_by", "owner_id", "author_id", "user_id",
  "source", "import_source", "imported_from", "import_job_id",
];

async function fetchSeed(table: string, id: string): Promise<SyntheticEvent[]> {
  // Best-effort: we don't know which columns exist on this table, so try a few common ones.
  const tries = [
    "id, created_at, updated_at, published_at, submitter_id, source, import_source",
    "id, created_at, updated_at, submitter_id, source",
    "id, created_at, updated_at, user_id",
    "id, created_at, updated_at",
  ];
  let row: any = null;
  for (const sel of tries) {
    const { data, error } = await supabase.from(table as any).select(sel).eq("id", id).maybeSingle();
    if (!error && data) { row = data; break; }
  }
  if (!row) return [];
  const out: SyntheticEvent[] = [];
  if (row.created_at) {
    out.push({
      id: `seed:created:${id}`, kind: "synthetic", created_at: row.created_at,
      action: "created",
      actor_id: row.submitter_id || row.created_by || row.user_id || row.author_id || row.owner_id || null,
      detail: row.import_source || row.source || row.imported_from
        ? `Imported from ${row.import_source || row.source || row.imported_from}`
        : undefined,
    });
  }
  if (row.published_at) {
    out.push({
      id: `seed:published:${id}`, kind: "synthetic", created_at: row.published_at,
      action: "published", actor_id: null,
    });
  }
  if (row.updated_at && row.updated_at !== row.created_at) {
    out.push({
      id: `seed:edited:${id}`, kind: "synthetic", created_at: row.updated_at,
      action: "edited", actor_id: null, detail: "Most recent edit",
    });
  }
  return out;
}

export default function ActivityTimeline({
  recordTable,
  recordId,
  limit = 50,
}: {
  recordTable: string;
  recordId: string;
  limit?: number;
}) {
  const [events, setEvents] = useState<Event[]>([]);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [auditRes, notesRes, seed] = await Promise.all([
        supabase
          .from("admin_audit_log")
          .select("id, action, actor_id, created_at, diff")
          .eq("record_table", recordTable)
          .eq("record_id", recordId)
          .order("created_at", { ascending: false })
          .limit(limit),
        (supabase.from("admin_notes" as any) as any)
          .select("id, body, pinned, author_id, created_at")
          .eq("record_table", recordTable)
          .eq("record_id", recordId)
          .order("created_at", { ascending: false })
          .limit(limit),
        fetchSeed(recordTable, recordId),
      ]);
      const audits: Event[] = ((auditRes.data as any[]) || []).map((r) => ({ ...r, kind: "audit" as const }));
      const notes: Event[] = ((notesRes.data as any[]) || []).map((r) => ({ ...r, kind: "note" as const }));
      // Drop synthetic "edited" if we already have a richer edit-style audit event
      const hasEditAudit = audits.length > 0;
      const filteredSeed = seed.filter((s) => !(s.action === "edited" && hasEditAudit));
      const merged = [...audits, ...notes, ...filteredSeed].sort((a, b) =>
        (b.created_at || "").localeCompare(a.created_at || "")
      );

      const authorIds = Array.from(new Set(merged
        .map((e) => e.kind === "note" ? e.author_id : (e as any).actor_id)
        .filter(Boolean) as string[]));
      let authorMap: Record<string, string> = {};
      if (authorIds.length) {
        const { data: profiles } = await supabase
          .from("profiles").select("user_id, display_name").in("user_id", authorIds);
        (profiles || []).forEach((p: any) => {
          authorMap[p.user_id] = p.display_name || p.user_id.slice(0, 6);
        });
      }
      if (cancelled) return;
      setAuthors(authorMap);
      setEvents(merged);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [recordTable, recordId, limit]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading activity…
      </div>
    );
  }

  if (events.length === 0) {
    return <div className="text-xs text-muted-foreground">No activity yet.</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <History className="h-3.5 w-3.5" /> Activity timeline
      </div>
      <ol className="relative border-l border-border ml-2 space-y-3">
        {events.map((e) => {
          const actorId = e.kind === "note" ? e.author_id : (e as any).actor_id;
          const who = actorId
            ? (authors[actorId] || actorId.slice(0, 6))
            : (e.kind === "synthetic" ? "—" : "system");
          const when = new Date(e.created_at).toLocaleString();

          let badge: { Icon: any; tone: string; label: string; summary?: string };
          if (e.kind === "note") {
            badge = { Icon: StickyNote, tone: violetTone, label: "Note added", summary: e.body };
          } else if (e.kind === "synthetic") {
            const map: Record<string, any> = {
              created:   { Icon: Sparkles, tone: blueTone,  label: "Created" },
              edited:    { Icon: FileEdit, tone: blueTone,  label: "Edited" },
              published: { Icon: Send,     tone: greenTone, label: "Published" },
              imported:  { Icon: Upload,   tone: blueTone,  label: "Imported" },
            };
            const m = map[e.action] || map.edited;
            badge = { ...m, summary: e.detail };
          } else {
            const c = categorize(e.action, e.diff);
            badge = { Icon: c.icon, tone: c.tone, label: c.label, summary: c.summary };
          }

          const Icon = badge.Icon;
          return (
            <li key={`${e.kind}:${e.id}`} className="ml-4">
              <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-background border border-border" />
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className={`text-[10px] py-0 h-5 ${badge.tone}`}>
                  <Icon className="h-2.5 w-2.5 mr-0.5" />
                  {badge.label}
                  {e.kind === "note" && e.pinned && <Pin className="h-2.5 w-2.5 ml-1" />}
                </Badge>
                <span className="text-xs font-medium">{who}</span>
                <span className="text-xs text-muted-foreground">{when}</span>
              </div>
              {badge.summary && (
                <p className="text-sm mt-1 whitespace-pre-wrap text-muted-foreground">
                  {badge.summary}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
