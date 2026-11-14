import { supabase } from "@/integrations/supabase/client";

export type AuditAction =
  | "create" | "update" | "delete" | "archive" | "restore"
  | "approve" | "reject" | "publish" | "unpublish"
  | "bulk_update" | "bulk_delete" | "import" | "export"
  | "login" | "role_change" | "upload" | "assign";

export type AuditEntry = {
  entity_type: string;       // e.g. "events", "businesses", "news_articles"
  entity_id?: string | null; // null for bulk
  action: AuditAction;
  diff?: Record<string, any> | null;
  meta?: Record<string, any> | null;
};

/** Best-effort audit write. Never throws — admin actions must not be blocked by logging. */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("admin_audit_log").insert({
      actor_id: user.id,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id ?? null,
      action: entry.action,
      diff: entry.diff ?? null,
      meta: entry.meta ?? null,
    } as any);
  } catch (err) {
    // Silent: never block UX on audit failure. Surface to console for ops.
    // eslint-disable-next-line no-console
    console.warn("[audit] log failed", err);
  }
}

/** Wrap an async admin mutation with automatic audit logging. */
export async function withAudit<T>(
  entry: AuditEntry,
  fn: () => Promise<T>,
): Promise<T> {
  const result = await fn();
  void logAudit(entry);
  return result;
}
