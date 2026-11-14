import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
const db=new PGlite();
const staff='10000000-0000-0000-0000-000000000003',owner='10000000-0000-0000-0000-000000000001';
const bid='21000000-0000-0000-0000-000000000001',old='31000000-0000-0000-0000-000000000001',candidate='31000000-0000-0000-0000-000000000002';
const revision='2026-11-13T00:00:00+00:00';
beforeAll(async()=>{
 for(const f of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical'])await db.exec(readFileSync(`src/test/fixtures/${f}.sql`,'utf8'));
 await db.exec(`alter table deals add column business_id uuid,add column status text,add column title text;
 create function deals_owns_business(uuid,uuid) returns boolean language sql as $$select false$$;
 create function deals_is_staff(uuid) returns boolean language sql as $$select false$$;
 create function deals_audit(text,uuid,uuid,uuid,text,text,text default null) returns void language sql as $$select$$;
 create or replace function is_admin_user(_user_id uuid) returns boolean language sql stable as $$select $1='${staff}'::uuid$$;`);
 for(const e of JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8')).entries)await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
},60000);
afterAll(()=>db.close());
async function fixture(role:string,run:()=>Promise<void>,legacy?:'reference'|'candidate'){
 await db.exec(`begin;set test.uid='${staff}';insert into businesses(id,owner_id,name,slug,status,updated_at,logo,cover_image,gallery) values('${bid}','${owner}','SYNTHETIC','synthetic','draft','${revision}',null,null,'["legacy-gallery"]');
 insert into media_assets(id,url,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,asset_version,variants) values
 ('${old}','fixture','${owner}',${legacy==='reference'?'NULL':'1'},'directory','${bid}','${role}','image/png',100,'uploaded','rejected',1,'{}'),
 ('${candidate}','fixture','${owner}',${legacy==='candidate'?'NULL':'1'},'directory','${bid}','${role}','image/png',100,'ready','approved',3,'{"logo_square":{"path":"fixture/square.png","version":3},"card_landscape":{"path":"fixture/card.png","version":3},"social_share":{"path":"fixture/share.png","version":3}}');
 update businesses set ${role==='logo'?'logo':'cover_image'}='media-asset:${old}' where id='${bid}';`);
 try{await run();}finally{await db.exec('reset role;rollback');}
}
function call(role='logo',args:Record<string,string>={}){
 return `select admin_directory_assign_replacement_v1('${bid}',${args.role??`'${role}'`},'${candidate}',${args.version??3},${args.revision??`'${revision}'`},${args.status??"'draft'"},${args.ref??`'media-asset:${old}'`}) result`;
}
async function denies(sql:string,message:string){
 await db.exec('savepoint attempt');await expect(db.exec(sql)).rejects.toThrow(message);await db.exec('rollback to savepoint attempt');
 expect((await db.query(`select count(*)::int n from admin_audit_log where action='image_slot_replacement_assigned'`)).rows).toEqual([{n:0}]);
}
it.each(['logo','cover'])('%s atomic assignment retains draft/history/gallery/other slot and writes exactly one safe audit',async role=>fixture(role,async()=>{
 const {result}=(await db.query<{result:{status:string;logo:string|null;cover_image:string|null;updated_at:string}}>(call(role))).rows[0];
 expect(result.status).toBe('draft');expect(result[role==='logo'?'logo':'cover_image']).toBe(`media-asset:${candidate}`);expect(result[role==='logo'?'cover_image':'logo']).toBeNull();expect(result.updated_at).not.toContain('00:00:00');
 expect((await db.query(`select moderation_state from media_assets where id='${old}'`)).rows).toEqual([{moderation_state:'rejected'}]);
 expect((await db.query(`select gallery,media_public_asset_v1('directory',id,'${role}') public from businesses where id='${bid}'`)).rows).toEqual([{gallery:['legacy-gallery'],public:null}]);
 expect((await db.query(`select actor_id,action,module,record_table,record_id,diff from admin_audit_log where action='image_slot_replacement_assigned'`)).rows).toEqual([{actor_id:staff,action:'image_slot_replacement_assigned',module:'directory',record_table:'businesses',record_id:bid,diff:{role,old_reference:`media-asset:${old}`,new_reference:`media-asset:${candidate}`}}]);
 await db.exec(`update businesses set status='approved' where id='${bid}'`);
 expect((await db.query(`select status from businesses where id='${bid}'`)).rows).toEqual([{status:'approved'}]);
}));
it('unchanged publication guard rejects original rejected ref before explicit corrected workflow',async()=>fixture('cover',async()=>{
 await denies(`update businesses set status='approved' where id='${bid}'`,'Approved media variants required');
 await db.query(call('cover'));await db.exec(`update businesses set status='published' where id='${bid}'`);
 expect((await db.query(`select media_public_variant_v1('directory','${bid}','cover','social_share') id`)).rows).toEqual([{id:candidate}]);
}));
it.each(['','10000000-0000-0000-0000-000000000001'])('nonstaff/null identity denied (%s)',async uid=>fixture('logo',async()=>{
 await db.exec(`set test.uid='${uid}'`);await denies(call(),'Staff image assignment permission required');
}));
it('anon cannot execute and PUBLIC/service have no function grant',async()=>fixture('logo',async()=>{
 expect((await db.query(`select has_function_privilege('anon','admin_directory_assign_replacement_v1(uuid,text,uuid,integer,timestamptz,text,text)','EXECUTE') a,has_function_privilege('service_role','admin_directory_assign_replacement_v1(uuid,text,uuid,integer,timestamptz,text,text)','EXECUTE') s`)).rows).toEqual([{a:false,s:false}]);
 await db.exec('set role anon');await db.exec('savepoint a');await expect(db.query(call())).rejects.toThrow('permission denied');await db.exec('rollback to savepoint a;reset role');
}));
it.each([
 ['wrong listing',`source_record_id='21000000-0000-0000-0000-000000000002'`],['wrong role',`media_role='cover'`],['wrong module',`source_module='news'`],['pending',`moderation_state='pending'`],['not ready',`processing_state='uploaded'`],['removed',`removed_at=now()`],
])('denies %s candidate without audit',async(_,patch)=>fixture('logo',async()=>{
 await db.exec(`update media_assets set ${patch} where id='${candidate}'`);await denies(call(),'Replacement must be an approved ready image');
}));
it.each([
 ['missing',`'{}'`],['stale',`'{"logo_square":{"path":"fixture/square.png","version":2}}'`],['empty',`'{"logo_square":{"path":" ","version":3}}'`],['original',`'{"logo_square":{"path":"fixture/original.png","version":3}}'`],
])('denies %s variant',async(_,variants)=>fixture('logo',async()=>{
 await db.exec(`update media_assets set variants=${variants} where id='${candidate}'`);await denies(call(),'complete current-version display variants');
}));
it('cover requires social_share as well as card_landscape',async()=>fixture('cover',async()=>{
 await db.exec(`update media_assets set variants=variants-'social_share' where id='${candidate}'`);await denies(call('cover'),'complete current-version display variants');
}));
it.each([
 ['asset',{version:'2'},'Replacement changed'],['revision',{revision:"'2026-11-12'"},'Listing changed'],['reference',{ref:"'media-asset:31000000-0000-0000-0000-000000000099'"},'Listing changed'],['status',{status:"'pending'"},'Listing changed'],['role',{role:"'gallery'"},'Choose a logo or cover'],
])('denies stale/invalid %s input',async(_,args,message)=>fixture('logo',async()=>{await denies(call('logo',args),message);}));
it('exact image no longer rejected denies assignment',async()=>fixture('logo',async()=>{
 await db.exec(`update media_assets set moderation_state='pending' where id='${old}'`);await denies(call(),'no longer a rejected image');
}));
it('public state denies assignment even with matching revision/status',async()=>fixture('logo',async()=>{
 await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"logo_square":{"path":"fixture/old.png","version":1}}' where id='${old}';update businesses set status='published' where id='${bid}';update media_assets set moderation_state='rejected' where id='${old}'`);
 await denies(call('logo',{status:"'published'"}),'Only a reviewable nonpublic');
}));
it('stale second assignment cannot overwrite first or add an audit',async()=>fixture('logo',async()=>{
 await db.query(call());await db.exec('savepoint stale');await expect(db.query(call())).rejects.toThrow('Listing changed');await db.exec('rollback to savepoint stale');
 expect((await db.query(`select count(*)::int n from admin_audit_log where action='image_slot_replacement_assigned'`)).rows).toEqual([{n:1}]);
}));
it('audit failure rolls back the slot change and preserves both assets',async()=>fixture('logo',async()=>{
 await db.exec(`create function fail_recovery_audit() returns trigger language plpgsql as $$begin raise exception 'Synthetic audit failure';end$$;create trigger fail_recovery_audit before insert on admin_audit_log for each row execute function fail_recovery_audit();`);
 await denies(call(),'Synthetic audit failure');
 expect((await db.query(`select logo,status from businesses where id='${bid}'`)).rows).toEqual([{logo:`media-asset:${old}`,status:'draft'}]);
}));
it('wrong-role rejected reference cannot be recovered through another slot',async()=>fixture('logo',async()=>{
 await db.exec(`update media_assets set media_role='cover' where id='${old}'`);await denies(call(),'no longer a rejected image');
}));
it.each(['reference','candidate'] as const)('denies legacy/null %s with otherwise matching metadata without slot or audit changes',async legacy=>fixture('logo',async()=>{
 // Insert legacy rows directly; never downgrade a versioned row or disable production triggers.
 const before=(await db.query(`select logo,cover_image,status,updated_at,gallery from businesses where id='${bid}'`)).rows;
 expect((await db.query(`select contract_version from media_assets where id='${legacy==='reference'?old:candidate}'`)).rows).toEqual([{contract_version:null}]);
 await denies(call(),legacy==='reference'?'Referenced image is no longer a rejected image':'Replacement must be an approved ready image');
 expect((await db.query(`select logo,cover_image,status,updated_at,gallery from businesses where id='${bid}'`)).rows).toEqual(before);
 expect((await db.query(`select id,moderation_state from media_assets where id in ('${old}','${candidate}') order by id`)).rows).toEqual([{id:old,moderation_state:'rejected'},{id:candidate,moderation_state:'approved'}]);
},legacy));