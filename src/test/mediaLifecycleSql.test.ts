// Isolated metadata/RPC/public-selection certification, NOT byte-upload or edge processing.
// Asset creation and review state are service fixtures: production has no SQL upload/review RPC.
// Real owner attachment/manual/remove and public variant RPCs run against additive migrations.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
const db=new PGlite();
const owner='11000000-0000-0000-0000-000000000001',other='11000000-0000-0000-0000-000000000002';
const rid=(n:number)=>`51000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const eid=rid(99);
beforeAll(async()=>{
 for(const f of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical'])await db.exec(readFileSync(`src/test/fixtures/${f}.sql`,'utf8'));
 await db.exec(`alter table jobs add column submitter_id uuid;alter table videos add column business_id uuid;alter table deals add column business_id uuid,add column status text,add column title text;
 create function jobs_owns_employer(uuid,uuid) returns boolean language sql as $$select exists(select 1 from employers where id=$1 and owner_id=$2)$$;create function deals_owns_business(uuid,uuid) returns boolean language sql as $$select exists(select 1 from businesses where id=$1 and owner_id=$2)$$;
 create or replace function is_deal_owner(_deal_id uuid,_user_id uuid) returns boolean language sql as $$select exists(select 1 from deals d join businesses b on b.id=d.business_id where d.id=$1 and b.owner_id=$2)$$;
 create function deals_is_staff(uuid) returns boolean language sql as $$select false$$;
 create function deals_audit(text,uuid,uuid,uuid,text,text,text default null) returns void language sql as $$select$$;`);
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));for(const e of journal.entries)await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(`insert into businesses(id,owner_id,name,slug,status)values('${rid(0)}','${owner}','Fixture','fixture','published');
 insert into classifieds_listings(id,title,status,is_test)values('${rid(1)}','M','active',false);
 insert into news_articles(id,title,status,editorial_state,published_at)values('${rid(2)}','N','published','published',now()-interval '1 hour');
 insert into reels(id,title,status)values('${rid(3)}','R','approved');
 insert into videos_public_v(id,title,slug)values('${rid(4)}','TV','tv');
 insert into events(id,title,status,moderation_status,is_test,starts_at)values('${rid(5)}','E','published','approved',false,now()+interval '1 day');
 insert into employers(id,owner_id,is_test)values('${eid}','${owner}',false);insert into jobs(id,slug,employer_id,status,is_test)values('${rid(6)}','job','${eid}','approved',false);
 insert into deals(id,business_id,status,title)values('${rid(7)}','${rid(0)}','published','D');insert into deals_public_v(id,title)values('${rid(7)}','D');
 update classifieds_listings set seller_id='${owner}';update news_articles set created_by='${owner}';update reels set user_id='${owner}';update events set submitter_id='${owner}';insert into videos(id,submitter_id,status)values('${rid(4)}','${owner}','approved');
 create or replace function marketplace_public_enabled()returns boolean language sql as 'select true';
 create or replace function marketplace_in_pilot_scope(text,text)returns boolean language sql as 'select true';`);
},60000);afterAll(()=>db.close());

// [module, source record, role, lookup record, unpublish SQL]
const cases=[
 ['directory',rid(0),'cover',rid(0),`update businesses set status='draft' where id='${rid(0)}'`],
 ['marketplace',rid(1),'primary',rid(1),`update classifieds_listings set status='draft' where id='${rid(1)}'`],
 ['news',rid(2),'cover',rid(2),`update news_articles set status='draft',editorial_state='draft' where id='${rid(2)}'`],
 ['reels',rid(3),'poster',rid(3),`update reels set status='draft' where id='${rid(3)}'`],
 ['tv',rid(4),'thumbnail',rid(4),`delete from videos_public_v where id='${rid(4)}'`],
 ['events',rid(5),'poster',rid(5),`update events set status='draft' where id='${rid(5)}'`],
 ['jobs',eid,'logo',rid(6),`update jobs set status='draft' where id='${rid(6)}'`],
 ['deals',rid(7),'cover',rid(7),`delete from deals_public_v where id='${rid(7)}'`],
] as const;
const lookup=async(m:string,r:string,role:string)=>{await db.exec(`set role anon;set test.uid='';`);try{return (await db.query<{id:string|null}>('select media_public_asset_v1($1,$2,$3) id',[m,r,role])).rows[0].id;}finally{await db.exec('reset role');}};
const insertAsset=(id:string,module:string,source:string|null,role:string,state:string,proc:string,offset=0)=>db.exec(`insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,created_at)values('${id}','media-asset:${id}','${owner}/contract-v1/${id}/original.png','${owner}',1,'${module}',${source?`'${source}'`:'null'},'${role}','image/png',100,'${proc}','${state}',now()+interval '${offset} second');`);

cases.forEach(([module,source,role,lookupId,unpublish],i)=>{
 it(`${module}/${role}: owner metadata RPCs and eligible current-version public selection`,async()=>{
  const a=rid(300+i),b=rid(400+i);
  await insertAsset(a,module,null,role,'pending','uploaded');
  await db.exec(`set test.uid='${other}';set role authenticated;`);
  await expect(db.query('select media_attach_v1($1,$2)',[a,source])).rejects.toThrow('Not authorized');
  await expect(db.query('select media_manual_v1($1,1,$2)',[a,{mode:'contain',x:.5,y:.5}])).rejects.toThrow('unauthorized');
  await expect(db.query('select media_remove_v1($1,1)',[a])).rejects.toThrow('unauthorized');
  await db.exec(`reset role;set test.uid='${owner}';set role authenticated;`);
  expect((await db.query('select media_attach_v1($1,$2) id',[a,source])).rows[0]).toEqual({id:a});
  expect((await db.query('select id from media_assets where id=$1',[a])).rows).toEqual([{id:a}]);
  expect((await db.query('select media_manual_v1($1,1,$2) version',[a,{mode:'contain',x:.5,y:.5}])).rows[0]).toEqual({version:2});
  await expect(db.query('select media_manual_v1($1,1,$2)',[a,{mode:'contain',x:.5,y:.5}])).rejects.toThrow('Stale');
  await expect(db.query('select media_remove_v1($1,1)',[a])).rejects.toThrow('Stale');
  await db.exec('reset role');
  expect(await lookup(module,lookupId,role)).toBeNull(); // pending is private
  await db.exec(`set test.uid='${other}';set role authenticated;`);
  expect((await db.query('select id from media_assets where id=$1',[a])).rows).toEqual([]); // cross-owner cannot read
  await db.exec('reset role;');
  // Service review fixture only; no SQL review RPC exists.
  await db.query(`update media_assets set moderation_state='approved',processing_state='ready',variants=$2 where id=$1`,[a,{social_share:{path:'fixture/share.png',version:2},[role==='logo'?'logo_square':module==='reels'?'reel_poster':module==='tv'?'video_thumbnail':module==='events'?'poster_portrait':'card_landscape']:{path:'fixture/card.png',version:2}}]);
  const variant=async(name='social_share')=>{
   await db.exec(`set role anon;set test.uid='';`);
   try{return (await db.query('select media_public_variant_v1($1,$2,$3,$4) id',[module,lookupId,role,name])).rows[0];}
   finally{await db.exec('reset role');}
  };
  expect(await variant()).toEqual({id:a});
  expect(await variant(role==='logo'?'logo_square':module==='reels'?'reel_poster':module==='tv'?'video_thumbnail':module==='events'?'poster_portrait':'card_landscape')).toEqual({id:a});
  expect(await variant('missing_variant')).toEqual({id:null});
  await db.exec(`update media_assets set variants=jsonb_set(variants,'{social_share,version}','1') where id='${a}'`);
  expect(await variant()).toEqual({id:null});
  await db.exec(`update media_assets set variants=jsonb_set(variants,'{social_share,version}','2') where id='${a}'`);
  expect(await lookup(module,lookupId,role)).toBe(a);
  await insertAsset(b,module,null,role,'pending','uploaded',1);
  await db.exec(`set test.uid='${other}';set role authenticated;`);
  await expect(db.query('select media_attach_v1($1,$2)',[b,source])).rejects.toThrow('Not authorized');
  await db.exec(`reset role;set test.uid='${owner}';set role authenticated;`);
  await db.query('select media_attach_v1($1,$2)',[b,source]);await db.exec('reset role');
  for(const s of ['pending','rejected']){await db.exec(`update media_assets set moderation_state='${s}' where id='${b}'`);expect(await lookup(module,lookupId,role)).toBe(a);expect(await variant()).toEqual({id:a});}
  await db.exec(unpublish);
  expect(await lookup(module,lookupId,role)).toBeNull();
  expect(await variant()).toEqual({id:null});
  await db.exec(`set test.uid='${owner}';set role authenticated;`);
  expect((await db.query('select media_remove_v1($1,1) ok',[b])).rows[0]).toEqual({ok:true});
  await db.exec('reset role');
 });
});
