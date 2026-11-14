import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import DiscoveryOperationalMonitoring from "@/components/admin/DiscoveryOperationalMonitoring";

type Settings = { environment: string; ingest_enabled: boolean; retention_days: number; updated_at: string };
type LeadRow = { week_start: string; module: string; owner_kind: string; owner_ref: string | null; qualified_leads: number; contact_intent: number };
type SummaryRow = { module: string; event_name: string; traffic_class: string; events: number; sessions: number };

const rpc = async <T,>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  return data as T;
};

function Section({ title, q, empty, children }: { title: string; q: { isLoading: boolean; isError: boolean; refetch: () => unknown }; empty: boolean; children: React.ReactNode }) {
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent>
    {q.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
      : q.isError ? <div className="flex items-center gap-3 text-sm"><span className="text-destructive">Couldn’t load this section. Counts are unavailable.</span><Button size="sm" variant="outline" onClick={() => q.refetch()}>Retry</Button></div>
      : empty ? <p className="text-sm text-muted-foreground">No records in this period.</p> : children}
  </CardContent></Card>;
}

export default function AdminDiscoveryMeasurement() {
  const settings = useQuery({ queryKey: ["h5", "settings"], queryFn: () => rpc<Settings>("analytics_settings_get_v1") });
  const leads = useQuery({ queryKey: ["h5", "leads"], queryFn: () => rpc<LeadRow[]>("discovery_weekly_leads_v1", { _weeks: 8 }) });
  const summary = useQuery({ queryKey: ["h5", "summary"], enabled: settings.data?.ingest_enabled === true, queryFn: () => rpc<SummaryRow[]>("discovery_measurement_summary_v1", { _days: 7 }) });

  const weekly = new Map<string, { ql: number; ci: number }>();
  (leads.data ?? []).forEach((r) => { const k = `${r.week_start}|${r.module}`; const v = weekly.get(k) ?? { ql: 0, ci: 0 }; v.ql += Number(r.qualified_leads); v.ci += Number(r.contact_intent); weekly.set(k, v); });

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold text-foreground">Discovery & Leads</h1>
      <p className="text-sm text-muted-foreground">Weekly qualified leads come from real inquiries, applications and lead forms. Card measurement is operational only and never changes ranking.</p></div>

    <Section title="Measurement status" q={settings} empty={!settings.data}>
      {settings.data && <div className="flex flex-wrap items-center gap-3 text-sm">
        <Badge variant={settings.data.ingest_enabled ? "default" : "secondary"}>{settings.data.ingest_enabled ? "Collecting" : "Measurement paused"}</Badge>
        <span className="text-muted-foreground">Server configuration label: {settings.data.environment} (not deployment provenance) · Retention {settings.data.retention_days} days</span>
        {!settings.data.ingest_enabled && <p role="status" className="w-full text-muted-foreground">Measurement paused — activation requires a separate trusted ingestion/provenance release.</p>}
      </div>}
    </Section>

    <DiscoveryOperationalMonitoring />

    <Section title="Weekly qualified leads by module (last 8 weeks)" q={leads} empty={weekly.size === 0}>
      <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Week of</th><th>Module</th><th className="text-right">Qualified leads</th><th className="text-right">Contact intent*</th></tr></thead>
        <tbody>{[...weekly.entries()].map(([k, v]) => { const [w, m] = k.split("|"); return <tr key={k} className="border-t border-border"><td className="py-1">{w}</td><td className="capitalize">{m}</td><td className="text-right">{v.ql}</td><td className="text-right">{v.ci}</td></tr>; })}</tbody></table>
      <p className="mt-2 text-xs text-muted-foreground">*Phone and website clicks are contact intent, not qualified leads. Their environment tag is reported by the browser and is not authoritative.</p>
    </Section>

    {settings.data && !settings.data.ingest_enabled ? <Card><CardHeader><CardTitle className="text-base">Discovery card events</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground" role="status">Measurement paused. Card events are not being collected, so no counts are shown.</p></CardContent></Card> :
    <Section title="Discovery card events (last 7 days)" q={summary} empty={(summary.data ?? []).length === 0}>
      <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Module</th><th>Event</th><th>Traffic</th><th className="text-right">Events</th><th className="text-right">Sessions</th></tr></thead>
        <tbody>{(summary.data ?? []).map((r) => <tr key={`${r.module}${r.event_name}${r.traffic_class}`} className="border-t border-border"><td className="py-1 capitalize">{r.module}</td><td>{r.event_name}</td><td>{r.traffic_class}</td><td className="text-right">{r.events}</td><td className="text-right">{r.sessions}</td></tr>)}</tbody></table>
    </Section>}
  </div>;
}
