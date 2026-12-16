import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { securityRpc } from "@/lib/account/security";
import { sessionIdFromAccessToken } from "@/lib/account/authSafety";
import { parseDelegateCheckoutOptions, parsePayerSubscriptions } from "@/lib/directory/billingAccess";

/**
 * Current-caller billing access. Keys carry the account and provider session, there is no
 * placeholder data, and results expire quickly, so a list read for another account, another
 * session or an older verification is never shown as current.
 */
function useScope() {
  const { user, session, loading } = useAuth();
  const sid = sessionIdFromAccessToken(session?.access_token) ?? "none";
  return { userId: user?.id ?? null, sid, ready: !loading && !!user };
}

const common = { staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: true, refetchInterval: 60_000 } as const;

export function useDelegateCheckoutOptions() {
  const { userId, sid, ready } = useScope();
  return useQuery({
    queryKey: ["billing-delegate-checkout-options", userId, sid],
    enabled: ready,
    ...common,
    queryFn: async () => {
      const parsed = parseDelegateCheckoutOptions(await securityRpc<unknown>("billing_delegate_checkout_options_v1"));
      if (!parsed) throw new Error("Unexpected response");
      return parsed;
    },
  });
}

export function usePayerSubscriptions() {
  const { userId, sid, ready } = useScope();
  return useQuery({
    queryKey: ["billing-payer-subscriptions", userId, sid],
    enabled: ready,
    ...common,
    queryFn: async () => {
      const parsed = parsePayerSubscriptions(await securityRpc<unknown>("billing_my_payer_subscriptions_v1"));
      if (!parsed) throw new Error("Unexpected response");
      return parsed;
    },
  });
}
