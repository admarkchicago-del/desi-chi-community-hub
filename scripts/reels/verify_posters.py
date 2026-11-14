"""Localhost poster acceptance; ALL external requests intercepted. No connected writes.
Run through scripts/media-p0/isolated_run.py. SQL tests independently execute the real migrations.
"""
import asyncio, json, io, subprocess
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
OUT=Path('/tmp/browser/reel-posters');OUT.mkdir(parents=True,exist_ok=True)
RID='51000000-0000-0000-0000-000000000001';UID='11000000-0000-0000-0000-000000000001';AID='61000000-0000-0000-0000-000000000001'
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc=size=180x320:rate=12','-t','3','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'video.mp4'),'-y'],check=True)
def png(w,h):
 im=Image.new('RGB',(w,h),(40,140,120));ImageDraw.Draw(im).rectangle((10,10,w-10,h-10),outline=(245,210,60),width=8);b=io.BytesIO();im.save(b,format='PNG');return b.getvalue()
BYTES={'reel_poster':png(720,1280),'card_landscape':png(1280,720),'social_share':png(1200,630)}
async def run(browser,width,height):
 candidates=[];calls=[];deliveries=[];errors=[];approval_gate=False
 reel=dict(id=RID,user_id=UID,title='Synthetic poster acceptance',caption='',status='draft',source_type='upload',video_path='fixture/video.mp4',thumbnail_path=None,slug='synthetic-poster-acceptance',category='Community',hashtags=[],duration_seconds=3,updated_at='2026-11-14T00:00:00Z',city=None,state=None)
 def state():
  current=next((a['id'] for a in candidates if a['moderation']=='approved' and a['processing']=='ready'),None)
  return dict(reel_id=RID,status=reel['status'],source_type='upload',current_id=current,ready=bool(current),can_mutate=True,enforce_on_submit=False,enforce_on_approve=approval_gate,candidates=list(reversed(candidates)))
 async def route(rt):
  req=rt.request;u=urlparse(req.url)
  if u.hostname=='localhost' and u.port==8080:await rt.continue_();return
  headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
  if req.method=='OPTIONS':await rt.fulfill(status=200,headers=headers);return
  name=u.path.rsplit('/',1)[-1];args=req.post_data_json if req.method=='POST' and req.post_data and 'json' in req.headers.get('content-type','') else {};data=[];calls.append((name,args))
  if u.hostname=='fixture.test':
   if u.path.endswith('.mp4'):await rt.fulfill(status=200,headers=headers,content_type='video/mp4',body=(OUT/'video.mp4').read_bytes());return
   await rt.fulfill(status=200,headers=headers,content_type='image/png',body=BYTES['reel_poster']);return
  if req.method=='GET' and '/object/sign/reels/' in u.path:await rt.fulfill(status=200,headers=headers,content_type='video/mp4',body=(OUT/'video.mp4').read_bytes());return
  if name=='media-delivery':
   q=parse_qs(u.query);aid=q['asset'][0];variant=q['variant'][0];deliveries.append((aid,variant));assert aid==AID and variant in BYTES and reel['status']=='approved';await rt.fulfill(status=200,headers=headers,content_type='image/png',body=BYTES[variant]);return
  if name=='user':data=dict(id=UID,aud='authenticated',role='authenticated',user_metadata={},app_metadata={})
  elif name=='user_roles':data={'role':'admin'} if 'vnd.pgrst.object' in req.headers.get('accept','') else [{'role':'admin'}]
  elif name=='is_admin_user':data=True
  elif name in ['reels_creator_get','reels_creator_detail','reels_creator_list']:data=[reel]
  elif name=='reels':data=reel if 'vnd.pgrst.object' in req.headers.get('accept','') else [reel]
  elif name=='reel_poster_state_v1':data=state()
  elif name=='reels_admin_capabilities':data=[dict(can_view=True,can_review=True,can_commercial=False)]
  elif name=='admin_reels_detail':data=dict(reel=reel,creator=None,business=None,deal=None,event=None,news=None,open_reports=0,total_reports=0,duplicate_signals=dict(same_media=0,same_title=0,same_youtube=0))
  elif name=='media_attach_v1':data=args['_asset'];assert args['_record']==RID
  elif name=='reel_poster_provenance_set_v1':
   a=next(a for a in candidates if a['id']==args['_asset']);a['source']=args['_source'];a['selected_seconds']=args['_seconds'];data=None
  elif name=='media-director':
   action=args['action']
   if action=='upload':
    assert args['module']=='reels' and args['role']=='poster'
    aid=AID if not candidates else '61000000-0000-0000-0000-000000000002';candidates.append(dict(id=aid,version=1,moderation='pending',processing='uploaded',ready=False,created_at='2026-11-14T00:00:00Z',source=None,selected_seconds=None,can_cancel=True));data=dict(id=aid,version=1,preview='https://fixture.test/poster.png',width=720,height=1280)
   elif action=='preview':data=dict(preview='https://fixture.test/poster.png')
   else:
    a=next(a for a in candidates if a['id']==args['id']);assert args['version']==a['version'];a['processing']='ready'
    if action=='review':a['moderation']=args['decision'];a['ready']=args['decision']=='approved'
    data=dict(message='Intercepted media boundary, not real processing')
  elif '/storage/v1/object/sign/' in u.path:data={'signedURL':'/object/sign/reels/fixture/video.mp4?token=fixture'}
  elif name in ['media_public_asset_v1','media_public_variant_v1']:data=AID if reel['status']=='approved' else None
  elif name in ['reels_public_search','reels_public_feed','reels_public_detail']:data=[reel]
  elif name=='admin_reels_missing_posters_v1':data=dict(missing_count=0,total=0,items=[])
  await rt.fulfill(status=200,headers=headers,content_type='application/json',body=json.dumps(data))
 ctx=await browser.new_context(viewport={'width':width,'height':height},service_workers='block');await ctx.route('**/*',route);page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 await page.goto('http://localhost:8080');key=await page.evaluate("async()=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');return s.auth.storageKey}")
 fixture=dict(access_token='fixture.not-a-credential.token',refresh_token='fixture',expires_at=4102444800,expires_in=3600,token_type='bearer',user=dict(id=UID,aud='authenticated',role='authenticated',user_metadata={},app_metadata={}))
 await page.evaluate('([k,v])=>localStorage.setItem(k,v)',[key,json.dumps(fixture)])
 await page.goto('http://localhost:8080/dashboard/reels/'+RID)
 frame=page.get_by_role('button',name='Use current frame');await frame.wait_for();await page.wait_for_function("()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Use current frame')&&!b.disabled)")
 await frame.click();await page.get_by_text('Video frame ·',exact=False).wait_for();assert candidates[0]['source']=='video_frame';assert 0<=candidates[0]['selected_seconds']<3
 await page.reload();await page.get_by_text('Video frame ·',exact=False).wait_for();await page.get_by_role('button',name='Upload image',exact=True).click();await page.get_by_label('Upload Reel poster image').set_input_files(dict(name='synthetic.png',mimeType='image/png',buffer=BYTES['reel_poster']));await page.get_by_text('Uploaded image',exact=True).wait_for();await page.reload();await page.get_by_text('Uploaded image',exact=True).wait_for();await page.get_by_role('region',name='Reel poster',exact=True).screenshot(path=str(OUT/f'owner-{width}.png'))
 approval_gate=True;reel['status']='pending';await page.goto('http://localhost:8080/admin/reels/'+RID);await page.get_by_text('Approve and prepare the poster before publishing this Reel.',exact=True).wait_for();assert await page.get_by_role('button',name='Approve & publish').is_disabled();approval_gate=False;reel['status']='draft'
 await page.goto('http://localhost:8080/admin/reels/'+RID);await page.get_by_role('button',name='Prepare poster').first.click();await page.get_by_text('Poster review saved.',exact=False).wait_for();await page.get_by_role('button',name='Approve poster').first.click();await page.get_by_text('Poster review saved.',exact=False).wait_for();assert reel['status']=='draft'
 await page.goto('http://localhost:8080/admin/reels');await page.get_by_role('tab',name='Missing poster',exact=False).click();await page.get_by_text('Nothing here yet.',exact=True).wait_for();assert any(name=='admin_reels_missing_posters_v1' for name,args in calls)
 # Make fixture candidate order explicit. No shared record is changed.
 candidates[0]['moderation']='approved';candidates[0]['processing']='ready';candidates[0]['ready']=True;candidates[1]['moderation']='rejected';candidates[1]['processing']='uploaded';candidates[1]['ready']=False
 reel['status']='approved';await page.goto('http://localhost:8080/admin/reels/'+RID);await page.get_by_alt_text('Selected Reel poster').first.wait_for();await page.screenshot(path=str(OUT/f'staff-{width}.png'));assert not any(name=='admin_reels_approve' for name,args in calls)
 public=await browser.new_context(viewport={'width':width,'height':height},service_workers='block');await public.route('**/*',route);p=await public.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
 await p.goto('http://localhost:8080/reels?tab=explore');await p.get_by_role('link',name='Synthetic poster acceptance',exact=False).first.wait_for();img=p.locator(f'img[src*="asset={AID}"]').first;await img.wait_for();await img.evaluate('(i)=>i.decode()');dims=await img.evaluate('(i)=>({w:i.naturalWidth,h:i.naturalHeight,src:i.src})');assert dims['w']==720 and dims['h']==1280
 await p.get_by_role('link',name='Synthetic poster acceptance',exact=False).first.click();await p.wait_for_url('**/reels/synthetic-poster-acceptance');await p.locator('video').wait_for();await p.wait_for_function("()=>document.querySelector('video')?.readyState>=2");await p.screenshot(path=str(OUT/f'public-{width}.png'))
 # Actual canonical ResolvedMedia component, card shape as used by Home.
 await p.evaluate("async([id])=>{const R=await import('/node_modules/.vite/deps/react.js');const D=await import('/node_modules/.vite/deps/react-dom_client.js');const C=await import('/src/components/media/ResolvedMedia.tsx');const el=document.createElement('div');el.id='card-fixture';el.style.width='320px';el.style.aspectRatio='16/9';document.body.prepend(el);(D.createRoot??D.default.createRoot)(el).render((R.createElement??R.default.createElement)(C.default,{module:'reels',recordId:id,role:'poster',variant:'card_landscape',alt:'Home poster fixture',className:'w-full h-full object-cover'}));}",[RID])
 card=p.get_by_alt_text('Home poster fixture');await card.wait_for();await p.wait_for_function("()=>document.querySelector('#card-fixture img')?.src.includes('card_landscape')");await card.evaluate('(i)=>i.decode()');assert await card.evaluate('(i)=>i.naturalWidth===1280&&i.naturalHeight===720');assert not errors,errors
 assert any(name=='media_public_asset_v1' for name,args in calls);assert not any('original' in aid or aid!=AID for aid,var in deliveries)
 await card.screenshot(path=str(OUT/f'card-{width}.png'));await public.close();await ctx.close();return dict(width=width,height=height,frame_capture=True,manual_reload=True,staff_review_fixture=True,public_portrait=dims,landscape=[1280,720],private_delivery_count=0,page_errors=errors,passed=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);results=[]
  for width,height in [(1280,1800),(390,844)]:
   result=await run(browser,width,height);results.append(result);print(json.dumps(result),flush=True)
  await browser.close();(OUT/'results.json').write_text(json.dumps(results,indent=2))
asyncio.run(main())
