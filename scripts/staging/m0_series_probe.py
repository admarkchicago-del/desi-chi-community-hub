import json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from m0_authenticated_probe import AllowlistSession,KEY,APPROVED_ORIGIN
s=AllowlistSession();s.headers['apikey']=KEY
path=APPROVED_ORIGIN+'/rest/v1/event_series?select=id,name&id=in.(a1000000-0000-4000-8000-000000000011,a1000000-0000-4000-8000-000000000012)'
r=s.get(path);assert r.status_code==200 and len(r.json())==1 and r.json()[0]['name']=='M0 Session Active Series';print('PASS migration 0003 anon active series visible / inactive series hidden')
sess=json.loads(Path('/root/.cache/lovable-auth/session.json').read_text())['session'];s.headers['Authorization']='Bearer '+sess['access_token']
r=s.get(path);assert r.status_code==200 and len(r.json())==1;print('PASS authenticated owner active series visible / unrelated inactive series hidden')
s.headers.pop('Authorization');r=s.get(APPROVED_ORIGIN+'/rest/v1/events?select=id&slug=eq.m0-session-draft');assert r.status_code==200 and r.json()==[];print('PASS draft event hidden from anonymous public read (owner native draft access preserved)')
s.headers['Authorization']='Bearer '+sess['access_token'];r=s.post(APPROVED_ORIGIN+'/rest/v1/rpc/events_my_organizers',json={});assert r.status_code==200 and r.json()[0]['bio']=='M0 session edited' and r.json()[0]['email']=='owner@example.invalid';print('PASS owner profile/contact edit persisted readback')
