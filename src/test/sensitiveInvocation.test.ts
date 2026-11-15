import { afterEach, expect, it, vi } from "vitest";
import { sensitiveOperations, bindSensitiveArguments } from "@/lib/account/sensitiveOperations";
import { installSensitiveRpcBoundary, installSubmissionPrompt, installSubmissionIdentity, invokeSensitive, type SubmissionRequest, type RawRpc } from "@/lib/account/sensitiveInvocation";
let cleanup: (() => void) | undefined;
afterEach(() => { cleanup?.(); cleanup = undefined; });
const supported = Object.entries(sensitiveOperations).filter(([, m]) => !m.unavailable);
it.each(supported)("binds every exact canonical field/default for %s", (action, mapping) => {
  const input = Object.fromEntries(mapping.required.map(key => [key, "fixture"]));
  const args = bindSensitiveArguments(action, input);
  expect(Object.keys(args).sort()).toEqual([...mapping.keys].sort());
  for (const [key, value] of Object.entries(mapping.defaults)) expect(args[key]).toEqual(value);
  expect(() => bindSensitiveArguments(action, { ...input, unexpected: true })).toThrow();
});
it("does not approve or mutate until deliberate final submission; immutable exact args, no replay/retry", async () => {
  let pending: SubmissionRequest | undefined;
  const raw = vi.fn(async () => ({ data: true, error: null }));
  cleanup = installSubmissionPrompt(async request => { pending = request; return { data: null, error: null }; });
  const input = { _organizer_id: "one", _state: "verified" };
  await invokeSensitive(raw, "admin_events_set_organizer_verification", input);
  expect(raw).not.toHaveBeenCalled(); input._organizer_id = "changed";
  expect(pending).toBeDefined(); if (!pending) throw new Error("No request");
  await pending.submit();
  const expected = { _organizer_id: "one", _state: "verified", _note: null };
  expect(raw.mock.calls).toEqual([["account_security_approve_v1", { _action: "admin_events_set_organizer_verification", _target: expected }], ["admin_events_set_organizer_verification", expected]]);
  expect((await pending.submit()).error).not.toBeNull(); expect(raw).toHaveBeenCalledTimes(2);
});
it("stale approval denial never sends the mutation", async () => {
  const raw = vi.fn(async () => ({ data: null, error: { message: "42501" } }));
  cleanup = installSubmissionPrompt(request => request.submit());
  const result = await invokeSensitive(raw, "admin_event_clear_featured", { _event_id: "one" });
  expect(result.error?.message).toContain("no longer valid"); expect(raw).toHaveBeenCalledTimes(1);
});
it.each(Object.entries(sensitiveOperations).filter(([, m]) => !!m.unavailable))("%s stays explicitly unavailable without any network mutation", async (action, mapping) => {
  const raw = vi.fn();
  const result = await invokeSensitive(raw, action, {});
  expect(result.error?.message).toBe(mapping.unavailable); expect(raw).not.toHaveBeenCalled();
});
it("dynamic unknown staff operations are denied while reviewed reads remain native", async () => {
  const rpc = vi.fn(async () => ({ data: null, error: null }));
  const client: { rpc: RawRpc } = { rpc }; const remove = installSensitiveRpcBoundary(client);
  expect((await client.rpc("admin_unknown_new_mutation", {})).error?.message).toContain("no reviewed");
  await client.rpc("admin_events_activation_overview", {});
  expect(rpc).toHaveBeenCalledTimes(1); remove();
});
it("deeply freezes captured nested payloads through approval and mutation", async () => {
  let pending: SubmissionRequest | undefined;
  cleanup = installSubmissionPrompt(async r => { pending = r; return { data: null, error: null }; });
  const input = { _payload: { name: "original", nested: { list: ["one"] } } };
  const raw = vi.fn(async () => ({ data: true, error: null }));
  await invokeSensitive(raw, "admin_events_create_event", input);
  input._payload.nested.list[0] = "changed";
  if (!pending) throw new Error("No request");
  expect(() => { (pending.args._payload as typeof input._payload).nested.list[0] = "tamper"; }).toThrow();
  await pending.submit();
  expect(raw).toHaveBeenNthCalledWith(2, "admin_events_create_event", { _payload: { name: "original", nested: { list: ["one"] } } });
});
it.each(["cancel", "session", "actor"])("denies %s change after approval without mutation", async kind => {
  let who = "actor:session"; let pending: SubmissionRequest | undefined;
  const remove = installSubmissionIdentity(async () => who);
  cleanup = installSubmissionPrompt(async r => { pending = r; return { data: null, error: null }; });
  const raw = vi.fn(async () => { if (kind === "cancel") pending?.cancel(); else who = kind === "session" ? "actor:other" : "other:session"; return { data: true, error: null }; });
  try {
    await invokeSensitive(raw, "admin_event_clear_featured", { _event_id: "one" });
    if (!pending) throw new Error("No request");
    expect((await pending.submit()).error).not.toBeNull(); expect(raw).toHaveBeenCalledTimes(1);
  } finally { remove(); }
});
it("cancel before submission and thrown transport errors never retry", async () => {
  let pending: SubmissionRequest | undefined;
  cleanup = installSubmissionPrompt(async r => { pending = r; return { data: null, error: null }; });
  const raw = vi.fn(async () => { throw new Error("private transport detail"); });
  await invokeSensitive(raw, "admin_event_clear_featured", { _event_id: "one" });
  if (!pending) throw new Error("No request"); pending.cancel(); await pending.submit(); expect(raw).not.toHaveBeenCalled();
  await invokeSensitive(raw, "admin_event_clear_featured", { _event_id: "two" });
  if (!pending) throw new Error("No request");
  const result = await pending.submit(); expect(result.error?.message).not.toContain("private transport detail");
  await pending.submit(); expect(raw).toHaveBeenCalledTimes(1);
});