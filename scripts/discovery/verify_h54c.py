"""H5.4c fixture-only browser evidence; run through media-p0/isolated_run.py.
Every external request is fulfilled locally. No managed session or live RPC.
"""
import asyncio
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright

OUT = Path('/tmp/browser/h54c')
OUT.mkdir(parents=True, exist_ok=True)
ID = '54000000-0000-4000-8000-000000000099'
ZERO = {
    'schema_version': 1, 'ingest_enabled': False, 'retention_days': 180,
    'origins': {'configured': 2, 'enabled': 2, 'blocked': 2, 'open': 0, 'canary_pointers': 0},
    'normal_volume': {'last_1h': 0, 'last_24h': 0, 'last_7d': 0, 'all_time': 0, 'latest_at': None},
    'retained_canary_total': 2, 'counts_24h': [], 'retention_overdue_normal': 0,
    'grants': {'browser_table_drift': 0, 'browser_boundary_drift': 0, 'service_ingestion_execute': True},
    'runners': {'configured': 2, 'consumed': 2, 'disabled': 2, 'enabled': 0},
    'platform_slis': {'edge_latency': 'unavailable', 'edge_http_errors': 'unavailable', 'platform_log_redaction': 'not_certified', 'distributed_rate_limiting': 'not_certified'},
}

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        results = []
        for width, height in [(1280, 1800), (390, 844)]:
            for state in ['loading', 'zero', 'populated', 'denied', 'failed']:
                context = await browser.new_context(viewport={'width': width, 'height': height}, service_workers='block')
                page = await context.new_page()
                errors, requests = [], []
                release = asyncio.Event()
                page.on('pageerror', lambda e: errors.append(str(e)))

                async def route(rt):
                    req = rt.request
                    u = urlparse(req.url)
                    if u.hostname == 'localhost':
                        await rt.continue_()
                        return
                    headers = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
                    if req.method == 'OPTIONS':
                        await rt.fulfill(status=200, headers=headers)
                        return
                    requests.append({'path': u.path, 'method': req.method})
                    name = u.path.rsplit('/', 1)[-1]
                    data, status = [], 200
                    if name == 'user_roles':
                        data = {'role': 'admin'} if 'vnd.pgrst.object' in req.headers.get('accept', '') else [{'role': 'admin'}]
                    elif name == 'user':
                        data = {'id': ID, 'aud': 'authenticated', 'role': 'authenticated', 'user_metadata': {}, 'app_metadata': {}}
                    elif name == 'analytics_settings_get_v1':
                        data = {'ingest_enabled': False, 'environment': 'production', 'retention_days': 180, 'updated_at': '2026-11-13T00:00:00Z'}
                    elif name == 'discovery_operational_monitoring_v1':
                        if state == 'loading':
                            await release.wait()
                        data = json.loads(json.dumps(ZERO))
                        if state == 'populated':
                            data['normal_volume'] = {'last_1h': 4, 'last_24h': 9, 'last_7d': 12, 'all_time': 12, 'latest_at': '2026-11-13T19:00:00Z'}
                            data['counts_24h'] = [{'module': 'directory', 'event_name': 'card_impression', 'events': 4}, {'module': 'news', 'event_name': 'card_open', 'events': 5}]
                        elif state in ['denied', 'failed']:
                            status = 403 if state == 'denied' else 503
                            data = {'code': '42501' if state == 'denied' else '503', 'message': 'Fixture request failure'}
                    elif name == 'admin_permissions':
                        data = ['view_analytics']
                    await rt.fulfill(status=status, headers=headers, content_type='application/json', body=json.dumps(data))

                await context.route('**/*', route)
                await page.goto('http://localhost:8080')
                fixture = {'access_token': 'fixture.not-a-credential.token', 'refresh_token': 'fixture', 'expires_at': 4102444800, 'expires_in': 3600, 'token_type': 'bearer', 'user': {'id': ID, 'aud': 'authenticated', 'role': 'authenticated', 'user_metadata': {}, 'app_metadata': {}}}
                await page.evaluate('([k,v])=>localStorage.setItem(k,v)', ['sb-bcimdzwqgpkrfexutmoo-auth-token', json.dumps(fixture)])
                await page.goto('http://localhost:8080/admin/discovery-measurement', wait_until='domcontentloaded')
                expected = {'loading': 'Loading operational monitoring…', 'zero': 'No normal events in the last 24 hours.', 'populated': 'news · card_open · 5', 'denied': 'Permission denied. Operational monitoring is restricted to measurement staff.', 'failed': 'Operational monitoring request failed. Counts are unavailable.'}[state]
                await page.get_by_text(expected, exact=True).wait_for(timeout=15000)
                assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
                assert await page.get_by_role('button', name='Activate|Resume|Rearm|Delete|Deploy|Enable collection').count() == 0
                if state in ['zero', 'populated']:
                    assert await page.get_by_text('Edge 4xx/5xx: unavailable', exact=True).count() == 1
                    assert await page.get_by_text('Retained canary events: 2', exact=True).count() == 1
                if state == 'failed':
                    assert await page.get_by_role('button', name='Retry monitoring', exact=True).count() == 1
                if state == 'denied':
                    assert await page.get_by_role('button', name='Retry monitoring', exact=True).count() == 0
                await page.screenshot(path=str(OUT / f'{state}-{width}.png'))
                if state in ['zero', 'populated']:
                    await page.get_by_role('region', name='Protected grants', exact=True).scroll_into_view_if_needed()
                    await page.screenshot(path=str(OUT / f'{state}-{width}-lower.png'))
                assert not errors, errors
                assert all('/functions/' not in r['path'] for r in requests), requests
                assert all(r['method'] not in ['PATCH', 'DELETE', 'PUT'] for r in requests), requests
                results.append({'width': width, 'state': state, 'overflow': False, 'page_errors': len(errors), 'external_calls': 'intercepted only'})
                release.set()
                await context.close()
        await browser.close()
        (OUT / 'results.json').write_text(json.dumps(results, indent=2))
        print(json.dumps(results))

asyncio.run(main())