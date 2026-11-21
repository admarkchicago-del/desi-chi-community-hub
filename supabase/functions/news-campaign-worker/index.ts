import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// DesiHerald News — server-side newsletter delivery worker.
//
// Runs three jobs, all server-authoritative:
//   action=send   staff triggers an immediate controlled send
//   action=test   staff sends a single test email to an authorised address
//   action=cron   scheduler drains due/scheduled campaigns
//
// The browser never delivers an individual email and can never force a
// campaign into `sent`: only this worker (plus the recipient ledger's unique
// (campaign, subscriber) key) decides delivery outcomes.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { authorizeWorkerRequest } from './auth.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SITE_URL = 'https://desiherald.lovable.app'
const BATCH = 50

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

type Story = { title: string; slug: string; category: string; dek: string | null }

function storyUrl(s: Story, campaignId: string) {
  // Canonical article URL + attribution params only (canonical tag is unchanged).
  return `${SITE_URL}/news/${s.category}/${s.slug}?utm_source=newsletter&utm_medium=email&utm_campaign=${campaignId}`
}

async function sendOne(
  admin: ReturnType<typeof createClient>,
  recipientEmail: string,
  render: any,
  manageToken: string | null,
  campaignId: string,
  idempotencyKey: string,
  isTest: boolean,
) {
  const stories = (render.articles ?? []).map((a: Story) => ({
    title: a.title,
    dek: a.dek,
    url: storyUrl(a, campaignId),
  }))
  const manageUrl = manageToken
    ? `${SITE_URL}/news/preferences?token=${encodeURIComponent(manageToken)}`
    : `${SITE_URL}/news`
  const unsubscribeUrl = manageToken
    ? `${SITE_URL}/news/unsubscribe?token=${encodeURIComponent(manageToken)}`
    : `${SITE_URL}/news`

  return await admin.functions.invoke('send-transactional-email', {
    body: {
      templateName: 'news-campaign',
      recipientEmail,
      idempotencyKey,
      fromName: render.sender?.from_name ?? 'DesiHerald News',
      fromLocalPart: (render.sender?.from_email ?? 'news@x').split('@')[0],
      replyTo: render.sender?.reply_to ?? undefined,
      templateData: {
        subject: render.campaign.subject,
        preheader: render.campaign.preheader,
        heading: render.campaign.heading,
        intro: render.campaign.intro,
        stories,
        manageUrl,
        unsubscribeUrl,
        siteUrl: SITE_URL,
        isTest,
      },
    },
  })
}

async function runCampaign(admin: ReturnType<typeof createClient>, campaignId: string) {
  const { data: begun } = await admin.rpc('news_campaign_begin', { _id: campaignId })
  if (!(begun as any)?.ok) return { campaign_id: campaignId, ...(begun as any) }

  const { data: pre } = await admin.rpc('news_campaign_preflight', { _id: campaignId })
  if (!(pre as any)?.ok) {
    return { campaign_id: campaignId, ok: false, preflight: pre }
  }

  const { data: render } = await admin.rpc('news_campaign_render', { _id: campaignId })
  if (!(render as any)?.ok) return { campaign_id: campaignId, ok: false, reason: 'render_failed' }

  let sent = 0
  let failed = 0
  for (;;) {
    const { data: batch, error } = await admin.rpc('news_campaign_claim', { _id: campaignId, _limit: BATCH })
    if (error) {
      console.error('claim failed', error.message)
      break
    }
    const rows = (batch ?? []) as { recipient_id: number; email: string; manage_token: string }[]
    if (rows.length === 0) break

    for (const r of rows) {
      const { data: res, error: sendErr } = await sendOne(
        admin, r.email, render, r.manage_token, campaignId,
        `news-campaign-${campaignId}-${r.recipient_id}`, false,
      )
      if (sendErr || (res as any)?.success === false) {
        failed++
        await admin.rpc('news_campaign_mark', {
          _recipient_id: r.recipient_id,
          _status: (res as any)?.reason === 'email_suppressed' ? 'skipped' : 'failed',
          _error: sendErr?.message ?? (res as any)?.reason ?? 'send_failed',
        })
      } else {
        sent++
        // `sent` = the provider accepted the message. Delivery confirmation is
        // a separate signal we do not claim here.
        await admin.rpc('news_campaign_mark', { _recipient_id: r.recipient_id, _status: 'sent' })
      }
    }
    if (rows.length < BATCH) break
  }

  const { data: fin } = await admin.rpc('news_campaign_finalize', { _id: campaignId })
  return { campaign_id: campaignId, ok: true, sent, failed, final: fin }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const authHeader = req.headers.get('Authorization')
  // Authentication happens before any service-role client, RPC or mail work exists.
  const auth = await authorizeWorkerRequest(authHeader, {
    serviceKey,
    expectedIssuer: `${url}/auth/v1`,
    // getClaims verifies the token signature against the project's keys; unverifiable tokens return an error.
    verifyToken: async (token) => {
      const { data, error } = await createClient(url, anonKey).auth.getClaims(token)
      return error || !data?.claims ? null : (data.claims as Record<string, unknown>)
    },
    // Staff-only actions are gated by a staff-scoped RPC that raises for anyone without News audience permission.
    isStaff: async (header) => {
      const asUser = createClient(url, anonKey, { global: { headers: { Authorization: header } } })
      const { error } = await asUser.rpc('news_delivery_report')
      return !error
    },
  })
  if (auth.kind === 'deny') return json({ error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' }, auth.status)
  const isService = auth.kind === 'service'
  const admin = createClient(url, serviceKey)

  let body: any = {}
  try {
    body = await req.json()
  } catch { /* cron may post an empty body */ }
  const action = body.action ?? (isService ? 'cron' : '')

  if (action === 'cron') {
    const { data: due } = await admin.rpc('news_campaigns_due')
    const results = []
    for (const row of (due ?? []) as { id: string }[]) {
      results.push(await runCampaign(admin, row.id))
    }
    return json({ ok: true, processed: results })
  }

  const campaignId = body.campaign_id
  if (!campaignId) return json({ error: 'campaign_id is required' }, 400)

  if (action === 'test') {
    const to = String(body.test_email ?? '').trim()
    if (!to) return json({ error: 'test_email is required' }, 400)
    const { data: delivery } = await admin.rpc('news_delivery_state')
    if ((delivery as any)?.status !== 'live') {
      return json({ ok: false, reason: 'delivery_blocked', delivery }, 409)
    }
    const { data: render } = await admin.rpc('news_campaign_render', { _id: campaignId })
    if (!(render as any)?.ok) return json({ error: 'Campaign not found' }, 404)
    const { data: res, error } = await sendOne(
      admin, to, render, null, campaignId,
      `news-test-${campaignId}-${to}-${Date.now()}`, true,
    )
    if (error) return json({ ok: false, error: error.message }, 502)
    // A test never touches campaign status or the recipient ledger.
    return json({ ok: (res as any)?.success !== false, test: true, to })
  }

  if (action === 'send') {
    const result = await runCampaign(admin, campaignId)
    return json(result, result.ok === false ? 409 : 200)
  }

  return json({ error: 'Unknown action' }, 400)
})
