// STAGING-ONLY fail-closed guard (identity security staging copy). Strip from any
// portable patch. Imported first by every copied function: replaces Deno.serve so the
// original handler is never invoked and no provider, email, queue, AI, media,
// telemetry or QA side effect can run. Returns a constant disabled response.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
  "X-Staging-Guard": "disabled",
};
const disabled = (req: Request) =>
  req.method === "OPTIONS"
    ? new Response("ok", { headers })
    : new Response(JSON.stringify({ error: "staging_disabled", detail: "This function is disabled in the isolated security staging copy." }), { status: 503, headers });
const origServe = Deno.serve.bind(Deno);
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (..._args: unknown[]) => origServe(disabled);
