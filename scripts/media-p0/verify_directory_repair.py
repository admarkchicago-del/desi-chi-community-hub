"""Credential-stripped, fully intercepted Directory Photos/review evidence; not live processing certification."""
import asyncio,json,base64,io
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image,ImageDraw
from playwright.async_api import async_playwright
OUT=Path('/tmp/browser/directory-repair');UID='54000000-0000-4000-8000-000000000099';BID='20000000-0000-0000-0000-000000000001'
image=Image.new('RGBA',(1200,300),(0,0,0,0));draw=ImageDraw.Draw(image);draw.rectangle((4,4,1195,295),outline=(0,90,70,255),width=10);draw.text((20,130),'QA ONLY - FULL WIDTH LOGO',(0,90,70,255));buffer=io.BytesIO();image.save(buffer,format='PNG');PNG=buffer.getvalue();(OUT/'qa-wide-logo.png').write_bytes(PNG)
cover=Image.new('RGBA',(1280,720),(80,160,190,255));cover.save(OUT/'qa-cover.png')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True);results=[]
  for width,height in [(1280,1800),(390,844)]:
   context=await browser.new_context(viewport={'width':width,'height':height},service_workers='block');page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   assets=[];actions=[];steps={}
   business={'id':BID,'owner_id':UID,'name':'SYNTHETIC QA ONLY Directory images','slug':'qa-only','category':'QA ONLY','status':'draft','logo':None,'cover_image':None,'gallery':['https://fixture.test/logo.png'],'plan':'free','hours':{},'social_links':{},'tags':[]}
   async def route(rt):
    req=rt.request;u=urlparse(req.url)
    if u.hostname=='localhost':await rt.continue_();return
    headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
    if req.method=='OPTIONS':await rt.fulfill(status=200,headers=headers);return
    if u.hostname=='fixture.test':await rt.fulfill(status=200,headers=headers,content_type='image/png',body=PNG);return
    name=u.path.rsplit('/',1)[-1];data=[];status=200
    if name.startswith('user_roles?'):name='user_roles'
    if name=='user':data={'id':UID,'aud':'authenticated','role':'authenticated','user_metadata':{},'app_metadata':{}}
    elif name=='user_roles':data={'role':'admin'} if 'vnd.pgrst.object' in req.headers.get('accept','') else [{'role':'admin'}]
    elif name=='businesses':
     assert req.method in ['GET','HEAD'], 'No listing mutation in fixture check';data=[business]
    elif name=='media_assets':data=assets
    elif name=='is_admin_user':data=True
    elif name=='media_attach_v1':data=req.post_data_json['_asset']
    elif name=='media_public_asset_v1':data=None
    elif name=='media-director':
     body=req.post_data_json;action=body['action'];actions.append(body)
     if action=='upload':
      aid=f'30000000-0000-0000-0000-{len(assets)+1:012d}';a={'id':aid,'source_module':'directory','source_record_id':BID,'media_role':body['role'],'asset_version':1,'moderation_state':'pending','processing_state':'uploaded','created_at':f'2026-11-13T23:{len(assets):02d}:00Z','variants':{}};assets.insert(0,a);data={'id':aid,'version':1,'width':1200,'height':300,'preview':'https://fixture.test/logo.png'}
     elif action=='preview':data={'preview':'https://fixture.test/logo.png'}
     elif action in ['review','process']:
      a=next(a for a in assets if a['id']==body['id']);assert a['asset_version']==body['version']
      key=(a['id'],action);steps[key]=steps.get(key,0)+1;count=2 if a['media_role']=='logo' else 4
      if steps[key]<count:
       assert a['moderation_state']=='pending';status=202;data={'continue_processing':True,'remaining':count-steps[key]}
      else:
       a['processing_state']='ready';a['variants']={'logo_square':{'path':'fixture/logo.png','version':1},'social_share':{'path':'fixture/share.png','version':1}};
       if action=='review':a['moderation_state']=body['decision']
       data={'message':'Fixture prepared'}
    await rt.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(data))
   await context.route('**/*',route)
   await page.goto('http://localhost:8080');fixture={'access_token':'fixture.not-a-credential.token','refresh_token':'fixture','expires_at':4102444800,'expires_in':3600,'token_type':'bearer','user':{'id':UID,'aud':'authenticated','role':'authenticated','user_metadata':{},'app_metadata':{}}};await page.evaluate('([k,v])=>localStorage.setItem(k,v)',['sb-bcimdzwqgpkrfexutmoo-auth-token',json.dumps(fixture)])
   owner=f'http://localhost:8080/dashboard/businesses?business={BID}&tab=photos'
   await page.goto(owner);await page.get_by_text('No attached uploads',exact=True).first.wait_for()
   await page.get_by_label('Upload logo',exact=True).set_input_files(str(OUT/'qa-wide-logo.png'))
   await page.get_by_alt_text('logo pending candidate').wait_for()
   await page.get_by_label('Upload cover photo',exact=True).set_input_files(str(OUT/'qa-cover.png'))
   await page.get_by_alt_text('cover pending candidate').wait_for();await page.reload();await page.get_by_alt_text('logo pending candidate').wait_for();await page.get_by_alt_text('cover pending candidate').wait_for()
   assert await page.get_by_alt_text('Business gallery photo').evaluate('(el)=>getComputedStyle(el).objectFit')=='contain'
   assert await page.get_by_alt_text('logo pending candidate').evaluate('(el)=>getComputedStyle(el).objectFit')=='contain'
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
   await page.screenshot(path=str(OUT/f'owner-{width}.png'))
   await page.goto('http://localhost:8080/admin/directory');await page.get_by_role('button',name='Review images',exact=True).click();await page.get_by_role('dialog').wait_for();await page.get_by_alt_text('logo pending candidate').wait_for()
   await page.get_by_role('region',name='logo photos').get_by_role('button',name='Approve image',exact=True).click();await page.get_by_alt_text('Current logo').wait_for()
   await page.get_by_role('region',name='cover photos').get_by_role('button',name='Approve image',exact=True).click();await page.get_by_alt_text('Current cover').wait_for()
   assert len([a for a in actions if a['action']=='review'])==6
   assert business['status']=='draft'
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
   await page.screenshot(path=str(OUT/f'staff-{width}.png'))
   await page.get_by_role('button',name='Return to listing').click()
   await page.goto(owner);await page.get_by_alt_text('Current logo').wait_for();await page.get_by_label('Upload logo',exact=True).set_input_files(str(OUT/'qa-wide-logo.png'));await page.get_by_alt_text('logo pending candidate').wait_for();await page.reload();await page.get_by_alt_text('Current logo').wait_for();await page.get_by_alt_text('logo pending candidate').wait_for()
   assert not errors,errors
   results.append({'width':width,'fixture_only':True,'upload_reload_review_replacement':True,'bounded_logo_cover_review_requests':6,'listing_status':business['status'],'page_errors':len(errors),'mutations':'intercepted only; worker/SQL not executed'})
   await context.close()
  await browser.close();(OUT/'fixture-results.json').write_text(json.dumps(results,indent=2));print(json.dumps(results))
asyncio.run(main())
