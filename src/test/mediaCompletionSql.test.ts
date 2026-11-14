import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
const db=new PGlite();const owner='10000000-0000-0000-0000-000000000001',other='10000000-0000-0000-0000-000000000002',record='20000000-0000-0000-0000-000000000001',asset='30000000-0000-0000-0000-000000000001',replacement='30000000-0000-0000-0000-000000000002';
beforeAll(async()=>{
 for(const f of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical'])await db.exec(readFileSync(`src/test/fixtures/${f}.sql`,'utf8'));
 await db.exec(`alter table deals add column business_id uuid,add column status text,add column title text,add column description text,add column category_slug text,add column deal_type text,add column discount_label text,add column price_cents int,add column discount_pct int,add column ends_at timestamptz,add column starts_at timestamptz,add column submitted_at timestamptz,add column rejection_reason text,add column updated_at timestamptz,add column published_at timestamptz,add column reviewed_at timestamptz,add column reviewed_by uuid;
 create function deals_owns_business(uuid,uuid) returns boolean language sql as $$select exists(select 1 from businesses where id=$1 and owner_id=$2)$$;
 create or replace function is_deal_owner(_deal_id uuid,_user_id uuid) returns boolean language sql as $$select exists(select 1 from deals d join businesses b on b.id=d.business_id where d.id=$1 and b.owner_id=$2)$$;
 create function deals_is_staff(uuid) returns boolean language sql as $$select $1='${other}'::uuid$$;
 create function deals_audit(text,uuid,uuid,uuid,text,text,text default null) returns void language sql as $$select$$;`);
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));for(const e of journal.entries)await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(readFileSync('drizzle/migrations/0021_deals_versioned_cover_submission_v1.sql','utf8'));
 await db.exec(`insert into businesses(id,owner_id,name,slug,status)values('${record}','${owner}','Fixture','fixture','published');insert into deals(id,business_id,status,title,description,category_slug,deal_type,discount_label,ends_at)values('${record}','${record}','draft','Fixture offer','Synthetic description long enough','food','percent','10%',now()+interval '1 day');set test.uid='${owner}';`);
},60000);afterAll(()=>db.close());
const photo=async(approved=false)=>(await db.query<{ok:boolean}>('select deals_has_review_photo_v1($1,$2,$3) ok',[record,owner,approved])).rows[0].ok;
it('owned attached pending deal cover can submit for review, but cannot publish/deliver',async()=>{
 await db.exec(`insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,media_role,mime_type,file_size,processing_state,moderation_state)values('${asset}','media-asset:${asset}','${owner}/contract-v1/${asset}/original.png','${owner}',1,'deals','cover','image/png',100,'uploaded','pending');`);
 expect(await photo()).toBe(false);await db.query('select media_attach_v1($1,$2)',[asset,record]);expect(await photo()).toBe(true);expect(await photo(true)).toBe(false);
 await db.exec(`set role authenticated;select deals_submit('${record}');reset role;`);expect((await db.query('select status from deals')).rows[0]).toEqual({status:'pending'});
 expect((await db.query('select media_public_asset_v1($1,$2,$3) id',['deals',record,'cover'])).rows[0]).toEqual({id:null});
 await db.exec(`set test.uid='${other}';`);await expect(db.query('select admin_deals_approve($1)',[record])).rejects.toThrow('Approve and prepare');await db.exec(`set test.uid='${owner}';`);
});
it('cross-owner, unattached, removed and rejected covers cannot satisfy review',async()=>{
 await db.exec(`update media_assets set uploaded_by='${other}' where id='${asset}';`);expect(await photo()).toBe(false);
 await db.exec(`update media_assets set uploaded_by='${owner}',source_record_id=null where id='${asset}';`);expect(await photo()).toBe(false);
 await db.exec(`update media_assets set source_record_id='${record}',removed_at=now() where id='${asset}';`);expect(await photo()).toBe(false);
 await db.exec(`update media_assets set removed_at=null,moderation_state='rejected' where id='${asset}';`);expect(await photo()).toBe(false);
 await db.exec(`update deals set status='draft';`);await expect(db.query('select deals_submit($1)',[record])).rejects.toThrow('valid deal photo');
});
it('legacy storage photo remains valid and browser cannot call private predicate',async()=>{
 await db.exec(`update deals set image_path='legacy/cover.jpg';insert into storage.objects(name,bucket_id)values('legacy/cover.jpg','deal-media');`);expect(await photo()).toBe(true);expect(await photo(true)).toBe(true);
 expect((await db.query("select has_function_privilege('authenticated','deals_has_review_photo_v1(uuid,uuid,boolean)','EXECUTE') ok")).rows[0]).toEqual({ok:false});
 await db.exec(`update deals set image_path=null;`);
});
it('approved deal cover requires eligibility and pending/rejected replacements keep the prior approved image',async()=>{
 await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"social_share":{"path":"share.png"},"card_landscape":{"path":"card.png"}}' where id='${asset}';`);expect(await photo(true)).toBe(true);
 expect((await db.query('select media_public_asset_v1($1,$2,$3) id',['deals',record,'cover'])).rows[0]).toEqual({id:null});
 await db.exec(`set test.uid='${other}';update deals set status='pending';select admin_deals_approve('${record}');`);
 await db.exec(`insert into deals_public_v(id,title)values('${record}','Fixture');insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,created_at)values('${replacement}','media-asset:${replacement}','${owner}/contract-v1/${replacement}/original.png','${owner}',1,'deals','${record}','cover','image/png',100,'uploaded','pending',now()+interval '1 second');`);
 for(const state of ['pending','rejected']){await db.exec(`update media_assets set moderation_state='${state}' where id='${replacement}'`);expect((await db.query('select media_public_asset_v1($1,$2,$3) id',['deals',record,'cover'])).rows[0]).toEqual({id:asset});}
});
it('all eight attached-only approved role lookups obey canonical eligibility and replacement precedence',async()=>{
 const rid=(n:number)=>`40000000-0000-0000-0000-${String(n).padStart(12,'0')}`;const eid=rid(99);
 await db.exec(`insert into news_articles(id,title,status,editorial_state,published_at)values('${rid(2)}','N','published','published',now()-interval '1 hour');insert into videos_public_v(id,title,slug)values('${rid(4)}','TV','tv');insert into events(id,title,status,moderation_status,is_test,starts_at)values('${rid(5)}','E','published','approved',false,now()+interval '1 day');insert into employers(id,owner_id,is_test)values('${eid}','${owner}',false);insert into jobs(id,slug,employer_id,status,is_test)values('${rid(6)}','job','${eid}','approved',false);insert into reels(id,title,status)values('${rid(3)}','R','approved');insert into classifieds_listings(id,title,status,is_test)values('${rid(1)}','M','active',false);create or replace function marketplace_public_enabled()returns boolean language sql as 'select true';create or replace function marketplace_in_pilot_scope(text,text)returns boolean language sql as 'select true';`);
 const entries=[['directory',record,'logo'],['marketplace',rid(1),'primary'],['news',rid(2),'cover'],['reels',rid(3),'poster'],['tv',rid(4),'thumbnail'],['events',rid(5),'poster'],['jobs',eid,'logo']] as const;
 for(let i=0;i<entries.length;i++){
  const [module,source,role]=entries[i];const aid=rid(100+i),replacementId=rid(200+i),lookup=module==='jobs'?rid(6):source;
  await db.exec(`insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state)values('${aid}','media-asset:${aid}','${owner}/contract-v1/${aid}/original.png','${owner}',1,'${module}','${source}','${role}','image/png',100,'ready','approved');insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,created_at)values('${replacementId}','media-asset:${replacementId}','${owner}/contract-v1/${replacementId}/original.png','${owner}',1,'${module}','${source}','${role}','image/png',100,'uploaded','pending',now()+interval '1 second');`);
  for(const state of ['pending','rejected']){await db.exec(`update media_assets set moderation_state='${state}' where id='${replacementId}';set role anon;set test.uid='';`);expect((await db.query('select media_public_asset_v1($1,$2,$3) id',[module,lookup,role])).rows[0]).toEqual({id:aid});await db.exec('reset role');}
 }
});

it('share lookup rejects missing/stale logo variants rather than returning a broken URL',async()=>{
 const logo='40000000-0000-0000-0000-000000000100';
 expect((await db.query('select media_public_variant_v1($1,$2,$3,$4) id',['directory',record,'logo','social_share'])).rows[0]).toEqual({id:null});
 await db.query('update media_assets set variants=$1 where id=$2',[JSON.stringify({social_share:{path:'share.png',version:1}}),logo]);
 expect((await db.query('select media_public_variant_v1($1,$2,$3,$4) id',['directory',record,'logo','social_share'])).rows[0]).toEqual({id:logo});
 await db.query('update media_assets set asset_version=2 where id=$1',[logo]);
 expect((await db.query('select media_public_variant_v1($1,$2,$3,$4) id',['directory',record,'logo','social_share'])).rows[0]).toEqual({id:null});
});
