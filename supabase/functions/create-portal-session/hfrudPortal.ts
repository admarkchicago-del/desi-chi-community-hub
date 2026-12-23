// STAGING-ONLY: confined to the main staging backend and the existing HfRuD sandbox.
const STAGING_PROJECT = "aixgvkpakcwjudcrofxb";
const STAGING_BACKENDS = [
  "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud",
  `https://${STAGING_PROJECT}.supabase.co`,
];
const STAGING_RETURN_URL =
  "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/dashboard/billing";
const HFRUD_ACCOUNT = "acct_1UnJu1FGSdCHfRuD";
const HFRUD_PORTAL_CONFIGURATION = "bpc_1Ups76FGSdCHfRuDtq0NucNS";
export const HFRUD_PORTAL_KEY_ENV = "P5_STAGING_HFRUD_PORTAL_KEY";

type ConnectionFailure =
  | "staging_backend_mismatch"
  | "restricted_test_key_required"
  | "stripe_account_read_failed"
  | "stripe_account_mismatch"
  | "portal_configuration_read_failed"
  | "portal_configuration_mismatch";

export class HfRuDConnectionError extends Error {
  constructor(readonly code: ConnectionFailure) {
    super(code);
    this.name = "HfRuDConnectionError";
  }
}

export function requireStagingPortalBackend(
  backendUrl: string | undefined,
  backendRef: string | undefined,
): string {
  if (!backendUrl || !STAGING_BACKENDS.includes(backendUrl.replace(/\/$/, "")) ||
    (backendRef !== undefined && backendRef !== STAGING_PROJECT)) {
    throw new HfRuDConnectionError("staging_backend_mismatch");
  }
  return backendUrl;
}

export function requireHfRuDRestrictedKey(key: string | undefined): string {
  if (!key || key !== key.trim() || !/^rk_test_[A-Za-z0-9]+$/.test(key)) {
    throw new HfRuDConnectionError("restricted_test_key_required");
  }
  return key;
}

export function isStagingPortalReturnUrl(value: unknown): boolean {
  return value === undefined || value === STAGING_RETURN_URL;
}

type PortalFeature = { enabled: boolean };

interface PortalConfiguration {
  id: string;
  active: boolean;
  is_default: boolean;
  livemode: boolean;
  login_page: PortalFeature;
  features: {
    customer_update: PortalFeature;
    payment_method_update: PortalFeature;
    subscription_cancel: PortalFeature;
    subscription_update: PortalFeature;
    subscription_pause?: PortalFeature;
  };
}

interface HfRuDPortalReader {
  accounts: { retrieveCurrent(): PromiseLike<{ id: string }> };
  billingPortal: {
    configurations: {
      list(params: { active: boolean; is_default: boolean; limit: number }): PromiseLike<{
        data: PortalConfiguration[];
        has_more: boolean;
      }>;
    };
  };
}

interface HfRuDPortalClient extends HfRuDPortalReader {
  billingPortal: HfRuDPortalReader["billingPortal"] & {
    sessions: {
      create(params: { customer: string; configuration: string; return_url: string }): PromiseLike<{
        customer: string;
        configuration: string | { id: string };
        livemode: boolean;
        url: string;
      }>;
    };
  };
}

/** Only reads through the supplied client, and returns public identifiers and mode. */
export async function verifyHfRuDPortalConnection(stripe: HfRuDPortalReader) {
  let account;
  try {
    // No account ID or Stripe-Account override. This identifies the credential itself.
    account = await stripe.accounts.retrieveCurrent();
  } catch {
    throw new HfRuDConnectionError("stripe_account_read_failed");
  }
  if (account.id !== HFRUD_ACCOUNT) {
    throw new HfRuDConnectionError("stripe_account_mismatch");
  }

  let configurations;
  try {
    configurations = await stripe.billingPortal.configurations.list({
      active: true,
      is_default: true,
      limit: 2,
    });
  } catch {
    throw new HfRuDConnectionError("portal_configuration_read_failed");
  }
  const [configuration] = configurations.data;
  const features = configuration?.features;
  if (configurations.has_more || configurations.data.length !== 1 ||
    configuration?.id !== HFRUD_PORTAL_CONFIGURATION ||
    configuration.active !== true || configuration.is_default !== true ||
    configuration.livemode !== false || configuration.login_page?.enabled !== false ||
    features?.customer_update?.enabled !== false ||
    features?.payment_method_update?.enabled !== false ||
    features?.subscription_cancel?.enabled !== false ||
    features?.subscription_update?.enabled !== false ||
    features?.subscription_pause?.enabled === true) {
    throw new HfRuDConnectionError("portal_configuration_mismatch");
  }

  return { accountId: account.id, configurationId: configuration.id, livemode: configuration.livemode };
}

/** Call only with the customer returned by the payer authorization RPC. */
export async function createHfRuDPortalSession(
  stripe: HfRuDPortalClient,
  { customer }: { customer: string },
): Promise<string> {
  const { configurationId } = await verifyHfRuDPortalConnection(stripe);
  const session = await stripe.billingPortal.sessions.create({
    customer,
    configuration: configurationId,
    return_url: STAGING_RETURN_URL,
  });
  const sessionConfiguration = typeof session.configuration === "string"
    ? session.configuration
    : session.configuration.id;
  const url = new URL(session.url);
  if (session.livemode !== false || session.customer !== customer ||
    sessionConfiguration !== configurationId || url.origin !== "https://billing.stripe.com" ||
    url.username || url.password || !/^\/p\/session(?:\/|$)/.test(url.pathname)) {
    throw new Error("Unexpected staging portal session");
  }
  return session.url;
}
