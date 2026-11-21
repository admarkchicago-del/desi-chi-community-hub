// Worker caller authentication. Pure (no Deno/npm imports) so it can be unit-tested.
// A caller is "service" only when it presents the exact configured server credential or a token whose
// signature the Auth server has verified (verifyToken) AND whose verified claims say service_role, the
// expected issuer and an unexpired exp. Decoding an unverified JWT payload never confers authority.
export type WorkerAuth = { kind: 'service' } | { kind: 'staff' } | { kind: 'deny'; status: 401 | 403 }

export interface WorkerAuthDeps {
  serviceKey: string | undefined
  expectedIssuer: string
  verifyToken: (token: string) => Promise<Record<string, unknown> | null>
  isStaff: (authorizationHeader: string) => Promise<boolean>
  nowSeconds?: () => number
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function authorizeWorkerRequest(authorizationHeader: string | null, deps: WorkerAuthDeps): Promise<WorkerAuth> {
  const header = authorizationHeader ?? ''
  if (!/^Bearer [^\s]+$/.test(header)) return { kind: 'deny', status: 401 }
  const bearer = header.slice(7)
  if (deps.serviceKey && deps.serviceKey.length > 0 && constantTimeEqual(bearer, deps.serviceKey)) return { kind: 'service' }
  if (bearer.split('.').length === 3) {
    let claims: Record<string, unknown> | null = null
    try { claims = await deps.verifyToken(bearer) } catch { claims = null }
    if (claims) {
      const now = (deps.nowSeconds ?? (() => Math.floor(Date.now() / 1000)))()
      const exp = typeof claims.exp === 'number' ? claims.exp : NaN
      if (claims.role === 'service_role' && claims.iss === deps.expectedIssuer && Number.isFinite(exp) && exp > now) return { kind: 'service' }
    }
  }
  let staff = false
  try { staff = await deps.isStaff(header) } catch { staff = false }
  return staff ? { kind: 'staff' } : { kind: 'deny', status: 403 }
}
