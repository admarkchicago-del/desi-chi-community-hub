import { supabase } from "@/integrations/supabase/client";

/**
 * DesiHerald News — owned-audience client layer.
 *
 * Every call here is a thin wrapper around a server-authoritative RPC or Edge
 * Function. The browser never sees a verification token, never decides who is
 * eligible for a campaign, and never marks a campaign as sent.
 */

export type SubscriberStatus =
  | "pending_verification"
  | "active"
  | "unsubscribed"
  | "suppressed";

export type NewsPreferences = {
  sections: string[];
  topics: string[];
  states: string[];
  cities: string[];
};

export const emptyPreferences = (): NewsPreferences => ({
  sections: [],
  topics: [],
  states: [],
  cities: [],
});

export type DeliveryState = {
  status: "live" | "blocked" | string;
  provider: string;
  from: string;
  reason?: string | null;
};

export type SubscribeResult = {
  state: SubscriberStatus | "error" | "blocked";
  message?: string;
  email_sent?: boolean;
  delivery?: DeliveryState;
};

/** Public signup — always routed through the Edge Function so the
 *  verification email is minted and sent server-side. */
export async function subscribeToNews(input: {
  email: string;
  source: string;
  preferences?: Partial<NewsPreferences>;
  consent?: boolean;
}): Promise<SubscribeResult> {
  const { data, error } = await supabase.functions.invoke("news-subscribe", {
    body: {
      email: input.email,
      source: input.source,
      consent: input.consent !== false,
      preferences: {
        sections: input.preferences?.sections ?? [],
        topics: input.preferences?.topics ?? [],
        states: input.preferences?.states ?? [],
        cities: input.preferences?.cities ?? [],
      },
    },
  });
  if (error) {
    return { state: "error", message: "We could not save that just now. Please try again." };
  }
  return data as SubscribeResult;
}

export async function verifySubscription(token: string) {
  const { data, error } = await supabase.rpc("news_verify_subscription", { _token: token });
  if (error) throw error;
  return data as {
    state: "active" | "invalid" | "expired" | "blocked" | string;
    message?: string;
    manage_token?: string;
  };
}

export async function subscriberByToken(token: string) {
  const { data, error } = await supabase.rpc("news_subscriber_by_token", { _token: token });
  if (error) throw error;
  return data as {
    state: "ok" | "invalid";
    email?: string;
    status?: SubscriberStatus;
    subscribed_at?: string | null;
    verified_at?: string | null;
    unsubscribed_at?: string | null;
    preferences?: NewsPreferences;
  };
}

export async function updatePreferences(token: string, prefs: NewsPreferences) {
  const { data, error } = await supabase.rpc("news_update_preferences", {
    _token: token,
    _sections: prefs.sections,
    _topics: prefs.topics,
    _states: prefs.states,
    _cities: prefs.cities,
  });
  if (error) throw error;
  return data as { state: string; message?: string; preferences?: NewsPreferences };
}

export async function unsubscribeByToken(token: string, source = "preference_center") {
  const { data, error } = await supabase.rpc("news_unsubscribe", { _token: token, _source: source });
  if (error) throw error;
  return data as { state: string; message?: string };
}

export async function resubscribeByToken(token: string) {
  const { data, error } = await supabase.rpc("news_resubscribe", { _token: token, _consent: true });
  if (error) throw error;
  return data as { state: string; message?: string };
}

/* ------------------------------------------------------------------ staff */

export type CampaignRow = {
  id: string;
  name: string;
  subject: string;
  status: string;
  audience: Record<string, string[]>;
  scheduled_at: string | null;
  sent_at: string | null;
  created_at: string;
  articles: number;
  recipients: number;
  sent_count: number;
  failed_count: number;
};

export type SubscriberRow = {
  id: string;
  email: string;
  status: SubscriberStatus;
  source: string;
  created_at: string;
  verified_at: string | null;
  unsubscribed_at: string | null;
  is_canary: boolean;
  preferences: NewsPreferences;
  total_count: number;
};

