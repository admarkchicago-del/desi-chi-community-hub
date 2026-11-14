"""Isolated Reels browser regression against localhost. All external requests intercepted.
Run: python3 scripts/media-p0/isolated_run.py python3 scripts/reels/verify.py
Requires preinstalled Playwright/Chromium and ffmpeg. Evidence: /tmp/browser/reels.
"""
import asyncio,json,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright
OUT=Path('/tmp/browser/reels');OUT.mkdir(parents=True,exist_ok=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=teal:s=180x320:r=12','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','8','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','aac','-shortest',str(OUT/'fixture.mp4'),'-y'],check=True)
ROWS=[dict(id=f'90000000-0000-4000-8000-{i:012d}',slug=f'fixture-{i}',title=f'Fixture reel {i}',caption='Fixture caption',category='Community',hashtags=[],source_type='upload',video_path=f'fixture/{i}.mp4',thumbnail_path=None,duration_seconds=8,published_at=f'2026-11-{30-i:02d}T00:00:00Z') for i in range(1,29)]
async def run(browser,w,h,fixture):
 ctx=await browser.new_context(viewport={'width':w,'height':h},service_workers='block');page=await ctx.new_page();errors=[];warnings=[];stripe=[];counts=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:warnings.append({'type':m.type,'text':m.text}) if m.type in ['warning','error'] else None)
 page.on('request',lambda r:stripe.append(r.url) if 'stripe.com' in r.url else None)
 async def route(rt):
  req=rt.request;u=urlparse(req.url)
  if u.hostname in ['localhost','127.0.0.1']: await rt.continue_();return
  headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
  if req.method=='OPTIONS':await rt.fulfill(status=200,headers=headers);return
  data=[];name=u.path.rsplit('/',1)[-1];args=req.post_data_json if req.method=='POST' and 'application/json' in req.headers.get('content-type','') else {}
  if name=='reels_public_feed' and args.get('_category')=='Food':
   data=[]
  elif name=='reels_public_feed' and args.get('_category')=='Events':
   await rt.fulfill(status=503,headers=headers,content_type='application/json',body=json.dumps({'message':'isolated fixture outage'}));return
  elif name=='reels_public_feed':
   if args.get('_category')=='Business':await asyncio.sleep(1)
   start=next((i+1 for i,r in enumerate(ROWS) if r['id']==args.get('_cursor_id')),0);data=ROWS[start:start+args.get('_limit',8)]
  elif name=='reels_public_detail':data=[r for r in ROWS if r['slug']==args.get('_slug')]
  elif name=='reels_public_search':data=ROWS[:24]
  elif name=='media_public_asset_v1':data=None
  elif '/storage/v1/object/sign/' in u.path:data={'signedURL':'/object/sign/reels/'+u.path.rsplit('/',1)[-1]+'?token=fixture'}
  elif '/storage/v1/object/sign/' not in u.path and 'fixture.mp4' in u.path:pass
  if req.method=='GET' and '/object/sign/reels/' in u.path:
   await rt.fulfill(status=200,headers=headers,content_type='video/mp4',body=(OUT/'fixture.mp4').read_bytes());return
  await rt.fulfill(status=200,headers=headers,content_type='application/json',body=json.dumps(data))
 await ctx.route('**/*',route)
 result={'width':w,'height':h,'fixture':fixture,'errors':errors,'warnings':warnings,'stripe_requests':stripe}
 try:
  await page.goto('http://localhost:8080/reels',wait_until='domcontentloaded');await page.locator('[data-idx="0"]').wait_for(timeout=20000);await page.wait_for_timeout(1500)
  async def count():
   c=await page.evaluate('({loaded:document.querySelectorAll("video[src]").length,playing:[...document.querySelectorAll("video")].filter(v=>!v.paused).length})');counts.append(c);assert c['loaded']<=1 and c['playing']<=1,c
  await count()
  await page.screenshot(path=str(OUT/f'{w}-start.png'))
  result['heading_colors']=await page.locator('h1,h3').evaluate_all('(els)=>els.map(e=>getComputedStyle(e).color)')
  if fixture:
   async def contrast(name):
    button=page.get_by_role('button',name=name,exact=True).first
    colors=await button.evaluate('''b=>{const s=getComputedStyle(b),i=getComputedStyle(b.querySelector('svg'));return {background:s.backgroundColor,color:s.color,stroke:i.stroke,pressed:b.getAttribute('aria-pressed')}}''')
    def lum(rgb):
     import re
     values=[float(v)/255 for v in re.findall(r'[\d.]+',rgb)[:3]]
     values=[v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in values]
     return sum(v*c for v,c in zip(values,[0.2126,0.7152,0.0722]))
    a,b=lum(colors['background']),lum(colors['stroke']);colors['ratio']=(max(a,b)+0.05)/(min(a,b)+0.05)
    assert colors['stroke']==colors['color'] and colors['ratio']>=4.5,colors
    await button.screenshot(path=str(OUT/f'{w}-{colors["pressed"]}-audio.png'))
    return colors
   result['audio_off']=await contrast('Unmute video')
   await page.evaluate('window.reelsNode = document.querySelector("video")')
   await page.get_by_role('button',name='Pause video',exact=True).click()
   await page.get_by_role('button',name='Unmute video',exact=True).first.click()
   await page.wait_for_timeout(200)
   assert await page.locator('video').first.evaluate('v=>v.paused'), 'unmute resumed paused video'
   result['audio_on']=await contrast('Mute video')
   await page.get_by_role('button',name='Mute video',exact=True).first.click()
   await contrast('Unmute video')
   assert await page.get_by_role('button',name='Play video',exact=True).count()>=1
   await page.get_by_role('button',name='Play video',exact=True).first.click()
   await page.wait_for_timeout(200)
   await page.get_by_role('button',name='Unmute video',exact=True).first.click()
   for i in range(1,9):
    await page.locator(f'[data-idx="{i}"]').scroll_into_view_if_needed()
    await page.wait_for_function("i => {const v=document.querySelector('video'); return v === window.reelsNode && v.src.includes('/'+(i+1)+'.mp4') && !v.paused && !v.muted}",arg=i)
    assert await page.get_by_text('Tap for sound',exact=True).count()==0
    await count()
   result['same_node_audible_sources']=9
   await page.get_by_role('button',name='Mute video',exact=True).first.click()
   await page.locator('[data-idx="9"]').scroll_into_view_if_needed()
   await page.wait_for_function("() => {const v=document.querySelector('video');return v===window.reelsNode && v.src.includes('/10.mp4') && v.muted && !v.paused}")
   await page.locator('[data-idx="8"]').scroll_into_view_if_needed()
   await page.wait_for_function("() => document.querySelector('video').src.includes('/9.mp4')")
   await page.wait_for_timeout(500)
   await page.get_by_role('link',name='Fixture reel 9',exact=True).click();await page.get_by_role('link',name='Back to Reels',exact=True).click();await page.wait_for_timeout(1200)
   result['restored_index']=await page.evaluate('Math.round(document.querySelector("[data-idx]").parentElement.scrollTop/innerHeight)')
   assert result['restored_index']==8,result
   await page.get_by_role('link',name='Search reels',exact=True).click();await page.wait_for_timeout(400);assert await page.locator('video').count()==0;await page.get_by_role('button',name='More reels',exact=True).click();await page.wait_for_timeout(300);assert await page.locator('a[href^="/reels/fixture-"]').count()==28;await page.get_by_role('link',name='Shorts',exact=True).click();await page.wait_for_timeout(1200)
   result['explore_restored_index']=await page.evaluate('Math.round(document.querySelector("[data-idx]").parentElement.scrollTop/innerHeight)');assert result['explore_restored_index']==8
   await count()
   # Keep the authorized node at a stale ninth position, then replace canonical
   # results with empty/error/loading states. Hidden must mean zero scroll box.
   await page.evaluate('window.reelsNode = document.querySelector("video")')
   if await page.get_by_role('button',name='Unmute video',exact=True).count():
    await page.get_by_role('button',name='Unmute video',exact=True).first.click()
   async def hidden_state(label):
    await page.wait_for_function('''() => {const v=document.querySelector('video'),l=v?.closest('[hidden]');return v===window.reelsNode && v.paused && l && getComputedStyle(l).display==='none'}''')
    state=await page.locator('video').evaluate('''v=>{const l=v.closest('[hidden]'),s=l.parentElement;return {box:l.getBoundingClientRect().height,scroll:s.scrollHeight,height:s.clientHeight,hidden:l.getAttribute('aria-hidden'),titles:[...s.querySelectorAll('[data-idx]')].length}}''')
    assert state['box']==0 and state['scroll']<=state['height'] and state['hidden']=='true' and state['titles']==0,state
    assert await page.get_by_role('button',name='Mute video',exact=True).count()==0
    assert await page.get_by_role('link',name='Fixture reel 9',exact=True).count()==0
    await page.screenshot(path=str(OUT/f'{w}-{label}.png'))
    return state
   async def return_audible():
    await page.get_by_role('tab',name='All',exact=True).click()
    await page.wait_for_function("() => {const v=document.querySelector('video');return v===window.reelsNode && !v.paused && !v.muted && v.readyState===4 && !v.closest('[hidden]')}")
    assert await page.get_by_text('Tap for sound',exact=True).count()==0
   await page.get_by_role('tab',name='Food',exact=True).click()
   await page.get_by_role('heading',name='No Food reels yet',exact=True).wait_for()
   result['empty_layer']=await hidden_state('empty');await return_audible()
   await page.get_by_role('tab',name='Events',exact=True).click()
   await page.get_by_role('button',name='Try again',exact=True).wait_for()
   result['error_layer']=await hidden_state('error')
   await page.get_by_role('button',name='Try again',exact=True).click()
   await page.get_by_role('button',name='Try again',exact=True).wait_for();await return_audible()
   await page.get_by_role('tab',name='Business',exact=True).click()
   await page.get_by_text('Loading reels',exact=True).wait_for(state='attached')
   result['loading_layer']=await hidden_state('loading')
   await page.wait_for_function("() => {const v=document.querySelector('video');return v===window.reelsNode && !v.paused && !v.muted && v.readyState===4 && !v.closest('[hidden]')}")
   await count()
  else:
   for i in range(1,9):
    await page.locator(f'[data-idx="{i}"]').scroll_into_view_if_needed(timeout=15000);await page.wait_for_timeout(400);await count()
  result['overflow']=await page.evaluate('document.documentElement.scrollWidth>innerWidth');assert not result['overflow'];assert not errors;assert not stripe
  result['post_name']=await page.get_by_role('link',name='Post a reel',exact=True).count();assert result['post_name']==1
  result['counts']=counts;result['passed']=True
  await page.screenshot(path=str(OUT/f'{w}-{"fixture" if fixture else "public"}.png'))
 except Exception as e:
  result['passed']=False;result['failure']=str(e);result['counts']=counts;await page.screenshot(path=str(OUT/f'{w}-failure.png'))
 await ctx.close();return result
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);results=[]
  for w,h in [(360,800),(390,844),(430,932),(1280,1800)]:
   for fixture in [True]:
    r=await run(browser,w,h,fixture);results.append(r);print(w,fixture,r['passed'],r.get('failure','')[:250],flush=True)
  await browser.close()
 (OUT/'results.json').write_text(json.dumps(results,indent=2));print(sum(r['passed'] for r in results),'/',len(results));raise SystemExit(0 if all(r['passed'] for r in results) else 1)
asyncio.run(main())
