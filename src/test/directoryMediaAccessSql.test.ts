import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const owner = '10000000-0000-4000-8000-000000000001';
const otherOwner = '10000000-0000-4000-8000-000000000002';
const delegate = '10000000-0000-4000-8000-000000000003';
const staff = '10000000-0000-4000-8000-000000000004';
const listing = '20000000-0000-4000-8000-000000000001';
const otherListing = '20000000-0000-4000-8000-000000000002';
const reel = '20000000-0000-4000-8000-000000000003';
const freeListing = '20000000-0000-4000-8000-000000000004';
const staffCoverListing = '20000000-0000-4000-8000-000000000005';

async function installFixture(exec: (sql: string) => Promise<unknown>) {
  const mediaContract = readFileSync('src/test/fixtures/source-journal-91319945/0014_shared_media_contract_v1.sql', 'utf8');
  const nativeFunctions = mediaContract.split(/\r?\n/).filter(line =>
    line.startsWith('CREATE OR REPLACE FUNCTION public.media_can_manage_record_v1(')
    || line.startsWith('CREATE OR REPLACE FUNCTION public.media_attach_v1('),
  );
  expect(nativeFunctions).toHaveLength(2);
  await exec(`
    do $$begin
      if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
    end$$;
    create schema auth;
    create schema private;
    create schema storage;
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('test.uid', true), '')::uuid$$;
    create function is_admin_user(uuid) returns boolean language sql stable as $$select $1 = '${staff}'$$;
    create table businesses(id uuid primary key, owner_id uuid, status text, gallery jsonb default '[]',
      cover_image text, logo text, updated_at timestamptz default now(), sales_notes text, admin_notes text, entity_id uuid);
    create table reels(id uuid primary key, user_id uuid);
    create table media_assets(
      id uuid primary key default gen_random_uuid(), uploaded_by uuid, contract_version integer default 1,
      source_module text default 'directory', source_record_id uuid, media_role text,
      removed_at timestamptz, moderation_state text default 'pending', intent_expires_at timestamptz, updated_at timestamptz,
      asset_version integer default 1, processing_state text default 'uploaded', variants jsonb default '{}',
      created_at timestamptz default now()
    );
    create table jobs_qualifying_supply_v(id uuid, employer_id uuid);
    create function media_public_eligible_v1(_module text, _record uuid, _role text)
    returns boolean language sql stable as $$
      select _module = 'directory' and exists(select 1 from businesses where id = _record and status = 'published')
    $$;
    create table admin_audit_log(actor_id uuid, action text, module text, record_table text, record_id text, diff jsonb);
    grant select, update on businesses, media_assets to service_role;
    alter table media_assets enable row level security;
    grant select on media_assets to authenticated;
    create policy "uploader metadata" on media_assets for select to authenticated using (uploaded_by = auth.uid());
    create table private.fixture_entitlements(business_id uuid primary key, gallery_limit integer, cover boolean);
    create function business_entitlement_int(_business uuid, _feature text, _fallback integer)
    returns integer language sql stable as $$
      select coalesce((select gallery_limit from private.fixture_entitlements
        where business_id = _business and _feature = 'profile.gallery_limit'), _fallback)
    $$;
    create function business_entitlement_bool(_business uuid, _feature text)
    returns boolean language sql stable as $$
      select (select cover from private.fixture_entitlements where business_id = _business and _feature = 'profile.cover_image')
    $$;
    create table storage.objects(name text, bucket_id text);
    create function storage.foldername(_name text) returns text[] language sql immutable as $$
      select (string_to_array(_name, '/'))[1:array_length(string_to_array(_name, '/'), 1) - 1]
    $$;
    create function storage_business_media_readable(_name text)
    returns boolean language sql stable security definer set search_path = '' as $$
      select exists(select 1 from public.businesses b where b.id::text = (storage.foldername(_name))[1]
        and (b.owner_id = auth.uid() or public.is_admin_user(auth.uid()) or b.status = 'published'))
    $$;
    alter table storage.objects enable row level security;
    grant usage on schema storage, auth to anon, authenticated;
    grant select on storage.objects to anon, authenticated;
    create policy "business media read" on storage.objects for select to anon, authenticated
      using (bucket_id = 'business-media' and public.storage_business_media_readable(name));
    create policy "unrelated bucket" on storage.objects for select to anon, authenticated using (bucket_id = 'unrelated');
    alter table businesses enable row level security;
    grant select(id, owner_id, status, gallery, cover_image, logo, updated_at),
      update(gallery, cover_image, logo) on businesses to authenticated;
    create policy "listing owner" on businesses to authenticated using (owner_id = auth.uid());
    ${nativeFunctions.join('\n')}
    revoke all on function media_attach_v1(uuid,uuid) from public, anon;
    grant execute on function media_attach_v1(uuid,uuid) to authenticated, service_role;

    insert into businesses(id, owner_id, status) values ('${listing}', '${owner}', 'published'),
      ('${otherListing}', '${otherOwner}', 'draft'), ('${freeListing}', '${owner}', 'draft'),
      ('${staffCoverListing}', '${owner}', 'published');
    insert into reels values ('${reel}', '${owner}');
    insert into storage.objects values ('${listing}/legacy-cover.png', 'business-media'),
      ('${listing}/unlisted.png', 'business-media'), ('${otherListing}/draft.png', 'business-media'),
      ('public.png', 'unrelated');
  `);
  const nativeGuard = readFileSync('src/test/fixtures/source-journal-91319945/0017_approved_media_lookup_v1.sql', 'utf8')
    .split(/\r?\n/).filter(line => line.startsWith('CREATE OR REPLACE FUNCTION public.media_reference_guard_v1(')
      || line.startsWith('CREATE TRIGGER business_media_reference_v1 '));
  expect(nativeGuard).toHaveLength(2);
  await exec(nativeGuard.join('\n'));
  await exec(readFileSync('src/test/fixtures/source-journal-91319945/0019_media_jobs_public_lookup_v1.sql', 'utf8'));
  await exec(readFileSync('scripts/staging/p6_directory_media_access.sql', 'utf8'));
}

