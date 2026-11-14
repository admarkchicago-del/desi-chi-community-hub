/** Public transport keys are not identities. Match only trusted project configuration. */
export function createIngestionIdentity(
 publicKeys: readonly (string | undefined)[],
 verifyUser: (token: string) => Promise<{ id: string } | null>,
) {
 const trusted = new Set(publicKeys.filter((key): key is string => typeof key === 'string' && key.length > 0));
 return async (token: string): Promise<{ id: string | null } | null> => {
  if (trusted.has(token)) return { id: null };
  // Do not accept a token merely because it equals an attacker-supplied apikey,
  // has a publishable prefix, or decodes to role=anon. All other bearers need Auth.
  return verifyUser(token);
 };
}
