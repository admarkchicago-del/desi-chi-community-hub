import asyncio,json,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
from m0_authenticated_probe import ROOT  # exact-origin preflight before browser networking
ORIGIN='https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud'
async def main():
 phase=sys.argv[1]; minted=json.loads(Path('/root/.cache/lovable-auth/session.json').read_text()); sess=minted['session']; requests=[]; blocked=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True); c=await b.new_context(viewport={'width':1280,'height':1800})
  async def guard(route):
   u=route.request.url
   if u.startswith(('data:','blob:')) or urlsplit(u).netloc=='localhost:8080' or u.startswith(ORIGIN+'/'): await route.continue_()
   else: blocked.append(urlsplit(u).netloc); await route.abort()
  await c.route('**/*',guard); page=await c.new_page();page.on('request',lambda r: requests.append(r.url))
  await page.goto('http://localhost:8080');await page.evaluate('([k,v])=>localStorage.setItem(k,v)',[minted['storage_key'],json.dumps(sess)])
  async def visit(path):
   await page.goto('http://localhost:8080'+path);await page.wait_for_timeout(1600)
  if phase=='member':
   await visit('/dashboard'); assert '/dashboard' in page.url
   await visit('/dashboard/events/organizer');
   if await page.get_by_text('M0 Session UI Created',exact=True).count()==0: await page.get_by_role('button',name='New organizer',exact=True).click()
   if await page.get_by_role('button',name='Create organizer',exact=True).count(): await page.get_by_label('Organizer name *').fill('M0 Session UI Created')
   if await page.get_by_role('button',name='Create organizer',exact=True).count(): await page.get_by_label('Contact email (private)').fill('ui@example.invalid')
   if await page.get_by_role('button',name='Create organizer',exact=True).count(): await page.get_by_role('button',name='Create organizer',exact=True).click()
   await page.get_by_text('M0 Session UI Created',exact=True).wait_for()
   await page.get_by_role('button',name='Edit',exact=True).click()
   await page.get_by_label('Organizer name *').fill('M0 Session UI Created')
   await page.get_by_label('About (public)').fill('M0 UI edit persisted')
   await page.get_by_role('button',name='Save changes',exact=True).click()
   await page.wait_for_timeout(1800);await page.reload();await page.get_by_text('M0 UI edit persisted',exact=True).wait_for()
   await page.screenshot(path='/tmp/browser/m0-session/owner-ui.png')
   print('PASS /dashboard, /dashboard/events/organizer create/edit and persisted profile readback')
  if phase=='admin':
   await visit('/admin/events/activation');await page.get_by_role('tab',name='Organizers',exact=True).click()
   row=page.get_by_role('row').filter(has_text='M0 Session Owner');await row.get_by_role('button',name='Suspend',exact=True).click()
   await page.wait_for_timeout(1800);await page.get_by_role('tab',name='Organizers',exact=True).click();await row.get_by_text('suspended',exact=True).wait_for();print('PASS staff UI suspend readback')
   await row.get_by_role('button',name='Verify',exact=True).click();await page.wait_for_timeout(1800);await page.get_by_role('tab',name='Organizers',exact=True).click();await row.get_by_text('verified',exact=True).wait_for()
   await page.screenshot(path='/tmp/browser/m0-session/admin-ui.png');print('PASS /admin/events/activation organizer review, verify/activate readback')
   await visit('/admin/events');await page.get_by_role('tab',name='Organizers',exact=True).click()
   await page.get_by_role('row').filter(has_text='M0 Session Owner').wait_for();print('PASS /admin/events organizer contacts UI')
  if phase in ('owner','admin','removed'):
   for path in ['/events/m0-session-published/confirmation/e1000000-0000-4000-8000-000000000001','/organizer/events/c1000000-0000-4000-8000-000000000001/checkin','/organizer/events/c1000000-0000-4000-8000-000000000001/attendees','/organizer/events/c1000000-0000-4000-8000-000000000001/reports']:
    requests.clear();await visit(path)
    assert not any('/rest/v1/'+t in u for u in requests for t in ['event_orders','event_tickets','event_ticket_tiers'])
    assert await page.get_by_role('heading',name="Ticketing isn't available yet").count()==1
    print('PASS',path,'zero dormant-data requests')
   await visit('/events');await page.get_by_text('M0 Session Published',exact=True).first.wait_for();print('PASS public events list')
   await visit('/events/m0-session-published');assert await page.get_by_text('M0 Session Published',exact=True).count()>0
   await visit('/events/m0-session-published/tickets');link=page.locator('a[href="https://example.invalid/register"]');await link.wait_for();assert await link.get_attribute('target')=='_blank';print('PASS published detail/registration href inspected, not followed')
  if phase=='removed':
   await visit('/admin/events/activation');assert await page.get_by_role('button',name='Verify',exact=True).count()==0;print('PASS removed admin role: privileged UI inaccessible after fresh navigation')
  assert not blocked,blocked
  print('PASS outbound requests restricted to localhost and approved staging only')
  await b.close()
asyncio.run(main())
