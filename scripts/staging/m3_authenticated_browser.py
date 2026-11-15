#!/usr/bin/env python3
"""STAGING ONLY: retained actor; never tests credential changes/factors/logout.
Writes a default preferences row for round-trip verification; remove this exact
row after execution if the actor had no preferences before. Never overwrite
an existing preference row: operator must verify the original baseline first.
"""
import asyncio,json,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
sys.path.insert(0,str(Path(__file__).resolve().parent))
from m0_authenticated_probe import ROOT,APPROVED_ORIGIN
async def main():
 Path('/tmp/browser/m3').mkdir(parents=True,exist_ok=True)
 m=json.loads(Path.home().joinpath('.cache/lovable-auth/session.json').read_text())
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True); c=await b.new_context(viewport={'width':1280,'height':1800}); page=await c.new_page(); unexpected=[]; errors=[]
  async def gate(route):
   u=urlsplit(route.request.url)
   if f'{u.scheme}://{u.netloc}' not in ['http://localhost:8080',APPROVED_ORIGIN]: unexpected.append(u.hostname);await route.abort()
   else:await route.continue_()
  await c.route('**/*',gate)
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto('http://localhost:8080');await page.evaluate('([k,v])=>localStorage.setItem(k,v)',[m['storage_key'],json.dumps(m['session'])]);await page.goto('http://localhost:8080/dashboard/account/security')
  await page.get_by_role('heading',name='Account & security',exact=True).wait_for(timeout=30000)
  await page.get_by_role('tab',name='Security',exact=True).click();await page.get_by_role('heading',name='Current session',exact=True).wait_for();await page.wait_for_timeout(1500)
  result=await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const u=await supabase.auth.getUser();const r=await supabase.rpc('account_security_summary_v1');const f=await supabase.auth.mfa.listFactors();return {user:!!u.data.user,error:u.error?.code,summary:r.data,summaryError:r.error?.code,factors:f.data?.totp?.length,factorError:f.error?.code}}''')
  assert result['user'] and not result.get('summaryError'),result
  print('PASS actual getUser + live session summary; fresh MFA:',result['summary']['fresh_mfa'],'factors:',result['factors'])
  print('PASS authenticated account security UI rendered')
  await page.screenshot(path='/tmp/browser/m3/security.png')
  await page.get_by_role('tab',name='Preferences',exact=True).click();await page.screenshot(path='/tmp/browser/m3/preferences.png');print('PASS preference controls loaded'); await page.get_by_role('button',name='Save preferences',exact=True).click(); await page.get_by_text('Preferences saved.',exact=True).wait_for(); await page.reload(); await page.get_by_role('tab',name='Preferences',exact=True).click(); assert await page.get_by_label('Language',exact=True).input_value()=='en-US'; print('PASS real preferences saved and read back after reload')
  await page.goto('http://localhost:8080/reset-password');await page.get_by_text('Open a valid password-recovery link to continue.').wait_for();assert await page.locator('input[type=password]').count()==0;print('PASS existing login cannot become recovery via route alone'); await page.goto('http://localhost:8080/reset-password#type=recovery'); await page.wait_for_timeout(1000); assert await page.locator('input[type=password]').count()==0; print('PASS forged recovery hash cannot authorize existing login');await page.screenshot(path='/tmp/browser/m3/recovery-denied.png')
  for path in ['/events/test/confirmation/test','/organizer/events/test/checkin','/organizer/events/test/attendees','/organizer/events/test/reports']:
   private=[]
   def observe(request):
    if any('/rest/v1/'+table in request.url for table in ['event_tickets','event_orders','event_ticket_tiers']):private.append(request.url)
   page.on('request',observe);await page.goto('http://localhost:8080'+path);await page.wait_for_timeout(500);assert not private;page.remove_listener('request',observe)
   print('PASS signed-in dormant route zero private requests:',path)
  await page.goto('http://localhost:8080/dashboard/account/security');await page.set_viewport_size({'width':390,'height':844});await page.get_by_role('heading',name='Account & security',exact=True).wait_for();assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth');await page.screenshot(path='/tmp/browser/m3/mobile.png');print('PASS mobile account page has no horizontal overflow')
  print('unexpected outside request hosts:',unexpected);print('runtime errors:',errors);assert not unexpected and not errors
  await b.close()
asyncio.run(main())
