import { bindSensitiveArguments, sensitiveOperations } from "./sensitiveOperations";
import { sensitiveReadOperations } from "./sensitiveReads";

export type RpcResult = { data: unknown; error: { message: string } | null };
export type RawRpc = (name: string, args?: Record<string, unknown>) => PromiseLike<RpcResult>;
export type SubmissionRequest = { action: string; label: string; args: Record<string, unknown>; unavailable: string | null; cancel: () => void; submit: () => Promise<RpcResult> };
export type SubmissionIdentity = () => Promise<string | null>;
let identity: SubmissionIdentity | null = null;
export function installSubmissionIdentity(read: SubmissionIdentity) {
  identity = read;
  return () => { if (identity === read) identity = null; };
}
function freezeDeep(value: unknown): void {
  if (value && typeof value === "object") { Object.values(value).forEach(freezeDeep); Object.freeze(value); }
}
let prompt: ((request: SubmissionRequest) => Promise<RpcResult>) | null = null;
export function installSubmissionPrompt(handler: (request: SubmissionRequest) => Promise<RpcResult>) {
  prompt = handler;
  return () => { if (prompt === handler) prompt = null; };
}
export async function invokeSensitive(raw: RawRpc, action: string, input: Record<string, unknown> = {}): Promise<RpcResult> {
  const mapping = sensitiveOperations[action];
  let args: Record<string, unknown>;
  try { args = bindSensitiveArguments(action, input); }
  catch (error) {
    const reason = error instanceof Error ? error.message : "This operation is unavailable.";
    if (prompt) return prompt({ action, label: mapping?.label ?? "Protected action", args: {}, unavailable: reason, cancel: () => {}, submit: async () => ({ data: null, error: { message: reason } }) });
    return { data: null, error: { message: reason } };
  }
  if (!prompt) return { data: null, error: { message: "Protected submission is unavailable on this screen. No changes were made." } };
  freezeDeep(args);
  const readIdentity = identity;
  let actor: string | null;
  try { actor = readIdentity ? await readIdentity() : null; }
  catch { return { data: null, error: { message: "The current session could not be checked. No changes were made." } }; }
  if (readIdentity && !actor) return { data: null, error: { message: "Sign in again before reopening this action." } };
  let submitted = false;
  let cancelled = false;
  const current = async () => !cancelled && (!readIdentity || (identity === readIdentity && await readIdentity() === actor));
  return prompt({ action, label: mapping.label, args, unavailable: null, cancel: () => { cancelled = true; }, submit: async () => {
    if (submitted) return { data: null, error: { message: "This submission has already been attempted. Reopen the action for a new verification." } };
    submitted = true;
    try {
    if (!await current()) return { data: null, error: { message: "This action was cancelled or its session changed. No action was submitted." } };
    const approved = await raw("account_security_approve_v1", { _action: action, _target: args });
    if (approved.error) return { data: null, error: { message: "Verification or permission is no longer valid. No action was submitted; reopen and verify again." } };
    if (!await current()) return { data: null, error: { message: "The session changed or action was cancelled after approval. No action was submitted." } };
    // Exactly one final mutation; never retry after a network/permission failure.
    const result = await raw(action, args);
    if (result.error) return { data: null, error: { message: "The action was not confirmed. Refresh the record and review permissions or changed details before reopening. No automatic retry was made." } };
    return result;
    } catch { return { data: null, error: { message: "The action result could not be confirmed. Check the current record before reopening; no automatic retry was made." } }; }
  } });
}

/** One shared client interception covers literal and dynamic RPC callers without changing the generated client. */
export function installSensitiveRpcBoundary(client: { rpc: RawRpc }) {
  const original = client.rpc;
  const raw: RawRpc = original.bind(client);
  const replacement: RawRpc = (name, args) => sensitiveOperations[name] || name.startsWith("admin_")
    ? (sensitiveReadOperations.has(name) ? raw(name, args) : invokeSensitive(raw, name, args))
    : raw(name, args);
  client.rpc = replacement;
  return () => { if (client.rpc === replacement) client.rpc = original; };
}