# Two genuinely independent local sessions (separate psql processes / backends) against the disposable DB.
set -u
P="psql -h /tmp/p5/local -p 55432 -U postgres -d p5 -X -At -v ON_ERROR_STOP=1"
SID() { echo "00000000-0000-4000-8000-$(echo $1 | tr -d - | tail -c 13)"; }
A=$(uuidgen 2>/dev/null || cat /proc/sys/kernel/random/uuid); F=$(cat /proc/sys/kernel/random/uuid); G=$(cat /proc/sys/kernel/random/uuid)
S1=$(cat /proc/sys/kernel/random/uuid); S2=$(cat /proc/sys/kernel/random/uuid); BIZ=$(cat /proc/sys/kernel/random/uuid); ORG=$(cat /proc/sys/kernel/random/uuid)
BIZ3=$(cat /proc/sys/kernel/random/uuid); ORG3=$(cat /proc/sys/kernel/random/uuid)
$P <<SQL
INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('$A','ra@example.test',now()),('$F','rf@example.test',now()),('$G','rg@example.test',now()),('$S1','rs1@example.test',now()),('$S2','rs2@example.test',now());
INSERT INTO public.profiles(user_id) VALUES('$A'),('$F'),('$G'),('$S1'),('$S2');
INSERT INTO public.user_roles VALUES('$S1','admin'),('$S2','admin');
INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES('$BIZ','RB','rb','x','$A'),('$BIZ3','RB3','rb3','x','$A');
INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES('$ORG','$A','$BIZ','RO','ro');
SQL
ENT=$($P -c "select entity_id from public.businesses where id='$BIZ'"); V=$($P -c "select ownership_version from public.entities where id='$ENT'")
for pair in "$S1 $F" "$S2 $G"; do set -- $pair
$P -c "INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES('$1','$(SID $1)','entity_transfer_v1',jsonb_build_object('_entity_id','$ENT'::uuid,'_business_id','$BIZ'::uuid,'_organizer_id','$ORG'::uuid,'_expected_owner_id','$A'::uuid,'_expected_version',$V::bigint,'_new_owner_id','$2'::uuid,'_reason','race baseline'),now()+interval '5 minutes')" >/dev/null; done
CALL() { cat <<SQL
SET lock_timeout='15s'; BEGIN;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','$1','role','authenticated','session_id','$(SID $1)')::text,true), set_config('test.session_valid','on',true), set_config('test.fresh','on',true);
SELECT 'pid='||pg_backend_pid()||' start='||clock_timestamp();
SELECT 'result='||public.entity_transfer_v1('$ENT','$BIZ','$ORG','$A',$V,'$2','race baseline')::text;
SELECT 'after_call='||clock_timestamp(); SELECT pg_sleep($3);
COMMIT; SELECT 'commit_or_end='||clock_timestamp();
SQL
}
echo "== Race 1: two competing governed transfers from version $V =="
(CALL $S1 $F 3 | $P 2>&1 | sed 's/^/S1 /') & sleep 1
(CALL $S2 $G 0 | ${P/ON_ERROR_STOP=1/ON_ERROR_STOP=0} 2>&1 | sed 's/^/S2 /') ; wait
echo "== Readback =="
$P <<SQL
SELECT 'biz_owner_is_F='||(owner_id='$F') FROM public.businesses WHERE id='$BIZ';
SELECT 'org_owner_is_F='||(user_id='$F') FROM public.event_organizers WHERE id='$ORG';
SELECT 'version='||ownership_version||' (baseline $V)' FROM public.entities WHERE id='$ENT';
SELECT 'active_owner_bindings='||count(*)||' distinct_owner_users='||count(DISTINCT m.user_id) FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE r.entity_id='$ENT' AND r.role_template='owner' AND r.state='active';
SELECT 'G_active_bindings='||count(*) FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id='$G' AND r.state='active';
SELECT 'transfer_audits='||count(*) FROM public.identity_audit_log WHERE entity_id='$ENT' AND action='entity_ownership_transferred';
SELECT 'S1_consumed='||(consumed_at IS NOT NULL) FROM public.account_step_up_approvals_v1 WHERE user_id='$S1';
SELECT 'S2_consumed='||(consumed_at IS NOT NULL) FROM public.account_step_up_approvals_v1 WHERE user_id='$S2';
SQL
echo "== Race 2: organizer link vs native business transfer (unlinked business) =="
(printf "SET lock_timeout='15s'; BEGIN; UPDATE public.businesses SET owner_id='$F' WHERE id='$BIZ3'; SELECT 'tx1 updated '||clock_timestamp(); SELECT pg_sleep(3); COMMIT; SELECT 'tx1 commit '||clock_timestamp();\n" | $P 2>&1 | sed 's/^/S1 /') & sleep 1
(printf "SET lock_timeout='15s'; SELECT 'tx2 start '||clock_timestamp(); INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES('$ORG3','$A','$BIZ3','RO3','ro3'); SELECT 'tx2 done '||clock_timestamp();\n" | $P 2>&1 | sed 's/^/S2 /'); wait
$P <<SQL
SELECT 'org3_entity_null='||(entity_id IS NULL) FROM public.event_organizers WHERE id='$ORG3';
SELECT 'org3_exception='||reason FROM public.entity_mapping_exceptions WHERE facet_id='$ORG3' AND resolved_at IS NULL;
SELECT 'A_active_on_biz3_entity='||count(*) FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id='$A' AND r.state='active' AND r.entity_id=(SELECT entity_id FROM public.businesses WHERE id='$BIZ3');
SQL
