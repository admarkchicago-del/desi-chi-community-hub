"""H5.3 isolated UI evidence. Run through scripts/media-p0/isolated_run.py.
All external requests are intercepted; the session is a noncredential fixture.
"""
import asyncio,json
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright
OUT=Path('/tmp/browser/h53')
OUT.mkdir(parents=True,exist_ok=True)
ID='53000000-0000-4000-8000-000000000099'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  results=[]
  for width,height in [(1280,1800),(390,844)]:
   ctx=await browser.new_context(viewport={'width':width,'height':height},service_workers='block');page=await ctx.new_page();errors=[];transport=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def route(rt):
    req=rt.request;u=urlparse(req.url)
    if u.hostname=='localhost':await rt.continue_();return
    headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
    if req.method=='OPTIONS':await rt.fulfill(status=200,headers=headers);return
    if '/functions/' in u.path or 'track' in u.path:transport.append(u.path)
    name=u.path.rsplit('/',1)[-1];data=[]
    if name=='user_roles':data={'role':'admin'} if 'vnd.pgrst.object' in req.headers.get('accept','') else [{'role':'admin'}]
    elif name=='user':data={'id':ID,'aud':'authenticated','role':'authenticated','user_metadata':{},'app_metadata':{}}
    elif name=='analytics_settings_get_v1':data={'ingest_enabled':False,'environment':'production','retention_days':180,'updated_at':'2026-11-07T00:00:00Z'}
    elif name=='discovery_ingestion_readiness_v1':data={'ingest_enabled':False,'gateway_ready':True,'normal_events':0,'canary_events':0,'last_canary':None,'origins':[{'id':'preview','origin':'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app','environment':'preview','enabled':True,'collection_allowed':False,'canary_active':False},{'id':'production','origin':'https://desiheraldusa.lovable.app','environment':'production','enabled':True,'collection_allowed':False,'canary_active':False}]}
    elif name=='admin_permissions':data=['view_analytics']
    await rt.fulfill(status=200,headers=headers,content_type='application/json',body=json.dumps(data))
   await ctx.route('**/*',route)
   await page.goto('http://localhost:8080')
   # Deliberately noncredential fixture only, with all external requests intercepted.
   session={'access_token':'fixture.not-a-credential.token','refresh_token':'fixture','expires_at':4102444800,'expires_in':3600,'token_type':'bearer','user':{'id':ID,'aud':'authenticated','role':'authenticated','user_metadata':{},'app_metadata':{}}}
   await page.evaluate('([k,v])=>localStorage.setItem(k,v)',['sb-bcimdzwqgpkrfexutmoo-auth-token',json.dumps(session)])
   await page.goto('http://localhost:8080/admin/discovery-measurement',wait_until='domcontentloaded');await page.get_by_text('Preview canary audit',exact=True).wait_for(timeout=15000)
   assert await page.get_by_text('No connected preview canary has run.',exact=True).count()==1
   assert await page.get_by_text('Global collection: OFF',exact=False).count()==1
   assert await page.get_by_role('button',name='Resume|Pause|Activate').count()==0
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
   await page.screenshot(path=str(OUT/f'admin-fixture-{width}.png'))
   for path in ['/','/search?q=restaurants']:
    await page.goto('http://localhost:8080'+path,wait_until='domcontentloaded');await page.wait_for_timeout(700)
    assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
   await page.screenshot(path=str(OUT/f'search-fixture-{width}.png'))
   assert not errors,errors
   results.append({'width':width,'admin_fixture':True,'home_search':True,'page_errors':errors,'intercepted_measurement_requests':len(transport)})
   await ctx.close()
  await browser.close()
  (OUT/'results.json').write_text(json.dumps(results,indent=2));print(json.dumps(results))
asyncio.run(main())
