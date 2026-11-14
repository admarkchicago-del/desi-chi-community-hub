"""Repeatable real-page fixture verification. Run: python3 scripts/media-p0/verify.py.
All non-local requests are intercepted; no credentials or connected data are used.
Artifacts default to /tmp/browser/media-p0. Requires preinstalled Python Playwright/Pillow.
"""
import asyncio
import io
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image
from playwright.async_api import async_playwright

OUT = Path(os.environ.get('P0_ARTIFACTS', '/tmp/browser/media-p0'))
BASE = 'http://localhost:8080'
MODULES = ['directory', 'marketplace', 'news', 'reels', 'tv', 'events', 'jobs', 'deals']
IDS = {m: f'81000000-0000-0000-0000-{i+1:012d}' for i, m in enumerate(MODULES)}
ASSETS = {m: f'82000000-0000-0000-0000-{i+1:012d}' for i, m in enumerate(MODULES)}
ROLES = dict(zip(MODULES, ['cover', 'primary', 'cover', 'poster', 'thumbnail', 'poster', 'logo', 'cover']))
ROUTES = {m: f'/{m}/fixture-{m}' for m in MODULES}
ROUTES.update(marketplace=f'/marketplace/listing/{IDS["marketplace"]}', news='/news/community/fixture-news', tv='/videos/fixture-tv')
DISCOVERY = dict(zip(['search_businesses_discovery_v2', 'marketplace_search_discovery_v2', 'news_public_search_discovery_v2', 'reels_public_search_discovery_v2', 'videos_public_discovery_v2', 'events_search_discovery_v2', 'jobs_search_geo_discovery_v2', 'deals_search_discovery_v2'], MODULES))
DETAIL = dict(zip(['marketplace_get_public_listing', 'news_public_article', 'reels_public_detail', 'video_public_detail', 'jobs_public_detail', 'deals_public_detail'], ['marketplace', 'news', 'reels', 'tv', 'jobs', 'deals']))
NOW = '2026-11-01T12:00:00Z'
ROWS = {m: dict(id=IDS[m], slug=f'fixture-{m}', title=f'Fixture {m}', name=f'Fixture {m}', description='Isolated fixture description for representative media verification.', excerpt='Isolated fixture story.', summary='Isolated fixture offer.', caption='Isolated fixture reel.', body='<p>Isolated fixture story body.</p>', category='Community' if m == 'reels' else 'community', category_name='Community', category_label='Community', category_slug='community', city='Chicago', state='IL', location='Chicago, IL', status='active' if m == 'marketplace' else 'approved' if m in ['jobs', 'reels', 'tv'] else 'published', moderation_status='approved', content_class='editorial', author_name='Fixture author', published_at=NOW, updated_at=NOW, created_at=NOW, posted_at=NOW, starts_at='2027-01-01T12:00:00Z', ends_at='2027-01-02T12:00:00Z', expires_at='2027-01-02T12:00:00Z', tags=[], hashtags=[], images=[], gallery=[], hours={}, social_links={}, cover_image=None, image=None, logo=None, thumbnail=None, thumbnail_path=None, employer_logo=None, business_id=None, is_test=False, is_featured=False, is_sponsored=False, is_free=True, total_count=1, source_type='upload', provider='youtube', video_path=None, youtube_id=None, embed_url=None, external_video_id=None, duration_seconds=None, employer_name='Fixture employer', employer_id='83000000-0000-0000-0000-000000000001', type='full_time', work_mode='onsite', application_method='easy_apply', listing_type='sale', price_cents=1000, currency='USD', seller=None, deal_type='percent', discount_label='10%', event_organizers={'name':'Fixture organizer'}, business_name='Fixture business', business_slug='fixture-directory', business_verified=False, rating=0, reviews_count=0, plan='free', verified=False, address='Fixture address', phone=None, website=None, email=None, languages=[]) for m in MODULES}

def png():
    stream = io.BytesIO()
    Image.new('RGB', (1200, 630), (40, 155, 125)).save(stream, 'PNG')
    return stream.getvalue()

