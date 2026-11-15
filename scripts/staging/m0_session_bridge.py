import asyncio,json,os,base64
from pathlib import Path
from playwright.async_api import async_playwright
from m0_authenticated_probe import ROOT  # exact-origin preflight before browser networking
ORIGIN='https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud'
async def main():
 minted=json.loads(Path('/root/.cache/lovable-auth/session.json').read_text()); sess=minted['session']
 claims=json.loads(base64.urlsafe_b64decode(sess['access_token'].split('.')[1]+'==='))
 assert claims['iss'] in (ORIGIN+'/auth/v1','https://aixgvkpakcwjudcrofxb.supabase.co/auth/v1')
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True); c=await b.new_context(viewport={'width':1280,'height':1800}); page=await c.new_page()
  await page.goto('http://localhost:8080'); await page.evaluate('([k,v])=>localStorage.setItem(k,v)',[minted['storage_key'],json.dumps(sess)])
  await page.goto('http://localhost:8080/dashboard'); await page.wait_for_timeout(2000)
  result=await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const {data,error}=await supabase.auth.getUser();const s=await supabase.auth.getSession();const r=await supabase.rpc('events_my_organizers');return {userId:data.user?.id,error:!!error,session:!!s.data.session,rpcError:r.error?.code,count:r.data?.length}}''')
  assert result['userId']==sess['user']['id'] and not result['error'] and result['session'] and not result.get('rpcError')
  print('PASS supported current-account session verified by provider getUser, current session and authenticated owner RPC; owner rows:',result['count'])
  print('PASS issuer matches staging backend; identity matches session actor (identity redacted)')
  await page.screenshot(path='/tmp/browser/m0-session/bridge.png'); print('URL',page.url)
  await b.close()
asyncio.run(main())
