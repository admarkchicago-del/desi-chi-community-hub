/**
 * Whether a payment-provider publishable token is configured for this build.
 * Deliberately free of provider imports: reading this never loads provider code, so a page
 * can decide whether to offer checkout without contacting the provider.
 */
export function paymentsConnected(): boolean {
  const token = import.meta.env.VITE_PAYMENTS_CLIENT_TOKEN as string | undefined;
  return !!token && (token.startsWith("pk_test_") || token.startsWith("pk_live_"));
}