async def run_case(browser, width, module, mode):
    context = await browser.new_context(viewport={'width': width, 'height': 1800}, service_workers='block')
    page = await context.new_page()
    errors, console, intercepted, escaped = [], [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: console.append({'type': msg.type, 'text': msg.text}) if msg.type in ['warning', 'error'] else None)
    image = png()

    async def intercept(route):
        req = route.request
        parsed = urlparse(req.url)
        if parsed.hostname in ['localhost', '127.0.0.1']:
            await route.continue_()
            return
        # Never continue any external request, including analytics, storage and OAuth.
        path = parsed.path
        intercepted.append({'method': req.method, 'path': path})
        headers = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
        if req.method == 'OPTIONS':
            await route.fulfill(status=200, headers=headers, body='')
            return
        data = []
        if '/functions/v1/media-delivery' in path:
            await route.fulfill(status=200, headers=headers, content_type='image/png', body=image)
            return
        if '/rest/v1/rpc/' in path:
            name = path.rsplit('/', 1)[-1]
            if name in DISCOVERY:
                data = [ROWS[DISCOVERY[name]]]
            elif name in DETAIL:
                m = DETAIL[name]
                row = dict(ROWS[m])
                if mode == 'legacy':
                    for key in ['cover_image', 'image', 'logo', 'thumbnail', 'employer_logo']:
                        row[key] = 'https://fixture.invalid/legacy.jpg'
                    if m == 'marketplace':
                        # The real listing contract stores legacy photos in images,
                        # not in a scalar image/cover_image column.
                        row['images'] = ['https://fixture.invalid/legacy.jpg']
                    if m == 'reels':
                        row['youtube_id'] = 'fixture'
                data = row if m == 'marketplace' else [row]
            elif name in ['media_public_asset_v1', 'media_public_variant_v1']:
                args = req.post_data_json or {}
                m = args.get('_module')
                data = ASSETS.get(m) if mode in ['approved', 'pending-replacement', 'rejected-replacement'] else None
            elif name == 'marketplace_launch_status':
                data = {'state':'public', 'public_enabled':True, 'submissions_enabled':False, 'promotion_sales_enabled':False}
            elif name == 'reels_public_feed':
                data = []
            elif name == 'news_public_categories':
                data = [{'slug':'community', 'label':'Community', 'article_count':1, 'sort_order':1}]
        elif '/rest/v1/' in path:
            table = path.rsplit('/', 1)[-1]
            if table in ['businesses', 'events'] and ('slug=eq.fixture' in parsed.query):
                m = 'directory' if table == 'businesses' else 'events'
                row = dict(ROWS[m])
                if mode == 'legacy':
                    row['cover_image'] = 'https://fixture.invalid/legacy.jpg'
                data = row
            elif table == 'businesses' and 'slug=' not in parsed.query and 'neq.' not in parsed.query:
                data = [ROWS['directory']]
        elif '/legacy.jpg' in path or 'i.ytimg.com' in parsed.hostname:
            await route.fulfill(status=200, headers=headers, content_type='image/png', body=image)
            return
        else:
            escaped.append({'method':req.method, 'path':path})
        await route.fulfill(status=200, headers=headers, content_type='application/json', body=json.dumps(data))

    await context.route('**/*', intercept)
    result = {'width':width, 'module':module, 'mode':mode, 'errors':errors, 'console':console, 'intercepted':intercepted, 'unmapped_external':escaped, 'passed':False}
    try:
        await page.goto(f'{BASE}/search?q=Fixture&module={module}', wait_until='domcontentloaded')
        link = page.locator(f'article a[href="{ROUTES[module]}"]')
        await link.first.wait_for(timeout=15000)
        if mode in ['approved', 'pending-replacement', 'rejected-replacement']:
            await page.wait_for_function('(id) => [...document.querySelectorAll("article img")].some(i => i.src.includes(id) && i.complete && i.naturalWidth > 0)', arg=ASSETS[module])
        await link.first.scroll_into_view_if_needed()
        result['card_overflow'] = await page.evaluate('document.documentElement.scrollWidth > window.innerWidth')
        await page.screenshot(path=str(OUT / f'{width}-{module}-{mode}-card.png'))
        await link.first.click()
        await page.wait_for_url(f'**{ROUTES[module]}')
        expected = 'variant=social_share' if mode in ['approved', 'pending-replacement', 'rejected-replacement'] else 'legacy.jpg' if mode == 'legacy' and module != 'reels' else 'hqdefault.jpg' if mode == 'legacy' else 'desiherald-share.jpg'
        if mode == 'fallback' and module == 'news':
            # newsImage(null) supplies the existing intentional News share card.
            expected = 'news-social-card.png'
        await page.wait_for_function("""(expected) => document.querySelector('meta[property="og:image"]')?.content.includes(expected)""", arg=expected)
        if mode in ['approved', 'pending-replacement', 'rejected-replacement']:
            await page.wait_for_function('(id) => [...document.querySelectorAll("img, video, div")].some(el => (el.src || el.poster || el.style.backgroundImage || "").includes(id) && (el.tagName !== "IMG" || (el.complete && el.naturalWidth > 0)))', arg=ASSETS[module])
        result['metadata'] = await page.locator('meta[property="og:image"]').get_attribute('content')
        result['overflow'] = await page.evaluate('document.documentElement.scrollWidth > window.innerWidth')
        result['url'] = page.url
        await page.screenshot(path=str(OUT / f'{width}-{module}-{mode}-detail.png'))
        assert not result['overflow'], 'horizontal overflow'
        assert not result['card_overflow'], 'search card horizontal overflow'
        assert not errors, f'page errors: {errors}'
        result['passed'] = True
    except Exception as error:
        result['failure'] = str(error)
        result['failure_url'] = page.url
        result['failure_metadata'] = await page.locator('meta[property="og:image"]').get_attribute('content')
        await page.screenshot(path=str(OUT / f'{width}-{module}-{mode}-failure.png'))
    await context.close()
    return result

async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        results = []
        for width in [1280, 390]:
            for module in (os.environ.get("P0_MODULES", "").split(",") if os.environ.get("P0_MODULES") else MODULES):
                for mode in (os.environ.get('P0_MODES', '').split(',') if os.environ.get('P0_MODES') else ['approved', 'pending-replacement', 'rejected-replacement', 'fallback', 'legacy']):
                    result = await run_case(browser, width, module, mode)
                    results.append(result)
                    print(width, module, mode, 'PASS' if result['passed'] else result.get('failure', 'FAIL')[:180], flush=True)
        await browser.close()
    (OUT / 'results.json').write_text(json.dumps(results, indent=2))
    passed = sum(r['passed'] for r in results)
    print(f'{passed}/{len(results)} passed; artifacts: {OUT}')
    raise SystemExit(0 if passed == len(results) else 1)

if __name__ == '__main__':
    asyncio.run(main())
