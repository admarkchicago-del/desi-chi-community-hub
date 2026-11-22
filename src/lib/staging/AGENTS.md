# Temporary probes
- Staging-only probes stay gated to the exact staging backend/origin and disposable user, use fixed calls only, and are never promoted; this prevents arbitrary operations reaching shared environments.
- M5 read checks call only My access and a fixed decision, never bootstrap because it can create a profile actor; this preserves write-free verification.
