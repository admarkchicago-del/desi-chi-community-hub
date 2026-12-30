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
      cover_image text, logo text, updated_at timestamptz default now());
    create table reels(id uuid primary key, user_id uuid);
    create table media_assets(
      id uuid primary key default gen_random_uuid(), uploaded_by uuid, contract_version integer default 1,
      source_module text default 'directory', source_record_id uuid, media_role text,
      removed_at timestamptz, moderation_state text default 'pending', intent_expires_at timestamptz, updated_at timestamptz,
      asset_version integer default 1, processing_state text default 'uploaded', variants jsonb default '{}'
    );
    create table admin_audit_log(actor_id uuid, action text, module text, record_table text, record_id text, diff jsonb);
    grant select, update on businesses, media_assets to service_role;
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
    grant select, update(gallery) on businesses to authenticated;
    create policy "listing owner" on businesses to authenticated using (owner_id = auth.uid());
    ${nativeFunctions.join('\n')}
    revoke all on function media_attach_v1(uuid,uuid) from public, anon;
    grant execute on function media_attach_v1(uuid,uuid) to authenticated, service_role;

    insert into businesses(id, owner_id, status) values ('${listing}', '${owner}', 'published'),
      ('${otherListing}', '${otherOwner}', 'draft'), ('${freeListing}', '${owner}', 'draft');
    insert into reels values ('${reel}', '${owner}');
    insert into storage.objects values ('${listing}/legacy-cover.png', 'business-media'),
      ('${listing}/unlisted.png', 'business-media'), ('${otherListing}/draft.png', 'business-media'),
      ('public.png', 'unrelated');
  `);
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
