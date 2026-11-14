import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
const db = new PGlite();
const owner = '10000000-0000-0000-0000-000000000001', unrelated = '10000000-0000-0000-0000-000000000002', staff = '10000000-0000-0000-0000-000000000003';
const listing = '20000000-0000-0000-0000-000000000001', asset = '30000000-0000-0000-0000-000000000001';
beforeAll(async () => {
  for (const f of ['discoveryCanonical', 'savesCanonical', 'h5Canonical', 'mediaCanonical']) await db.exec(readFileSync(`src/test/fixtures/${f}.sql`, 'utf8'));
  await db.exec(`alter table deals add column business_id uuid,add column status text,add column title text;
    create function deals_owns_business(uuid,uuid) returns boolean language sql as $$select false$$;
    create function deals_is_staff(uuid) returns boolean language sql as $$select false$$;
    create function deals_audit(text,uuid,uuid,uuid,text,text,text default null) returns void language sql as $$select$$;
    create or replace function is_admin_user(_user_id uuid) returns boolean language sql stable as $$select $1='${staff}'::uuid$$;`);
  const journal = JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8'));
  for (const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`, 'utf8'));
  // Base synthetic fixture predates the native Directory statuses; no connected enum change.
  await db.exec(`alter type listing_status add value if not exists 'submitted'`);
  await db.exec(`insert into businesses(id,owner_id,name,slug,status) values('${listing}','${owner}','SYNTHETIC QA ONLY','synthetic-qa','draft');
    insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state)
    values('${asset}','media-asset:${asset}','${owner}/contract-v1/${asset}/original.png','${owner}',1,'directory','${listing}','logo','image/png',100,'uploaded','pending');`);
}, 60000);
afterAll(() => db.close());
async function isolatedBridge(run: (logo: string, cover: string, id: string) => Promise<void>) {
  const id = '21000000-0000-0000-0000-000000000001';
  const logo = '31000000-0000-0000-0000-000000000001', cover = '31000000-0000-0000-0000-000000000002';
  await db.exec('begin');
  try {
    await db.exec(`set test.uid='${staff}';insert into businesses(id,owner_id,name,slug,status) values('${id}','${owner}','ISOLATED BRIDGE','isolated-bridge','submitted');
      insert into media_assets(id,url,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state)
      values('${logo}','media-asset:${logo}','${owner}',1,'directory','${id}','logo','image/png',100,'uploaded','pending'),
      ('${cover}','media-asset:${cover}','${owner}',1,'directory','${id}','cover','image/png',100,'uploaded','pending');
      update businesses set logo='media-asset:${logo}',cover_image='media-asset:${cover}' where id='${id}';`);
    await run(logo, cover, id);
  } finally { await db.exec('rollback'); }
}
async function blocked(statement: string) {
  await db.exec('savepoint guard_attempt');
  await expect(db.exec(statement)).rejects.toThrow('Approved media variants required before publication');
  await db.exec('rollback to savepoint guard_attempt');
}
it('both exact pending references block approval/publication; only explicit retry after both reviews makes public variants eligible', async () => {
  await isolatedBridge(async (logo, cover, id) => {
    for (const status of ['approved', 'published']) await blocked(`update businesses set status='${status}' where id='${id}'`);
    await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"logo_square":{"path":"fixture/logo-square.png","version":1},"social_share":{"path":"fixture/logo-share.png","version":1}}' where id='${logo}'`);
    await blocked(`update businesses set status='approved' where id='${id}'`);
    await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"card_landscape":{"path":"fixture/cover.png","version":1},"social_share":{"path":"fixture/cover-share.png","version":1}}' where id='${cover}'`);
    expect((await db.query(`select status,media_public_asset_v1('directory',id,'logo') asset from businesses where id='${id}'`)).rows).toEqual([{status:'submitted',asset:null}]);
    for (const status of ['approved', 'published']) {
      await db.exec(`update businesses set status='${status}' where id='${id}';set role anon;set test.uid=''`);
      expect((await db.query(`select media_public_variant_v1('directory','${id}','logo','logo_square') logo,media_public_variant_v1('directory','${id}','cover','card_landscape') cover,media_public_variant_v1('directory','${id}','cover','social_share') social`)).rows).toEqual([{logo,cover,social:cover}]);
      await db.exec(`reset role;set test.uid='${staff}'`);
    }
    await db.exec(`insert into media_assets(id,url,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,created_at) values('31000000-0000-0000-0000-000000000003','fixture','${owner}',1,'directory','${id}','logo','image/png',100,'uploaded','pending',now()+interval '1 second')`);
    expect((await db.query(`select media_public_asset_v1('directory','${id}','logo') id`)).rows).toEqual([{id:logo}]);
    await db.exec(`update businesses set status='draft' where id='${id}'`);
    expect((await db.query(`select media_public_variant_v1('directory','${id}','cover','social_share') id`)).rows).toEqual([{id:null}]);
  });
});
it('public variant resolver rejects absent and stale versions without returning an original', async () => {
  await isolatedBridge(async (logo, cover, id) => {
    await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"logo_square":{"path":"fixture/square.png","version":1},"social_share":{"path":"fixture/share.png","version":1}}' where source_record_id='${id}';update businesses set status='published' where id='${id}'`);
    expect((await db.query(`select media_public_variant_v1('directory','${id}','logo','logo_square') id`)).rows).toEqual([{id:logo}]);
    await db.exec(`update media_assets set asset_version=2 where id='${logo}'`);
    expect((await db.query(`select media_public_variant_v1('directory','${id}','logo','logo_square') id,media_public_variant_v1('directory','${id}','cover','original') original`)).rows).toEqual([{id:null,original:null}]);
    await db.exec(`update media_assets set variants='{"logo_square":{"path":"fixture/square-v2.png","version":2}}' where id='${logo}'`);
    expect((await db.query(`select media_public_variant_v1('directory','${id}','logo','logo_square') id`)).rows).toEqual([{id:logo}]);
  });
});
it('rejected exact reference remains a blocker even when another same-listing logo is approved', async () => {
  await isolatedBridge(async (logo, cover, id) => {
    await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"social_share":{"path":"fixture/share.png","version":1}}' where id='${cover}';update media_assets set moderation_state='rejected' where id='${logo}';
      insert into media_assets(id,url,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,variants) values('31000000-0000-0000-0000-000000000004','fixture','${owner}',1,'directory','${id}','logo','image/png',100,'ready','approved','{"logo_square":{"path":"fixture/replacement.png","version":1}}')`);
    await blocked(`update businesses set status='approved' where id='${id}'`);
    expect((await db.query(`select status,logo from businesses where id='${id}'`)).rows).toEqual([{status:'submitted',logo:`media-asset:${logo}`}]);
  });
});
async function readAs(role: string, uid: string) {
  await db.exec(`set role ${role};set test.uid='${uid}';`);
  try { return (await db.query('select id,storage_path from media_assets')).rows; }
  finally { await db.exec('reset role'); }
}
it('real chain removes permissive-all fixture and adds authenticated uploader/staff only', async () => {
  const policies = (await db.query<{policyname:string;roles:string[];permissive:string}>(`select policyname,roles,permissive from pg_policies where tablename='media_assets' and cmd='SELECT'`)).rows;
  expect(policies.filter(p => p.permissive === 'PERMISSIVE')).toEqual([{policyname:'Media uploader or authorized staff read',roles:['authenticated'],permissive:'PERMISSIVE'}]);
  expect(policies.filter(p => p.permissive === 'RESTRICTIVE')).toHaveLength(2);
});
it.each([['anon',''],['authenticated',unrelated]])('%s cannot read original or pending metadata (%s)', async (role, uid) => expect(await readAs(role, uid)).toEqual([]));
it.each([owner,staff])('uploader/staff can read the saved original metadata (%s)', async uid => {
  expect(await readAs('authenticated',uid)).toEqual([{id:asset,storage_path:`${owner}/contract-v1/${asset}/original.png`}]);
});
it('public selection is still canonical and pending replacement retains approved predecessor', async () => {
  const lookup = async () => (await db.query(`select media_public_asset_v1('directory','${listing}','logo') id`)).rows[0];
  expect(await lookup()).toEqual({id:null});
  await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"logo_square":{"path":"logo.png","version":1}}';`);
  expect(await lookup()).toEqual({id:null});
  await db.exec(`update businesses set status='published';`);
  expect(await lookup()).toEqual({id:asset});
  await db.exec(`insert into media_assets(id,url,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state,created_at) values('30000000-0000-0000-0000-000000000002','media-asset:30000000-0000-0000-0000-000000000002','${owner}',1,'directory','${listing}','logo','image/png',100,'uploaded','pending',now()+interval '1 second');`);
  expect(await lookup()).toEqual({id:asset});
  expect(await readAs('anon','')).toEqual([]);
  await db.exec(`update businesses set status='draft';`);
  expect(await lookup()).toEqual({id:null});
});
it('exact pending slot blocks both listing approval and publication until that image is prepared/approved', async () => {
  const replacement='30000000-0000-0000-0000-000000000002';
  await db.exec(`set test.uid='${staff}';update businesses set logo='media-asset:${replacement}' where id='${listing}';`);
  for(const status of ['approved','published']) await expect(db.exec(`update businesses set status='${status}' where id='${listing}'`)).rejects.toThrow('Approved media variants required');
  await db.exec(`update media_assets set moderation_state='approved',processing_state='ready',variants='{"logo_square":{"path":"fixture/new-logo.png","version":1},"social_share":{"path":"fixture/new-share.png","version":1}}' where id='${replacement}';update businesses set status='approved' where id='${listing}';`);
  expect((await db.query(`select status from businesses where id='${listing}'`)).rows).toEqual([{status:'approved'}]);
  await db.exec(`update businesses set status='draft';set test.uid='';`);
});
it('original storage is not publicly selected and protected writes remain restrictive', async () => {
  await db.exec(`insert into storage.objects(name,bucket_id)values('${owner}/contract-v1/${asset}/original.png','media');alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;grant select on storage.objects to anon,authenticated;set role anon;set test.uid='';`);
  expect((await db.query('select name from storage.objects')).rows).toEqual([]);
  await db.exec(`reset role;set role authenticated;set test.uid='${owner}';`);
  expect((await db.query(`update media_assets set moderation_state='approved' where id='${asset}' returning id`)).rows).toEqual([]);
  await db.exec('reset role');
});