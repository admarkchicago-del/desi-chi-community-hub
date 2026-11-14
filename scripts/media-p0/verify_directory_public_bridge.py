"""Localhost UI + intercepted public boundary only; never executes connected SQL/Edge.
Run through isolated_run.py. SQL counterpart: directoryMediaRepairSql.test.ts.
"""
import asyncio, io, json
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

OUT = Path('/tmp/browser/directory-public-bridge')
OUT.mkdir(parents=True, exist_ok=True)
UID = '54000000-0000-4000-8000-000000000099'
BID = '21000000-0000-0000-0000-000000000001'
LOGO = '31000000-0000-0000-0000-000000000001'
COVER = '31000000-0000-0000-0000-000000000002'
PENDING = '31000000-0000-0000-0000-000000000003'
GUARD = 'Approved media variants required before publication'

def png(image):
    buffer = io.BytesIO(); image.save(buffer, format='PNG'); return buffer.getvalue()

wide = Image.new('RGBA', (1200, 300))
draw = ImageDraw.Draw(wide)
draw.rectangle((4, 4, 1195, 295), outline=(0, 90, 70, 255), width=10)
draw.text((20, 130), 'ISOLATED QA FULL WIDTH LOGO', fill=(0, 90, 70, 255))
square = Image.new('RGBA', (512, 512)); square.alpha_composite(wide.resize((512, 128)), (0, 192))
cover = Image.new('RGB', (1280, 720), (80, 160, 190))
ImageDraw.Draw(cover).rectangle((100, 250, 1180, 470), fill=(240, 225, 100))
BYTES = {'logo_square': png(square), 'card_landscape': png(cover), 'social_share': png(cover.resize((1200, 630)))}

