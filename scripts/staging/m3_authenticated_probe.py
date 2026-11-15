#!/usr/bin/env python3
"""STAGING ONLY: real supported-current-account probes; no credentials logged.
Run preflight, mint with supported current-account command, then pass a phase label.
Temporary fixture/role setup is separate; this script never creates Auth users.
"""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from m0_authenticated_probe import AllowlistSession,KEY,APPROVED_ORIGIN
m=json.loads(Path('/root/.cache/lovable-auth/session.json').read_text());s=AllowlistSession();s.headers.update({'apikey':KEY,'Authorization':'Bearer '+m['session']['access_token']})
phase=sys.argv[1];tests=[]
def add(label,method,path,body=None,expected='deny'):tests.append((label,method,path,body,expected))
add('provider current user','GET','/auth/v1/user',expected='user')
add('basic security summary','POST','/rest/v1/rpc/account_security_summary_v1',{},'summary')
add('missing session assurance denies step-up','POST','/rest/v1/rpc/account_security_approve_v1',{'_action':'admin_events_set_organizer_verification','_target':{'_organizer_id':'b3000000-0000-4000-8000-000000000001','_state':'verified','_note':None}})
add('direct admin verification denied','POST','/rest/v1/rpc/admin_events_set_organizer_verification',{'_organizer_id':'b3000000-0000-4000-8000-000000000001','_state':'verified','_note':None})
add('wrong action/session never consumes','POST','/rest/v1/rpc/account_security_consume_v1',{'_action':'admin_transfer_business_ownership','_target':{'_business_id':'b3000000-0000-4000-8000-000000000002'}})
add('privacy entry denies bridge without session','POST','/rest/v1/rpc/account_privacy_request_v1',{'_kind':'export'})
for table in ['event_orders','event_tickets','event_ticket_tiers']:
 for method in ['POST','PATCH','DELETE']:
  add(table+' '+method,method,'/rest/v1/'+table+'?id=eq.b3000000-0000-4000-8000-000000000001',({'buyer_name':'M3 probe'} if table=='event_orders' else ({'attendee_name':'M3 probe'} if table=='event_tickets' else {'name':'M3 probe'})) if method!='DELETE' else None)
add('private note remains denied','GET','/rest/v1/event_organizers?select=verification_note')
for label,method,path,body,expected in tests:
 r=s.request(method,APPROVED_ORIGIN+path,json=body);d=r.json() if r.content else {}
 ok=(r.status_code==200 and d.get('id')==m['session']['user']['id']) if expected=='user' else ((r.status_code==200 and d['fresh_mfa'] is False and d['session'] is None) if expected=='summary' else r.status_code==403 and d.get('code')=='42501')
 print(('PASS' if ok else 'FAIL'),phase,label,'status',r.status_code,'code',d.get('code') if isinstance(d,dict) else None)
 if not ok:raise RuntimeError('Unexpected security response')
print('RESULT',phase,len(tests),'passed')
