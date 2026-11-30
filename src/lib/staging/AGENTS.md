# Temporary probes
- Staging-only probes stay gated to the exact staging backend/origin and disposable user, use fixed calls only, and are never promoted; this prevents arbitrary operations reaching shared environments.
- M5 read checks call only My access and a fixed decision, never bootstrap because it can create a profile actor; this preserves write-free verification.
- Separately authorized bootstrap uses a persistent one-attempt latch and cross-tab browser lock before dispatch; unknown outcomes stay closed because retries could exceed the authorized call budget.
- Auth transport diagnostics record only fixed stage/target labels for auth endpoints (no URLs, bodies or tokens); this lets testers report the first failing step safely.
- The hosted draft preview bakes the repo's existing-staging values, so `resolveBackend()` forces the exact draft hosts onto the draft's isolated backend and every backend reader uses it; on those hosts the guard fails start-up and blocks existing-staging requests for any other backend, so a regenerated client still fails closed.