beforeAll(() => installFixture(sql => db.exec(sql)));

afterAll(() => db.close());

async function asViewer<T>(role: 'anon' | 'authenticated', uid: string, sql: string, params: unknown[] = []) {
  return db.transaction(async tx => {
    await tx.exec(`set local role ${role}`);
    await tx.query("select set_config('test.uid', $1, true)", [uid]);
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function createAsset(role: string, uploader = owner, module = 'directory') {
  const result = await db.query<{ id: string }>(
    'insert into media_assets(media_role, uploaded_by, source_module) values($1,$2,$3) returning id',
    [role, uploader, module],
  );
  return result.rows[0].id;
}

function attach(id: string, record = listing, uid = owner) {
  return asViewer('authenticated', uid, 'select media_attach_v1($1,$2) as id', [id, record]);
}

async function attachedTo(id: string) {
  return (await db.query<{ record: string | null }>(
    'select source_record_id as record from media_assets where id=$1', [id],
  )).rows[0].record;
}

const setGallery = (slots: string[]) => asViewer('authenticated', owner,
  'update businesses set gallery=$1::jsonb where id=$2 returning gallery', [JSON.stringify(slots), listing]);

it('denies fresh signing and listing of published legacy objects to anonymous, unrelated and delegated users', async () => {
  const readObjects = (role: 'anon' | 'authenticated', uid: string) =>
    asViewer(role, uid, 'select name from storage.objects order by name');
  const publishedObjects = [{ name: `${listing}/legacy-cover.png` }, { name: `${listing}/unlisted.png` }];
  const draftObject = { name: `${otherListing}/draft.png` };
  const unrelatedBucket = { name: 'public.png' };
  expect(await readObjects('anon', '')).toEqual([unrelatedBucket]);
  expect(await readObjects('authenticated', delegate)).toEqual([unrelatedBucket]);
  expect(await readObjects('authenticated', otherOwner)).toEqual([draftObject, unrelatedBucket]);
  expect(await readObjects('authenticated', owner)).toEqual([...publishedObjects, unrelatedBucket]);
  expect(await readObjects('authenticated', staff)).toEqual([...publishedObjects, draftObject, unrelatedBucket]);
});

it('rejects delegated and wrong-business attachment even when the caller uploaded the asset', async () => {
  const delegatedUpload = await createAsset('gallery', delegate);
  const ownerUpload = await createAsset('gallery');
  await expect(attach(delegatedUpload, listing, delegate)).rejects.toThrow('Not authorized to attach this asset');
  await expect(attach(ownerUpload, otherListing)).rejects.toThrow('Not authorized to attach this asset');
  expect(await attachedTo(delegatedUpload)).toBeNull();
  expect(await attachedTo(ownerUpload)).toBeNull();
});

it('shares the gallery quota with legacy slots and pending attachments, retaining exact references only once', async () => {
  await db.query('insert into private.fixture_entitlements values ($1,2,false)', [listing]);
  const first = await createAsset('gallery');
  const second = await createAsset('gallery');
  await setGallery(['legacy-signed-url', `media-asset:${first}`]);
  expect(await attach(first)).toEqual([{ id: first }]);
  expect(await attach(first)).toEqual([{ id: first }]);
  await expect(attach(second)).rejects.toMatchObject({ code: '23514' });
  expect(await attachedTo(second)).toBeNull();

  await setGallery([]);
  expect(await attach(second)).toEqual([{ id: second }]);
  await expect(setGallery(['another-legacy-url'])).rejects.toMatchObject({ code: '23514' });
  await setGallery([`media-asset:${first}`]);
  await expect(setGallery([`media-asset:${first}`, `media-asset:${first}`])).rejects.toMatchObject({ code: '23514' });

  const replacement = await createAsset('gallery');
  await db.query("update media_assets set moderation_state='rejected' where id=$1", [second]);
  expect(await attach(replacement)).toEqual([{ id: replacement }]);
  await expect(db.query("update media_assets set moderation_state='approved' where id=$1", [second]))
    .rejects.toMatchObject({ code: '23514' });
  await db.query('update media_assets set removed_at=now() where id=$1', [replacement]);
  await db.query("update media_assets set moderation_state='approved' where id=$1", [second]);
});

it('allows five gallery slots without an override and rechecks a changed limit at attachment time', async () => {
  await db.query(`update businesses set gallery='["photo1","photo2","photo3","photo4"]' where id=$1`, [freeListing]);
  const fifth = await createAsset('gallery');
  const sixth = await createAsset('gallery');
  expect(await attach(fifth, freeListing)).toEqual([{ id: fifth }]);
  await expect(attach(sixth, freeListing)).rejects.toMatchObject({ code: '23514' });

  await db.query('insert into private.fixture_entitlements values($1,6,false)', [freeListing]);
  const seventh = await createAsset('gallery');
  expect(await attach(sixth, freeListing)).toEqual([{ id: sixth }]);
  await db.query('update private.fixture_entitlements set gallery_limit=4 where business_id=$1', [freeListing]);
  await expect(attach(seventh, freeListing)).rejects.toMatchObject({ code: '23514' });
  expect(await attach(sixth, freeListing)).toEqual([{ id: sixth }]);
  expect(await attachedTo(seventh)).toBeNull();
});

it('requires a cover entitlement, including on direct writes and when a rejected cover is reactivated', async () => {
  const cover = await createAsset('cover', otherOwner);
  await expect(attach(cover, otherListing, otherOwner)).rejects.toMatchObject({ code: '23514' });
  expect(await attachedTo(cover)).toBeNull();
  await expect(db.query('update media_assets set source_record_id=$1 where id=$2', [otherListing, cover]))
    .rejects.toMatchObject({ code: '23514' });
  await expect(db.query("insert into media_assets(media_role, source_record_id) values('cover',$1)", [otherListing]))
    .rejects.toMatchObject({ code: '23514' });
  await db.query('insert into private.fixture_entitlements values($1,5,true)', [otherListing]);
  expect(await attach(cover, otherListing, otherOwner)).toEqual([{ id: cover }]);
  await db.query('update private.fixture_entitlements set cover=false where business_id=$1', [otherListing]);
  expect(await attach(cover, otherListing, otherOwner)).toEqual([{ id: cover }]);
  await db.query("update media_assets set moderation_state='rejected' where id=$1", [cover]);
  await expect(db.query("update media_assets set moderation_state='pending' where id=$1", [cover]))
    .rejects.toMatchObject({ code: '23514' });
});

it('leaves Directory logos and other modules on their existing authorization paths', async () => {
  const logo = await createAsset('logo');
  const poster = await createAsset('poster', owner, 'reels');
  expect(await attach(logo)).toEqual([{ id: logo }]);
  expect(await attach(poster, reel)).toEqual([{ id: poster }]);
  await expect(attach(logo, otherListing)).rejects.toThrow('Not authorized to attach this asset');
  expect(await attachedTo(logo)).toBe(listing);
});

it('scopes staff approval to the service role and the exact attachment snapshot', async () => {
  const asset = await createAsset('gallery');
  const approve = `select directory_media_approve_v1($1,$2,'gallery',1,'pending','uploaded','{}','{}') as approved`;
  await expect(asViewer('authenticated', staff, approve, [asset, null])).rejects.toMatchObject({ code: '42501' });
  await expect(asViewer('anon', '', approve, [asset, null])).rejects.toMatchObject({ code: '42501' });
  await db.transaction(async tx => {
    await tx.exec('set local role service_role');
    expect((await tx.query(approve, [asset, listing])).rows).toEqual([{ approved: false }]);
    expect((await tx.query(approve, [asset, null])).rows).toEqual([{ approved: true }]);
    expect((await tx.query(approve, [asset, null])).rows).toEqual([{ approved: false }]);
  });
});

const submitSql = 'select directory_listing_submit_media_v1($1,$2,$3,$4,$5) as saved';

it('locks and updates the owner listing with column-level SELECT grants', async () => {
  await expect(asViewer('authenticated', owner, 'select * from businesses where id=$1', [listing]))
    .rejects.toMatchObject({ code: '42501' });
  const cover = 'https://example.test/legacy-cover.png';
  expect(await asViewer('authenticated', owner, submitSql, [listing, null, null, cover, null]))
    .toEqual([{ saved: true }]);
  expect(await asViewer('authenticated', owner, 'select cover_image, logo from businesses where id=$1', [listing]))
    .toEqual([{ cover_image: cover, logo: null }]);
  expect(await asViewer('authenticated', owner, submitSql, [listing, cover, null, null, null]))
    .toEqual([{ saved: true }]);
});

it('keeps an approved stale retry asset detached and preserves the staff cover selected for public display', async () => {
  const staffCover = await createAsset('cover');
  const retryCover = await createAsset('cover');
  const oldReference = 'media-asset:30000000-0000-4000-8000-000000000001';
  const staffReference = `media-asset:${staffCover}`;
  await db.query(`insert into private.fixture_entitlements values ($1,5,true)
    on conflict (business_id) do update set cover=true`, [listing]);
  await db.query(`update media_assets set moderation_state='approved', processing_state='ready',
    variants='{"social_share":{"path":"cover.png","version":1}}',
    created_at=case when id=$1 then now() else now()+interval '1 day' end where id in ($1,$2)`, [staffCover, retryCover]);
  await attach(staffCover);
  await db.query('update businesses set cover_image=$1 where id=$2', [staffReference, listing]);

  const publicCover = () => asViewer('anon', '', `select media_public_asset_v1('directory',$1,'cover') as id`, [listing]);
  expect(await publicCover()).toEqual([{ id: staffCover }]);
  expect(await asViewer('authenticated', owner, submitSql, [listing, oldReference, null, `media-asset:${retryCover}`, null]))
    .toEqual([{ saved: false }]);
  expect(await asViewer('authenticated', owner, submitSql, [listing, oldReference, null, null, null]))
    .toEqual([{ saved: false }]);
  expect(await attachedTo(retryCover)).toBeNull();
  expect((await db.query('select cover_image from businesses where id=$1', [listing])).rows)
    .toEqual([{ cover_image: staffReference }]);
  expect(await publicCover()).toEqual([{ id: staffCover }]);
});

it('saves an owner logo without reattaching or replacing the approved staff cover', async () => {
  const staffCover = await createAsset('cover', staff);
  const ownerLogo = await createAsset('logo');
  const differentStaffCover = await createAsset('cover', staff);
  const coverReference = `media-asset:${staffCover}`;
  const logoReference = `media-asset:${ownerLogo}`;
  await db.query('insert into private.fixture_entitlements values ($1,5,true)', [staffCoverListing]);
  await db.query(`update media_assets set source_record_id=$1, moderation_state='approved', processing_state='ready',
    variants='{"social_share":{"path":"cover.png","version":1}}',
    created_at=case when id=$2 then now() else now()-interval '1 day' end where id in ($2,$3)`,
  [staffCoverListing, staffCover, differentStaffCover]);
  await db.query('update businesses set cover_image=$1 where id=$2', [coverReference, staffCoverListing]);
  await db.query("update private.fixture_entitlements set cover=false where business_id=$1", [staffCoverListing]);
  await db.query(`update media_assets set moderation_state='approved', processing_state='ready',
    variants='{"logo_square":{"path":"logo.png","version":1}}' where id=$1`, [ownerLogo]);

  expect(await asViewer('authenticated', owner, 'select id from media_assets where id=$1', [staffCover])).toEqual([]);
  expect(await asViewer('authenticated', owner, submitSql, [staffCoverListing, coverReference, null, coverReference, logoReference]))
    .toEqual([{ saved: true }]);
  expect(await asViewer('authenticated', owner, submitSql, [staffCoverListing, coverReference, logoReference, coverReference, logoReference]))
    .toEqual([{ saved: true }]);
  expect(await attachedTo(ownerLogo)).toBe(staffCoverListing);
  expect((await db.query('select cover_image, logo from businesses where id=$1', [staffCoverListing])).rows)
    .toEqual([{ cover_image: coverReference, logo: logoReference }]);
  expect(await asViewer('anon', '', `select media_public_asset_v1('directory',$1,'cover') as id`, [staffCoverListing]))
    .toEqual([{ id: staffCover }]);
  await expect(asViewer('authenticated', owner, submitSql,
    [staffCoverListing, coverReference, logoReference, `media-asset:${differentStaffCover}`, logoReference]))
    .rejects.toMatchObject({ code: '42501' });
  await expect(asViewer('authenticated', owner, 'update businesses set cover_image=$1 where id=$2',
    [`media-asset:${differentStaffCover}`, staffCoverListing])).rejects.toThrow('Invalid or cross-owner media reference');
});

it('rolls back the first attachment if the second slot fails, and permits only the listing owner', async () => {
  const cover = await createAsset('cover');
  const wrongLogo = await createAsset('gallery');
  const logo = await createAsset('logo');
  const coverReference = `media-asset:${cover}`;
  const logoReference = `media-asset:${logo}`;
  await db.query(`insert into private.fixture_entitlements values ($1,5,true)
    on conflict (business_id) do update set cover=true`, [freeListing]);

  await expect(asViewer('authenticated', delegate, submitSql, [freeListing, null, null, coverReference, null]))
    .rejects.toMatchObject({ code: '42501' });
  await expect(asViewer('anon', '', submitSql, [freeListing, null, null, coverReference, null]))
    .rejects.toMatchObject({ code: '42501' });
  await expect(asViewer('authenticated', owner, submitSql, [freeListing, null, null, coverReference, `media-asset:${wrongLogo}`]))
    .rejects.toMatchObject({ code: '42501' });
  expect(await attachedTo(cover)).toBeNull();
  expect(await asViewer('authenticated', owner, submitSql, [freeListing, null, null, coverReference, logoReference]))
    .toEqual([{ saved: true }]);
  expect(await attachedTo(cover)).toBe(freeListing);
  expect(await attachedTo(logo)).toBe(freeListing);
  expect(await asViewer('authenticated', owner, submitSql, [freeListing, coverReference, logoReference, null, logoReference]))
    .toEqual([{ saved: true }]);
  expect((await db.query('select cover_image,logo from businesses where id=$1', [freeListing])).rows)
    .toEqual([{ cover_image: null, logo: logoReference }]);
});

// Point DIRECTORY_MEDIA_LOCK_TEST_URL at a disposable loopback PostgreSQL
// instance. This test creates and drops its own database on that instance.
const lockTestUrl = process.env.DIRECTORY_MEDIA_LOCK_TEST_URL;
it.skipIf(!lockTestUrl)('staff replacement and reapproval serialize across two PostgreSQL sessions', async () => {
  const url = new URL(lockTestUrl!);
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(url.hostname);
  expect(url.search).toBe('');
  const database = `directory_media_${randomUUID().replace(/-/g, '')}`;
  const control = postgres(url.toString(), { max: 1 });
  url.pathname = `/${database}`;
  const staffSession = postgres(url.toString(), { max: 1 });
  const reviewSession = postgres(url.toString(), { max: 1 });
  let created = false;
  const rejected = '30000000-0000-4000-8000-000000000001';
  const replacement = '30000000-0000-4000-8000-000000000002';
  const ready = {
    card_landscape: { path: 'approved/card.png', version: 1 },
    social_share: { path: 'approved/social.png', version: 1 },
  };
  try {
    await control`create database ${control(database)}`;
    created = true;
    await installFixture(sql => staffSession.unsafe(sql));
    await staffSession.unsafe(readFileSync(
      'src/test/fixtures/source-journal-91319945/0032_directory_replacement_null_contract_guard.sql', 'utf8',
    ));
    await staffSession`insert into private.fixture_entitlements values (${otherListing}, 5, true)`;
    await staffSession`insert into media_assets(id, source_record_id, media_role, moderation_state, processing_state, variants)
      values (${rejected}, ${otherListing}, 'cover', 'rejected', 'ready', ${staffSession.json(ready)}),
      (${replacement}, ${otherListing}, 'cover', 'approved', 'ready', ${staffSession.json(ready)})`;
    const [{ revision }] = await staffSession`update businesses set cover_image=${`media-asset:${rejected}`}
      where id=${otherListing} returning updated_at::text as revision`;
    const [{ pid: reviewerPid }] = await reviewSession`select pg_backend_pid() as pid`;
    let review: Promise<boolean> | undefined;
    try {
      await staffSession.begin(async tx => {
        await tx`set local lock_timeout='2s'`;
        const [{ pid: staffPid }] = await tx`select pg_backend_pid() as pid`;
        expect(staffPid).not.toBe(reviewerPid);
        await tx`select id from businesses where id=${otherListing} for update`;
        await expect(reviewSession.begin(async reviewer => {
          await reviewer`set local statement_timeout='1s'`;
          await reviewer`set local role service_role`;
          await reviewer`update media_assets set moderation_state='approved' where id=${rejected}`;
        })).rejects.toMatchObject({ code: '55P03' });

        review = reviewSession.begin(async reviewer => {
          await reviewer`set local statement_timeout='8s'`;
          await reviewer`set local role service_role`;
          const [{ approved }] = await reviewer`select directory_media_approve_v1(${rejected},${otherListing},
            'cover',1,'rejected','ready',${reviewer.json(ready)},${reviewer.json(ready)}) as approved`;
          return approved;
        });
        // Mark early failure handled while the staff transaction is open.
        void review.catch(() => undefined);
        await expect.poll(async () => {
          const [{ blockers }] = await tx`select pg_blocking_pids(${reviewerPid}) as blockers`;
          return blockers;
        }, { timeout: 3000 }).toContain(staffPid);

        await tx`set local role authenticated`;
        await tx`select set_config('test.uid', ${staff}, true)`;
        const [{ listing: result }] = await tx`select admin_directory_assign_replacement_v1(${otherListing},'cover',
          ${replacement},1,${revision}::timestamptz,'draft',${`media-asset:${rejected}`}) as listing`;
        expect(result.cover_image).toBe(`media-asset:${replacement}`);
      });
      await expect(review).resolves.toBe(true);
      expect(await staffSession`select cover_image from businesses where id=${otherListing}`)
        .toEqual([{ cover_image: `media-asset:${replacement}` }]);
      expect(await staffSession`select moderation_state from media_assets where id=${rejected}`)
        .toEqual([{ moderation_state: 'approved' }]);
    } finally {
      await review?.catch(() => undefined);
    }
  } finally {
    await Promise.all([staffSession.end(), reviewSession.end()]);
    try {
      if (created) await control`drop database ${control(database)}`;
    } finally {
      await control.end();
    }
  }
}, 20000);