export const newsAudience = {
  async overview(from: Date, to: Date) {
    const { data, error } = await supabase.rpc("news_audience_overview", {
      _from: from.toISOString(),
      _to: to.toISOString(),
    });
    if (error) throw error;
    return data as Record<string, any>;
  },
  async sources(from: Date, to: Date) {
    const { data, error } = await supabase.rpc("news_audience_sources", {
      _from: from.toISOString(),
      _to: to.toISOString(),
    });
    if (error) throw error;
    return (data ?? []) as { source: string; signups: number; active: number }[];
  },
  async preferenceDistribution() {
    const { data, error } = await supabase.rpc("news_audience_preference_distribution");
    if (error) throw error;
    return (data ?? []) as { kind: string; value: string; label: string; subscribers: number }[];
  },
  async subscribers(params: {
    search?: string;
    status?: string;
    source?: string;
    limit?: number;
    offset?: number;
  }) {
    const { data, error } = await supabase.rpc("news_audience_subscribers", {
      _search: params.search || null,
      _status: params.status || null,
      _source: params.source || null,
      _limit: params.limit ?? 25,
      _offset: params.offset ?? 0,
    });
    if (error) throw error;
    return (data ?? []) as SubscriberRow[];
  },
  async audiencePreview(audience: Record<string, string[]>, includeCanary = false) {
    const { data, error } = await supabase.rpc("news_audience_preview", {
      _audience: audience as never,
      _include_canary: includeCanary,
    });
    if (error) throw error;
    return data as { matched: number; active_total: number };
  },
  async deliveryReport() {
    const { data, error } = await supabase.rpc("news_delivery_report");
    if (error) throw error;
    return data as Record<string, any>;
  },
};

export const newsCampaigns = {
  async list(status?: string) {
    const { data, error } = await supabase.rpc("news_campaign_list", {
      _status: status || null,
      _limit: 100,
      _offset: 0,
    });
    if (error) throw error;
    return (data ?? []) as CampaignRow[];
  },
  async detail(id: string) {
    const { data, error } = await supabase.rpc("news_campaign_detail", { _id: id });
    if (error) throw error;
    return data as {
      campaign: Record<string, any>;
      articles: {
        article_id: string;
        position: number;
        title: string;
        slug: string;
        category: string;
        published_at: string | null;
        publishable: boolean;
      }[];
      recipients: { total: number; queued: number; sent: number; failed: number; skipped: number };
      validation: { ok: boolean; blockers: string[]; warnings?: string[]; [k: string]: any };
      delivery: DeliveryState;
    };
  },
  async upsert(payload: Record<string, unknown>) {
    const { data, error } = await supabase.rpc("news_campaign_upsert", {
      _payload: payload as never,
    });
    if (error) throw error;
    return data as string;
  },
  async setArticles(id: string, articleIds: string[]) {
    const { data, error } = await supabase.rpc("news_campaign_set_articles", {
      _id: id,
      _article_ids: articleIds,
    });
    if (error) throw error;
    return data as { kept: number; rejected: number };
  },
  async validate(id: string) {
    const { data, error } = await supabase.rpc("news_campaign_validate", { _id: id });
    if (error) throw error;
    return data as { ok: boolean; blockers: string[] };
  },
  async prepare(id: string) {
    const { data, error } = await supabase.rpc("news_campaign_prepare", { _id: id });
    if (error) throw error;
    return data as Record<string, any>;
  },
  async setStatus(id: string, status: string, scheduledAt?: string | null) {
    const { data, error } = await supabase.rpc("news_campaign_set_status", {
      _id: id,
      _status: status,
      _scheduled_at: scheduledAt ?? null,
    });
    if (error) throw error;
    return data as Record<string, any>;
  },
  /** Immediate controlled send — executed entirely by the worker. */
  async send(id: string) {
    const { data, error } = await supabase.functions.invoke("news-campaign-worker", {
      body: { action: "send", campaign_id: id },
    });
    if (error) throw error;
    return data as Record<string, any>;
  },
  /** Single test send. Never touches campaign status or the recipient ledger. */
  async sendTest(id: string, email: string) {
    const { data, error } = await supabase.functions.invoke("news-campaign-worker", {
      body: { action: "test", campaign_id: id, test_email: email },
    });
    if (error) throw error;
    return data as Record<string, any>;
  },
};

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  ready: "Ready",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  blocked: "Blocked",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const STATUS_TONE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  ready: "bg-primary/10 text-primary",
  scheduled: "bg-blue-500/10 text-blue-600",
  sending: "bg-amber-500/10 text-amber-600",
  sent: "bg-emerald-500/10 text-emerald-600",
  blocked: "bg-destructive/10 text-destructive",
  failed: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};
