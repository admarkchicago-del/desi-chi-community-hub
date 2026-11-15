#!/usr/bin/env python3
"""STAGING ONLY. Real current-user JWT probes; never prints session/account data.
Run after preflight and supported `lovable auth-session --json`. Fixtures and
temporary roles are managed separately by the operator; this script never uses
a service credential or creates Auth accounts. --phase member|owner|admin|removed.
"""
import argparse
import base64
import json
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
import requests
from preflight import APPROVED_ORIGIN, parse_env

ROOT = Path(__file__).resolve().parents[2]
subprocess.run(['python3', str(ROOT / 'scripts/staging/preflight.py'), str(ROOT)], check=True)
KEY = parse_env(ROOT / '.env')['VITE_SUPABASE_PUBLISHABLE_KEY']

class AllowlistSession(requests.Session):
    def request(self, method, url, **kwargs):
        parsed = urlsplit(url)
        if parsed.username or parsed.password or f'{parsed.scheme}://{parsed.netloc}' != APPROVED_ORIGIN:
            raise RuntimeError('Outbound origin blocked')
        kwargs['allow_redirects'] = False
        response = super().request(method, url, timeout=20, **kwargs)
        if 300 <= response.status_code < 400:
            raise RuntimeError('Redirect blocked')
        return response

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--phase', choices=['member', 'owner', 'admin', 'removed'], required=True)
    args = parser.parse_args()
    session = json.loads(Path.home().joinpath('.cache/lovable-auth/session.json').read_text())['session']
    claims = json.loads(base64.urlsafe_b64decode(session['access_token'].split('.')[1] + '==='))
    assert claims['iss'] in (APPROVED_ORIGIN + '/auth/v1', 'https://aixgvkpakcwjudcrofxb.supabase.co/auth/v1')
    s = AllowlistSession()
    s.headers.update({'apikey': KEY, 'Authorization': 'Bearer ' + session['access_token'], 'Content-Type': 'application/json'})
    u = s.get(APPROVED_ORIGIN + '/auth/v1/user')
    assert u.status_code == 200 and u.json()['id'] == session['user']['id'] == claims['sub']
    print('PASS real provider user / issuer / actor verified (redacted)')
    ids = {k: f'{v}1000000-0000-4000-8000-000000000001' for k, v in [('org','b'),('event','c'),('tier','d'),('order','e'),('ticket','f')]}
    tests = []
    def add(label, method, path, body, expected):
        tests.append((label, method, path, body, expected))
    for table, identity, body in [
        ('event_orders', ids['order'], {'event_id':ids['event'],'buyer_name':'M0 Session Buyer','buyer_email':'buyer@example.invalid'}),
        ('event_tickets', ids['ticket'], {'event_id':ids['event'],'order_id':ids['order'],'tier_id':ids['tier'],'ticket_code':'M0SESSION'}),
        ('event_ticket_tiers', ids['tier'], {'event_id':ids['event'],'name':'M0 Session GA'})]:
        add(table+' insert','POST','/'+table,body,'acl')
        add(table+' update','PATCH','/'+table+'?id=eq.'+identity,body,'acl')
        add(table+' delete','DELETE','/'+table+'?id=eq.'+identity,None,'acl')
        add(table+' upsert','POST','/'+table+'?on_conflict=id',dict(body,id=identity),'acl')
    add('sold RPC','POST','/rpc/increment_tier_sold',{'_tier_id':ids['tier'],'_qty':1},'acl')
    add('ticket lookup RPC','POST','/rpc/lookup_ticket_by_code',{'_code':'M0SESSION'},'acl')
    for col in ['verification_note','verified_by','verified_at','invited_by','email','phone','*']:
        add('private organizer '+col,'GET','/event_organizers?select='+col,None,'acl')
    for table in ['event_orders','event_tickets']:
        add(table+' populated read','GET','/'+table+'?select=id&id=eq.'+ids['order' if table=='event_orders' else 'ticket'],None,'one' if args.phase=='admin' else 'empty')
    add('staff pipeline','POST','/rpc/admin_events_organizer_pipeline',{},'pipeline' if args.phase=='admin' else 'authz')
    add('staff contacts','POST','/rpc/admin_events_organizer_contacts',{},'contacts' if args.phase=='admin' else 'empty')
    add('staff verification','POST','/rpc/admin_events_set_organizer_verification',{'_organizer_id':ids['org'],'_state':'verified','_note':'M0-SESSION-STAFF-SENTINEL'},'review' if args.phase=='admin' else 'authz')
    add('direct self activation','PATCH','/event_organizers?id=eq.'+ids['org'],{'is_active':True,'verified':True},'acl')
    add('safe organizer projection','GET','/event_organizers?select=id,name,slug,website&id=eq.'+ids['org'],None,'one')
    add('public event','GET','/events?select=id,external_url&id=eq.'+ids['event'],None,'registration')
    if args.phase in ('owner','removed'):
        add('owner profile/contact projection','POST','/rpc/events_my_organizers',{},'owner')
        add('owner profile/contact edit','POST','/rpc/events_upsert_organizer',{'_organizer_id':ids['org'],'_name':'M0 Session Owner','_email':'owner@example.invalid','_phone':'+10000000000','_bio':'M0 session edited'},'owner_edit')
        add('unowned business relink','POST','/rpc/events_upsert_organizer',{'_organizer_id':ids['org'],'_business_id':'a1000000-0000-4000-8000-000000000001','_name':'M0 Session Owner'},'business_denied')
    for label,method,path,body,expected in tests:
        r=s.request(method,APPROVED_ORIGIN+'/rest/v1'+path,json=body,headers={'Prefer':'resolution=merge-duplicates,return=representation'})
        data=r.json() if r.content else None
        ok = {
            'acl': lambda: r.status_code in (401,403) and isinstance(data,dict) and data.get('code')=='42501',
            'authz': lambda: r.status_code==400 and data.get('code')=='P0001' and data.get('message')=='Not authorized',
            'empty': lambda: r.status_code==200 and data==[],
            'one': lambda: r.status_code==200 and len(data)==1,
            'pipeline': lambda: r.status_code==200 and any(x['id']==ids['org'] for x in data),
            'contacts': lambda: r.status_code==200 and any(x['id']==ids['org'] and x['email'].endswith('.invalid') for x in data),
            'review': lambda: r.status_code==200 and data['verified'] and data['verified_by']==claims['sub'] and data['verification_note']=='M0-SESSION-STAFF-SENTINEL',
            'registration': lambda: r.status_code==200 and len(data)==1 and data[0]['external_url']=='https://example.invalid/register',
            'owner': lambda: r.status_code==200 and any(x['id']==ids['org'] and x['email'].endswith('.invalid') and 'verification_note' not in x for x in data),
            'owner_edit': lambda: r.status_code==200 and data==ids['org'],
            'business_denied': lambda: r.status_code==400 and data.get('code')=='P0001' and data.get('message')=='You do not manage this business',
        }[expected]()
        print(('PASS' if ok else 'FAIL'),args.phase,label,'HTTP',r.status_code,'expected',expected,'code',data.get('code') if isinstance(data,dict) else '-')
        if not ok: raise AssertionError(label)
    print('SUMMARY',args.phase,len(tests)+1,'passed / 0 failed')

if __name__=='__main__':
    main()