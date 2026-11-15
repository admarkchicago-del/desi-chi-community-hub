import { supabase } from "@/integrations/supabase/client";

// New RPCs stay typed locally until managed schema generation delivers their signatures.
export async function securityRpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (supabase.rpc as unknown as (name: string, args: Record<string, unknown>) => Promise<{data: T; error: {message: string} | null}>)(name, args);
  if (error) throw new Error(error.message);
  return data;
}

/** Server binds this one-shot approval to the actual session, exact RPC and all arguments. */
export async function approveSensitiveAction(action: string, args: Record<string, unknown>) {
  await securityRpc("account_security_approve_v1", { _action: action, _target: args });
}