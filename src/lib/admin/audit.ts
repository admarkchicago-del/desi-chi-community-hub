import { supabase } from "@/integrations/supabase/client";

export async function logAudit(params: {
  action: string;
  module: string;
  record_table?: string;
  record_id?: string;
  diff?: Record<string, any> | null;
}) {
  const { data: u } = await supabase.auth.getUser();
  const actor_id = u.user?.id;
  if (!actor_id) return;
  await supabase.from("admin_audit_log").insert({
    actor_id,
    action: params.action,
    module: params.module,
    record_table: params.record_table ?? null,
    record_id: params.record_id ?? null,
    diff: params.diff ?? null,
  } as any);
}
