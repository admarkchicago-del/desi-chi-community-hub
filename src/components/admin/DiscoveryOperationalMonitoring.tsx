import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { operationalMonitoringSchema, isMonitoringPermissionDenied } from '@/lib/discovery/operationalMonitoring';
import { Button } from '@/components/ui/button';

export default function DiscoveryOperationalMonitoring() {
  const q = useQuery({ queryKey: ['h54c', 'operational-monitoring'], retry: false, queryFn: async () => {
    const { data, error } = await supabase.rpc('discovery_operational_monitoring_v1');
    if (error) throw error;
    return operationalMonitoringSchema.parse(data);
  } });
  if (q.isLoading) return <p role="status" className="text-sm text-muted-foreground">Loading operational monitoring…</p>;
  if (q.isError) return <div role="alert" className="space-y-3 text-sm"><p className="text-destructive">{isMonitoringPermissionDenied(q.error) ? 'Permission denied. Operational monitoring is restricted to measurement staff.' : 'Operational monitoring request failed. Counts are unavailable.'}</p>{!isMonitoringPermissionDenied(q.error) && <Button variant="outline" size="sm" onClick={() => q.refetch()}>Retry monitoring</Button>}</div>;
  const d = q.data;
  if (!d) return null;
  const groups = [
    { title: 'Collection posture', body: <><p role="status">Global collection: {d.ingest_enabled === null ? 'Unavailable' : d.ingest_enabled ? 'ON' : 'OFF — measurement paused'}</p><p>Origins: {d.origins.configured} configured · {d.origins.enabled} enabled · {d.origins.blocked} blocked · {d.origins.open} open</p><p>Canary pointers: {d.origins.canary_pointers}</p></> },
    { title: 'Recent normal volume', body: <><dl className="grid grid-cols-2 gap-3">{[['Last 1 hour', d.normal_volume.last_1h], ['Last 24 hours', d.normal_volume.last_24h], ['Last 7 days', d.normal_volume.last_7d], ['All time', d.normal_volume.all_time]].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}</dl><p>Latest normal event: {d.normal_volume.latest_at ?? 'None'}</p>{d.normal_volume.all_time === 0 && <p>No normal events retained. Zero is a valid paused state, not a delivery health check.</p>}</> },
    { title: 'Canary audit separation', body: <><p>Retained canary events: {d.retained_canary_total}</p><p>Runners: {d.runners.configured} configured · {d.runners.consumed} consumed · {d.runners.disabled} disabled · {d.runners.enabled} enabled</p><p className="text-muted-foreground">Audit rows are excluded from all normal volumes and retention counts. No run identities are returned.</p></> },
    { title: 'Retention', body: <><p>Configured retention: {d.retention_days === null ? 'Unavailable' : `${d.retention_days} days`}</p><p>Overdue normal rows: {d.retention_overdue_normal}</p><p className="text-muted-foreground">This is a read-only cutoff count, not evidence of a scheduled cleanup or deletion.</p></> },
    { title: 'Protected grants', body: <><p>Browser table grant drift: {d.grants.browser_table_drift}</p><p>Browser ingestion/canary boundary drift: {d.grants.browser_boundary_drift}</p><p>Service ingestion permission: {d.grants.service_ingestion_execute ? 'Present' : 'Missing'}</p><p className="text-muted-foreground">Zero drift covers direct table/column grants and protected function execution, not a complete security certification.</p></> },
    { title: 'Platform-only SLIs', body: <><p>Edge latency: unavailable</p><p>Edge 4xx/5xx: unavailable</p><p>Platform-log redaction: not certified</p><p>Distributed rate limiting: not certified</p></> },
  ];
  return <section aria-label="Discovery operational monitoring" className="grid min-w-0 gap-6 sm:grid-cols-2">{groups.map(g => <section key={g.title} aria-label={g.title} className="min-w-0 space-y-3 border-t border-border pt-4"><h2 className="text-base font-semibold">{g.title}</h2><div className="space-y-2 break-words text-sm">{g.body}</div></section>)}<section className="min-w-0 space-y-3 sm:col-span-2" aria-label="24-hour event aggregates"><h2 className="text-base font-semibold">Normal events by module and event (24 hours)</h2>{d.counts_24h.length === 0 ? <p className="text-sm text-muted-foreground">No normal events in the last 24 hours.</p> : <ul className="grid gap-2 text-sm sm:grid-cols-2">{d.counts_24h.map(r => <li key={`${r.module}:${r.event_name}`} className="break-words border-b border-border py-2">{r.module} · {r.event_name} · {r.events}</li>)}</ul>}</section></section>;
}