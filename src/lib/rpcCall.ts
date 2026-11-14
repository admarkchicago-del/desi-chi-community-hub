/** Minimal untyped RPC builder shape; avoids deep generated-type instantiation for dynamic RPC names. */
export interface RpcCall extends PromiseLike<{ data: unknown; error: { message: string } | null }> {
  abortSignal(signal: AbortSignal): RpcCall;
}