def asset(aid, role, time):
    return dict(id=aid, source_module='directory', source_record_id=BID, media_role=role,
                asset_version=1, moderation_state='pending', processing_state='uploaded',
                created_at=time, variants={})

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        results = []
        for width, height in [(1280, 1800), (390, 844)]:
            assets = [asset(LOGO, 'logo', '2026-11-13T00:00:00Z'), asset(COVER, 'cover', '2026-11-13T00:00:00Z')]
            business = dict(id=BID, owner_id=UID, name='ISOLATED QA Directory bridge', slug='isolated-qa-bridge',
                            category='QA ONLY', status='submitted', logo=f'media-asset:{LOGO}',
                            cover_image=f'media-asset:{COVER}', gallery=[], plan='free', hours={},
                            social_links={}, tags=[], city='Dallas', state='TX', description='Synthetic acceptance fixture',
                            rating=0, reviews_count=0, verified=False, featured=False)
            actions, statuses, deliveries, public_calls, failures = [], [], [], [], []
            is_public = lambda: business['status'] in ['approved', 'published']
            async def route(rt):
                req = rt.request; u = urlparse(req.url)
                if u.hostname == 'localhost' and u.port == 8080:
                    await rt.continue_(); return
                headers = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-range': '0-0/1'}
                if req.method == 'OPTIONS':
                    await rt.fulfill(status=200, headers=headers); return
                name = u.path.rsplit('/', 1)[-1]; data = []; status = 200
                body = req.post_data_json if req.method in ['POST', 'PATCH'] and req.post_data else {}
                if u.hostname == 'fixture.test':
                    assert u.path.startswith('/private/'), 'Unexpected fixture image'
                    aid = u.path.split('/')[-1].split('.')[0]
                    image_bytes = png(wide) if aid == LOGO else BYTES['card_landscape']
                    await rt.fulfill(status=200, headers=headers, content_type='image/png', body=image_bytes); return
                if name == 'media-delivery':
                    q = parse_qs(u.query); aid = q['asset'][0]; variant = q['variant'][0]
                    deliveries.append((aid, variant))
                    assert is_public() and aid in [LOGO, COVER] and variant in BYTES, 'Original/pending/ineligible media requested'
                    assert (aid == LOGO) == (variant == 'logo_square'), 'Wrong asset role/variant delivery'
                    await rt.fulfill(status=200, headers=headers, content_type='image/png', body=BYTES[variant]); return
                if name == 'user': data = dict(id=UID, aud='authenticated', role='authenticated', user_metadata={}, app_metadata={})
                elif name == 'user_roles': data = {'role':'admin'} if 'vnd.pgrst.object' in req.headers.get('accept','') else [{'role':'admin'}]
                elif name == 'is_admin_user': data = True
                elif name == 'businesses':
                    if req.method == 'PATCH':
                        target = body['status']; statuses.append(target)
                        refs = [business['logo'][12:], business['cover_image'][12:]]
                        blocked = any(a['moderation_state'] != 'approved' or a['processing_state'] != 'ready' for a in assets if a['id'] in refs)
                        if target in ['approved', 'published'] and blocked:
                            status = 400; data = dict(code='P0001', message=GUARD, details=None, hint=None)
                        else: business['status'] = target; data = None
                    elif 'id' in parse_qs(u.query) and parse_qs(u.query)['id'][0].startswith('neq.'):
                        data = []
                    else:
                        data = business if 'vnd.pgrst.object' in req.headers.get('accept','') else [business]
                elif name == 'media_assets': data = sorted(assets, key=lambda a:a['created_at'], reverse=True)
                elif name in ['media_public_asset_v1', 'media_public_variant_v1']:
                    public_calls.append((name, body)); data = (LOGO if body['_role'] == 'logo' else COVER) if is_public() else None
                elif name == 'media-director':
                    actions.append(body); aid = body['id']; a = next(a for a in assets if a['id'] == aid)
                    if body['action'] == 'preview': data = {'preview': f'https://fixture.test/private/{aid}.png'}
                    elif body['action'] in ['review', 'process']:
                        assert body['version'] == a['asset_version']
                        a['processing_state'] = 'ready'
                        a['variants'] = {v:{'path':f'fixture/{aid}/{v}.png','version':1} for v in (['logo_square','social_share'] if aid == LOGO else ['card_landscape','social_share'])}
                        if body['action'] == 'review': a['moderation_state'] = body['decision']
                        data = {'message':'Intercepted fixture review, not real processor'}
                    else: raise AssertionError('Unexpected Edge operation')
                elif name in ['directory_search', 'directory_search_v1']: data = [business]
                # All other external reads/telemetry are locally fulfilled; nothing leaves the browser.
                await rt.fulfill(status=status, headers=headers, content_type='application/json', body=json.dumps(data))

            context = await browser.new_context(viewport={'width':width,'height':height}, service_workers='block')
            await context.route('**/*', route)
            page = await context.new_page(); page.on('pageerror', lambda e: failures.append(str(e)))
            await page.goto('http://localhost:8080')
            fixture = dict(access_token='fixture.not-a-credential.token', refresh_token='fixture', expires_at=4102444800,
                           expires_in=3600, token_type='bearer', user=dict(id=UID,aud='authenticated',role='authenticated',user_metadata={},app_metadata={}))
            # Discover the browser-shipped key name only; never load a real session or credentials.
            key = await page.evaluate("async()=>{const {supabase:s}=await import('/src/integrations/supabase/client.ts');return s.auth.storageKey}")
            await page.evaluate('([k,v])=>localStorage.setItem(k,v)', [key,json.dumps(fixture)])
            await page.goto('http://localhost:8080/admin/directory')
            row = page.get_by_role('row').filter(has_text=business['name'])
            for target in ['approved','published']:
                await row.get_by_role('combobox').click(); await page.get_by_role('option',name=target,exact=True).click()
                await page.get_by_text('ISOLATED QA Directory bridge: image review blocks this status change.',exact=False).last.wait_for()
                dialog = page.get_by_role('dialog'); await dialog.wait_for()
                assert business['status'] == 'submitted'
                for role, aid in [('logo',LOGO),('cover',COVER)]:
                    region = dialog.get_by_role('region',name=f'{role} photos')
                    await region.get_by_text(f'Listing slot reference · review first · {role}',exact=True).wait_for()
                    assert any(a['id'] == aid and a['action'] == 'preview' for a in actions)
                await page.screenshot(path=str(OUT/f'blocked-{target}-{width}.png'))
                await dialog.get_by_role('button',name='Return to listing').click()
            await row.get_by_role('button',name='Review images',exact=True).click()
            for role, aid in [('logo',LOGO),('cover',COVER)]:
                region = page.get_by_role('region',name=f'{role} photos')
                await region.get_by_role('button',name='Approve image',exact=True).click()
                await page.get_by_alt_text(f'Current {role}').wait_for()
                assert any(a['action']=='review' and a['id']==aid and a['version']==1 for a in actions)
            assert business['status']=='submitted'
            await page.get_by_role('button',name='Return to listing').click()
            for target in ['approved','published']:
                await row.get_by_role('combobox').click(); await page.get_by_role('option',name=target,exact=True).click()
                await row.get_by_role('combobox').filter(has_text=target).wait_for()
                assert business['status']==target
            # Separate fixture-only rejected-reference edge; no automatic reassignment.
            business['status']='submitted'
            assets[0]['moderation_state']='rejected'
            replacement=asset(PENDING,'logo','2026-11-13T01:00:00Z')
            replacement.update(moderation_state='approved',processing_state='ready',variants={'logo_square':{'path':'fixture/replacement.png','version':1}})
            assets.insert(0,replacement)
            await page.reload()
            await row.get_by_role('combobox').click(); await page.get_by_role('option',name='approved',exact=True).click()
            await page.get_by_role('dialog').wait_for()
            await page.get_by_alt_text('logo rejected candidate').wait_for()
            assert business['logo']==f'media-asset:{LOGO}' and business['status']=='submitted'
            assert await page.get_by_role('button',name='Assign',exact=False).count()==0
            await page.screenshot(path=str(OUT/f'rejected-edge-{width}.png'))
            # Restore boundary state only, keeping the edge distinct from certification.
            assets.remove(replacement)
            next(a for a in assets if a['id']==LOGO)['moderation_state']='approved'
            business['status']='published'
            assets.insert(0,asset(PENDING,'logo','2026-11-13T01:00:00Z'))
            await page.screenshot(path=str(OUT/f'approved-{width}.png'))
            await context.close()

            anonymous = await browser.new_context(viewport={'width':width,'height':height},service_workers='block')
            await anonymous.route('**/*',route)
            public = await anonymous.new_page(); public.on('pageerror', lambda e: failures.append(str(e)))
            public.on('request', lambda r: failures.append('private/original requested') if '/private/' in r.url or '/original.' in r.url or '/object/sign/' in r.url or '/media-director' in r.url else None)
            # Equivalent canonical public route is used; no synthetic launcher page.
            await public.goto('http://localhost:8080/directory/isolated-qa-bridge')
            await public.get_by_role('heading',name=business['name'],exact=True).wait_for()
            assert await public.evaluate('(k)=>localStorage.getItem(k)', key) is None
            for aid,variant,size,fit in [(LOGO,'logo_square',[512,512],'contain'),(COVER,'card_landscape',[1280,720],'cover')]:
                img = public.locator(f'img[src*="asset={aid}"][src*="variant={variant}"]').first
                await img.wait_for(state='attached')
                # Mobile logo is intentionally hidden by the existing design; still verify bytes/resolver.
                await img.evaluate("el=>new Promise((ok,no)=>{el.loading='eager';if(el.complete&&el.naturalWidth)ok();else{el.onload=ok;el.onerror=no}})")
                assert await img.evaluate('el=>[el.naturalWidth,el.naturalHeight]') == size
                assert await img.evaluate('el=>getComputedStyle(el).objectFit') == fit
            meta = public.locator('meta[property="og:image"]')
            await public.wait_for_function("document.querySelector('meta[property=\"og:image\"]')?.content.includes('variant=social_share')")
            assert f'asset={COVER}' in await meta.get_attribute('content')
            assert await public.locator('meta[property="og:image:type"]').get_attribute('content') == 'image/png'
            # Fetch only intercepted social bytes, not a connected Edge invocation.
            assert await public.evaluate("async()=>{const u=document.querySelector('meta[property=\"og:image\"]').content;const r=await fetch(u);const b=await createImageBitmap(await r.blob());return r.ok&&b.width===1200&&b.height===630}")
            assert (COVER,'card_landscape') in deliveries and (LOGO,'logo_square') in deliveries
            assert all(aid != PENDING for aid,v in deliveries)
            assert not await public.evaluate('document.documentElement.scrollWidth>innerWidth')
            await public.screenshot(path=str(OUT/f'public-{width}.png'))
            assert not failures,failures
            results.append(dict(width=width,blocked_actions=statuses[:2],explicit_retry=statuses[2:4],reviewed_exact=[LOGO,COVER],
                                public_deliveries=deliveries,metadata='approved cover social_share',pending_displaced=False,
                                signed_out=True,logo_mobile='existing hidden logo; loaded variant inspected' if width==390 else 'visible contain',
                                rejected_exact_edge='blocked; no assignment control; atomic version-safe assignment deferred',
                                evidence='intercepted HTTP boundary only; SQL tested separately',page_errors=0))
            await anonymous.close()
        await browser.close()
        (OUT/'results.json').write_text(json.dumps(results,indent=2)); print(json.dumps(results))

asyncio.run(main())