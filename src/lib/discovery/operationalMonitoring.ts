import { z } from 'zod';

const count = z.number().int().nonnegative().safe();
export const operationalMonitoringSchema = z.object({
  schema_version: z.literal(1),
  ingest_enabled: z.boolean().nullable(),
  retention_days: z.number().int().min(30).max(730).nullable(),
  origins: z.object({ configured: count, enabled: count, blocked: count, open: count, canary_pointers: count }).strict(),
  normal_volume: z.object({ last_1h: count, last_24h: count, last_7d: count, all_time: count, latest_at: z.string().datetime({ offset: true }).nullable() }).strict(),
  retained_canary_total: count,
  counts_24h: z.array(z.object({ event_name: z.enum(['card_impression', 'card_open']), module: z.enum(['directory', 'marketplace', 'news', 'reels', 'tv', 'events', 'jobs', 'deals']), events: count }).strict()),
  retention_overdue_normal: count,
  grants: z.object({ browser_table_drift: count, browser_boundary_drift: count, service_ingestion_execute: z.boolean() }).strict(),
  runners: z.object({ configured: count, consumed: count, disabled: count, enabled: count }).strict(),
  platform_slis: z.object({ edge_latency: z.literal('unavailable'), edge_http_errors: z.literal('unavailable'), platform_log_redaction: z.literal('not_certified'), distributed_rate_limiting: z.literal('not_certified') }).strict(),
}).strict();
export type OperationalMonitoring = z.infer<typeof operationalMonitoringSchema>;

export function isMonitoringPermissionDenied(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '42501';
}