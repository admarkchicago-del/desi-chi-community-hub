import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// DesiHerald News — public newsletter signup.
//
// The browser never receives a verification token: this function calls the
// server-authoritative `news_subscribe` RPC and, only when a pending
// subscriber genuinely needs confirming, mints the single-use token with the
// service role and hands it to the transactional mailer.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SITE_URL = 'https://desiherald.lovable.app'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const url = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(url, serviceKey)

  let email = ''
  let source = 'unknown'
  let prefs: Record<string, string[]> = {}
  let consent = true
  try {
    const body = await req.json()
    email = String(body.email ?? '').trim()
    source = String(body.source ?? 'unknown')
    consent = body.consent !== false
    prefs = body.preferences ?? {}
  } catch {
    return json({ state: 'error', message: 'Invalid request.' }, 400)
  }

  const { data: result, error } = await admin.rpc('news_subscribe', {
    _email: email,
    _source: source,
    _sections: prefs.sections ?? [],
    _topics: prefs.topics ?? [],
    _states: prefs.states ?? [],
    _cities: prefs.cities ?? [],
    _consent: consent,
  })

  if (error) {
    console.error('news_subscribe failed', error.message)
    return json({ state: 'error', message: 'We could not process that just now. Please try again.' }, 500)
  }

  const state = (result as any)?.state
  if (state !== 'pending_verification') return json(result)

  // Delivery gate: never claim an email was sent when sending is not live.
  const { data: delivery } = await admin.rpc('news_delivery_state')
  const live = (delivery as any)?.status === 'live'
  if (!live) {
    return json({
      ...(result as any),
      email_sent: false,
      message:
        'Your request is saved, but confirmation emails are temporarily unavailable. We will email you as soon as sending resumes.',
    })
  }

  const { data: issued, error: issueErr } = await admin.rpc('news_issue_verify_token', { _email: email })
  if (issueErr || (issued as any)?.state !== 'ok') {
    console.error('token issue failed', issueErr?.message ?? (issued as any)?.state)
    return json({ ...(result as any), email_sent: false })
  }

  const token = (issued as any).token as string
  const verifyUrl = `${SITE_URL}/news/confirm?token=${encodeURIComponent(token)}`

  const { data: sent, error: sendErr } = await admin.functions.invoke('send-transactional-email', {
    body: {
      templateName: 'news-verify',
      recipientEmail: (issued as any).email,
      idempotencyKey: `news-verify-${(issued as any).subscriber_id}-${token.slice(0, 12)}`,
      fromName: 'DesiHerald News',
      fromLocalPart: 'news',
      templateData: { verifyUrl, siteUrl: SITE_URL },
    },
  })

  if (sendErr) {
    console.error('verification email send failed', sendErr.message)
    return json({ ...(result as any), email_sent: false })
  }

  return json({
    ...(result as any),
    email_sent: (sent as any)?.success !== false,
    message: 'Check your email to confirm your DesiHerald News subscription.',
  })
})
