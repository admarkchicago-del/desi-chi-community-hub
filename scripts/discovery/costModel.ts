/**
 * H5.4b reproducible capacity model. Inputs are assumptions supplied by an owner;
 * no platform price or capacity is embedded. Mirrors measurement.ts: one flush per
 * contributing page view (pagehide/visibility/timer), each flush sends ceil(n/batch).
 */
export type CostInput = {
  pageViews: number; impressionsPerView: number; opensPerView: number;
  batchSize: number; optOutRate: number; flushesPerView: number; invocationCeiling?: number;
};
export function costModel(i: CostInput) {
  const contributing = Math.round(i.pageViews * (1 - i.optOutRate));
  const perView = i.impressionsPerView + i.opensPerView;
  const events = Math.round(contributing * perView);
  const perViewCalls = Math.max(i.flushesPerView, Math.ceil(perView / i.batchSize));
  const invocations = contributing * perViewCalls;
  const ceiling = i.invocationCeiling;
  const alerts = ceiling ? {
    warn70: Math.round(ceiling * 0.7), warn80: Math.round(ceiling * 0.8), stop90: Math.round(ceiling * 0.9),
    level: invocations >= ceiling * 0.9 ? 'stop90' : invocations >= ceiling * 0.8 ? 'warn80' : invocations >= ceiling * 0.7 ? 'warn70' : 'ok',
  } : undefined;
  // Upper bound: dedupe/eligibility/caps can only reduce stored rows.
  return { contributing, events, rows: events, invocations, alerts };
}
