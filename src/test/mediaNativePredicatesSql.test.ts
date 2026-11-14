// Isolated native CONTENT predicates, not upload bytes/edge processing.
// Predicate bodies are extracted verbatim from the latest applicable migration.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const owner = '12000000-0000-0000-0000-000000000001';
const other = '12000000-0000-0000-0000-000000000002';
const staff = '12000000-0000-0000-0000-000000000003';
const id = (n: number) => `52000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const sources: Record<string, string> = {};

function productionFunction(name: string): string {
  let body: string | undefined;
  for (const file of readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(`supabase/migrations/${file}`, 'utf8');
    const pattern = new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\s*\\([^;]*?AS\\s+(\\$\\w*\\$)`, 'gis');
    for (const match of sql.matchAll(pattern)) {
      const start = match.index;
      const delimiter = match[1];
      const end = sql.indexOf(`${delimiter};`, start + match[0].length);
      if (end < 0) throw new Error(`Unterminated ${name} in ${file}`);
      body = sql.slice(start, end + delimiter.length + 1);
      sources[name] = file;
    }
  }
  if (!body) throw new Error(`Missing production function: ${name}`);
  return body;
}
const as = async (uid: string) => db.exec(`reset role;set test.uid='${uid}';set role authenticated;`);
const service = async () => db.exec(`reset role;set test.uid='';`);
const status = async (table: string, record: string, field = 'status') => {
  await service();
  return (await db.query<Record<string, string>>(`select ${field} from ${table} where id=$1`, [record])).rows[0][field];
};

beforeAll(async () => {
  for (const f of ['discoveryCanonical', 'savesCanonical', 'h5Canonical', 'mediaCanonical']) {
    await db.exec(readFileSync(`src/test/fixtures/${f}.sql`, 'utf8'));
  }
  // Minimal missing legacy columns/enums. No predicate is replaced with a mock.
  await db.exec(`
    alter type listing_status add value 'pending_review';
    alter type classified_status add value 'pending';alter type classified_status add value 'rejected';
    alter type classified_status add value 'suspended';alter type classified_status add value 'spam';
    alter type classified_status add value 'archived';alter type classified_status add value 'expired';alter type classified_status add value 'sold';
    alter type news_editorial_state add value 'in_review';alter type news_editorial_state add value 'approved';
    alter type news_editorial_state add value 'rejected';alter type news_editorial_state add value 'scheduled';
    alter type reel_status add value if not exists 'pending';alter type reel_status add value if not exists 'archived';
    create type commercial_source as enum ('free_default');create type featured_tier as enum ('free');
    create type video_status as enum ('draft','rejected','pending','published','archived');
    create type job_status as enum ('draft','pending','approved','rejected','closed','expired');
    create type reel_prospect_stage as enum ('prospect','contacted','invited','activated','first_draft','submitted');
    alter table jobs add column if not exists submitter_id uuid;
    alter table jobs add column application_method text,add column application_target text,add column moderation_status text,add column rejection_reason text,add column updated_at timestamptz;
    alter table videos add column business_id uuid,add column title text,add column description text,
      add column external_video_id text,add column provider text,add column category text,
      add column submitted_at timestamptz,add column rejection_reason text,add column updated_at timestamptz,
      add column published_at timestamptz,add column slug text,add column reviewed_by uuid,
      add column reviewed_at timestamptz,add column editor_id uuid,add column archived_at timestamptz,add column thumbnail text;
    alter table videos alter column status type video_status using status::video_status;
    alter table deals add column business_id uuid,add column status text,add column title text;
    create table reel_creator_prospects(creator_user_id uuid,first_submission_at timestamptz,stage reel_prospect_stage);
    create table if not exists reel_moderation_notes(reel_id uuid,author_id uuid,note text);
    create table if not exists job_moderation_logs(job_id uuid,actor_id uuid,action text,notes text);
    create table fixture_effects(kind text);
    create function jobs_owns_employer(uuid,uuid) returns boolean language sql as $$select exists(select 1 from employers where id=$1 and owner_id=$2)$$;
    create function deals_owns_business(uuid,uuid) returns boolean language sql as $$select exists(select 1 from businesses where id=$1 and owner_id=$2)$$;
    create function deals_is_staff(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function deals_audit(text,uuid,uuid,uuid,text,text,text default null) returns void language sql as $$insert into fixture_effects values('deals_audit')$$;
    create or replace function is_admin_user(_user_id uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function marketplace_permission(uuid,text) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function can_act_for_business(uuid,uuid) returns boolean language sql as $$select $2 is null or exists(select 1 from businesses where id=$2 and owner_id=$1)$$;
    create function marketplace_listing_duration_days(uuid) returns int language sql as $$select 30$$;
    create function news_is_contributor(uuid) returns boolean language sql as $$select $1 in ('${owner}'::uuid,'${other}'::uuid,'${staff}'::uuid)$$;
    create function news_is_editor(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function news_record_revision(uuid,text,uuid,news_editorial_state,news_editorial_state,text) returns int language sql as $$insert into fixture_effects values('news_revision') returning 1$$;
    create function news_audit(text,uuid,uuid,text,text,jsonb) returns void language sql as $$insert into fixture_effects values('news_audit')$$;
    create function reels_is_staff(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function reels_require_review() returns uuid language plpgsql as $$begin if not reels_is_staff(auth.uid()) or auth.uid() is null then raise exception 'Staff access required';end if;return auth.uid();end$$;
    create function reels_audit(text,uuid,uuid,text,text,text default null,jsonb default '{}') returns void language sql as $$insert into fixture_effects values('reels_audit')$$;
    create function video_is_staff(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function video_unique_slug(text,uuid) returns text language sql as $$select 'fixture-video'$$;
    create function video_audit(text,uuid,uuid,text,text,text default null,jsonb default '{}') returns void language sql as $$insert into fixture_effects values('video_audit')$$;
    create function is_events_staff(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function events_log(uuid,text,text) returns void language sql as $$insert into fixture_effects values('events_log')$$;
    create function jobs_is_staff(uuid) returns boolean language sql as $$select $1='${staff}'::uuid$$;
    create function jobs_notify(text,text,uuid,text,jsonb,uuid,uuid) returns void language sql as $$insert into fixture_effects values('jobs_notify')$$;
  `);
  const journal = JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json', 'utf8'));
  for (const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`, 'utf8'));
  for (const name of ['businesses_guard_protected', 'classifieds_guard_protected', 'marketplace_apply_publication_expiry',
    'marketplace_moderate_listing', 'news_require_publishable', 'news_lock', 'news_submit_for_review', 'news_approve',
    'news_publish', 'reels_submit', 'admin_reels_approve', 'video_submit', 'admin_video_approve',
    'events_validate_for_review', 'event_submit_for_review', 'event_admin_review', 'jobs_submit_for_review', 'jobs_admin_review']) {
    await db.exec(productionFunction(name));
  }
  // Trigger binding is fixture wiring; the trigger body above is production SQL.
  await db.exec(`
    create trigger trg_businesses_guard_protected before insert or update on businesses for each row execute function businesses_guard_protected();
    create trigger classifieds_guard_protected before insert or update on classifieds_listings for each row execute function classifieds_guard_protected();
    grant select,insert,update on all tables in schema public to authenticated;
    alter table businesses enable row level security;
    create policy fixture_business_owner on businesses to authenticated using(owner_id=auth.uid() or is_admin_user(auth.uid())) with check(owner_id=auth.uid() or is_admin_user(auth.uid()));
    alter table classifieds_listings enable row level security;
    create policy fixture_listing_owner on classifieds_listings to authenticated using(seller_id=auth.uid() or is_admin_user(auth.uid())) with check(seller_id=auth.uid() or is_admin_user(auth.uid()));
    insert into employers(id,owner_id,is_test) values('${id(70)}','${owner}',false);
  `);
}, 60000);
afterAll(async () => { console.info('Executed production sources', sources); await db.close(); });

it('Directory real status trigger: owner save cannot self-publish; fixture RLS denies cross-owner write; media guard blocks staff publication', async () => {
  await as(owner);
  await db.query(`insert into businesses(id,name,slug,status) values($1,'Fixture directory','fixture-directory','published')`, [id(1)]);
  expect(await status('businesses', id(1))).toBe('pending_review');
  await as(owner);
  await db.query(`update businesses set name='Owner edit',status='published' where id=$1`, [id(1)]);
  expect(await status('businesses', id(1))).toBe('pending_review');
  await as(other);
  expect((await db.query('update businesses set name=$1 where id=$2 returning id', ['Denied edit', id(1)])).rows).toEqual([]);
  await service();
  await mediaFixture('directory', id(1), 'cover', id(101));
  await as(owner);await db.query('update businesses set cover_image=$1 where id=$2', [`media-asset:${id(101)}`, id(1)]);
  await as(staff);
  await expect(db.query(`update businesses set status='published' where id=$1`, [id(1)])).rejects.toThrow('Approved media variants required');
  await ready(id(101));await as(staff);await db.query(`update businesses set status='published' where id=$1`, [id(1)]);
  expect(await status('businesses', id(1))).toBe('published');
});

async function mediaFixture(module: string, record: string, role: string, asset: string) {
  await db.query(`insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state) values($1,$2,$3,$4,1,$5,$6,$7,'image/png',100,'uploaded','pending')`,
    [asset, `media-asset:${asset}`, `${owner}/contract-v1/${asset}/original.png`, owner, module, record, role]);
}
async function ready(asset: string) {
  await service();await db.query(`update media_assets set processing_state='ready',moderation_state='approved',variants='{"social_share":{"path":"fixture/share.png","version":1},"logo_square":{"path":"fixture/logo.png","version":1}}' where id=$1`, [asset]);
}

it('Marketplace real seller status guard and moderation: owner submit, cross-owner denial, staff approval and stale-state denial', async () => {
  await as(owner);await db.query(`insert into classifieds_listings(id,title,status,created_at) values($1,'Fixture listing','draft',now())`, [id(2)]);
  await db.query(`update classifieds_listings set status='pending' where id=$1`, [id(2)]);
  expect(await status('classifieds_listings', id(2))).toBe('pending');
  await as(other);expect((await db.query(`update classifieds_listings set status='draft' where id=$1 returning id`, [id(2)])).rows).toEqual([]);
  await expect(db.query(`select marketplace_moderate_listing($1,'approve',null,'pending')`, [id(2)])).rejects.toThrow('Not authorized');
  await as(owner);await expect(db.query(`update classifieds_listings set status='active' where id=$1`, [id(2)])).rejects.toThrow('not permitted');
  await as(staff);await expect(db.query(`select marketplace_moderate_listing($1,'approve',null,'draft')`, [id(2)])).rejects.toThrow('already moved');
  await db.query(`select marketplace_moderate_listing($1,'approve',null,'pending')`, [id(2)]);
  expect(await status('classifieds_listings', id(2))).toBe('active');
});

it('News real submit/approve/publish and publishable validator: owner, cross-owner, transition and reference-media guard', async () => {
  await service();await db.query(`insert into news_articles(id,created_by,title,slug,body,category,author,editorial_state,status) values($1,$2,'Fixture news','fixture-news',repeat('body ',20),'community','Fixture author','draft','draft')`, [id(3), owner]);
  await mediaFixture('news', id(3), 'cover', id(103));
  await as(owner);await db.query('update news_articles set cover_image=$1 where id=$2', [`media-asset:${id(103)}`, id(3)]);
  await db.query('update news_articles set body=$1 where id=$2', ['short', id(3)]);
  await expect(db.query('select news_submit_for_review($1)', [id(3)])).rejects.toThrow('at least 50');
  await db.query(`update news_articles set body=repeat('body ',20) where id=$1`, [id(3)]);
  await as(other);await expect(db.query('select news_submit_for_review($1)', [id(3)])).rejects.toThrow('own articles');
  await as(owner);await db.query('select news_submit_for_review($1)', [id(3)]);
  await expect(db.query('select news_submit_for_review($1)', [id(3)])).rejects.toThrow('Only a draft');
  expect(await status('news_articles', id(3), 'editorial_state')).toBe('in_review');
  await as(owner);await expect(db.query('select news_approve($1)', [id(3)])).rejects.toThrow('Only editors');
  await as(staff);await expect(db.query('select news_publish($1)', [id(3)])).rejects.toThrow('Only an approved');
  await db.query('select news_approve($1)', [id(3)]);
  await expect(db.query('select news_publish($1)', [id(3)])).rejects.toThrow('Approved media variants required');
  await ready(id(103));await as(staff);await db.query('select news_publish($1)', [id(3)]);
  expect(await status('news_articles', id(3))).toBe('published');
});

it('Reels real rights-attested submit and review: ownership, rights, pending transition, stale review and approval', async () => {
  await service();await db.query(`insert into reels(id,user_id,title,category,status,source_type,video_path) values($1,$2,'Fixture reel','Community','draft','upload','fixture/video.mp4')`, [id(4), owner]);
  await as(other);await expect(db.query('select reels_submit($1,true)', [id(4)])).rejects.toThrow('Not authorized');
  await as(owner);await expect(db.query('select reels_submit($1,false)', [id(4)])).rejects.toThrow('rights');
  await db.query('select reels_submit($1,true)', [id(4)]);expect(await status('reels', id(4))).toBe('pending');
  await as(owner);await expect(db.query('select reels_submit($1,true)', [id(4)])).rejects.toThrow('Only a draft');
  await as(owner);await expect(db.query('select admin_reels_approve($1)', [id(4)])).rejects.toThrow('Staff access');
  await as(staff);await expect(db.query(`select admin_reels_approve($1,null,'draft')`, [id(4)])).rejects.toThrow('another reviewer');
  await db.query(`select admin_reels_approve($1,null,'pending')`, [id(4)]);expect(await status('reels', id(4))).toBe('approved');
});

it('TV real submit/approve: cross-owner, required source, pending transition and thumbnail publication guard', async () => {
  await service();await db.query(`insert into videos(id,submitter_id,business_id,title,description,category,provider,external_video_id,status) values($1,$2,$3,'Fixture video',repeat('description ',4),'community_events','youtube','fixture','draft')`, [id(5), owner, id(1)]);
  await mediaFixture('tv', id(5), 'thumbnail', id(105));
  await as(owner);await db.query('update videos set thumbnail=$1 where id=$2', [`media-asset:${id(105)}`, id(5)]);
  await as(other);await expect(db.query('select video_submit($1)', [id(5)])).rejects.toThrow('Not authorized');
  await as(owner);await db.query('update videos set external_video_id=null where id=$1', [id(5)]);
  await expect(db.query('select video_submit($1)', [id(5)])).rejects.toThrow('YouTube or Vimeo');
  await db.query(`update videos set external_video_id='fixture' where id=$1`, [id(5)]);
  await as(owner);await db.query('select video_submit($1)', [id(5)]);expect(await status('videos', id(5))).toBe('pending');
  await as(owner);await expect(db.query('select video_submit($1)', [id(5)])).rejects.toThrow('Only draft');
  await as(owner);await expect(db.query('select admin_video_approve($1)', [id(5)])).rejects.toThrow('Staff access');
  await as(staff);await expect(db.query('select admin_video_approve($1)', [id(5)])).rejects.toThrow('Approved media variants required');
  await ready(id(105));await as(staff);await db.query('select admin_video_approve($1)', [id(5)]);expect(await status('videos', id(5))).toBe('published');
});

it('Events real submit validator/review: owner, cross-owner, pending and poster publication guard', async () => {
  await service();await db.query(`insert into events(id,submitter_id,business_id,title,description,category,starts_at,location,city,status,moderation_status) values($1,$2,$3,'Fixture event',repeat('description ',4),'community',now()+interval '1 day','Fixture venue','Chicago','draft','draft')`, [id(6), owner, id(1)]);
  await mediaFixture('events', id(6), 'poster', id(106));
  await as(owner);await db.query('update events set cover_image=$1 where id=$2', [`media-asset:${id(106)}`, id(6)]);
  await as(other);await expect(db.query('select event_submit_for_review($1)', [id(6)])).rejects.toThrow('do not manage');
  await as(owner);await db.query('update events set description=$1 where id=$2', ['short', id(6)]);
  await expect(db.query('select event_submit_for_review($1)', [id(6)])).rejects.toThrow('at least 30');
  await db.query(`update events set description=repeat('description ',4) where id=$1`, [id(6)]);
  await as(owner);await db.query('select event_submit_for_review($1)', [id(6)]);expect(await status('events', id(6), 'moderation_status')).toBe('pending');
  await as(owner);await expect(db.query('select event_submit_for_review($1)', [id(6)])).rejects.toThrow('already in review');
  await as(owner);await expect(db.query(`select event_admin_review($1,'approve')`, [id(6)])).rejects.toThrow('Not authorized');
  await as(staff);await expect(db.query(`select event_admin_review($1,'approve')`, [id(6)])).rejects.toThrow('Approved media variants required');
  await ready(id(106));await as(staff);await db.query(`select event_admin_review($1,'approve')`, [id(6)]);expect(await status('events', id(6))).toBe('published');
});

it('Jobs real submit/review: employer owner, cross-owner, required fields, pending and reviewed approval', async () => {
  await service();await db.query(`insert into jobs(id,employer_id,title,description,category_slug,type,work_mode,city,application_method,status) values($1,$2,'Fixture job','Fixture description','restaurant-food','full_time','onsite','Chicago','easy_apply','draft')`, [id(7), id(70)]);
  await as(other);await expect(db.query('select jobs_submit_for_review($1)', [id(7)])).rejects.toThrow('Not authorized');
  await as(owner);await db.query('update jobs set category_slug=null where id=$1', [id(7)]);
  await expect(db.query('select jobs_submit_for_review($1)', [id(7)])).rejects.toThrow('Category is required');
  await db.query(`update jobs set category_slug='restaurant-food' where id=$1`, [id(7)]);
  await as(owner);await db.query('select jobs_submit_for_review($1)', [id(7)]);expect(await status('jobs', id(7))).toBe('pending');
  await as(owner);await expect(db.query('select jobs_submit_for_review($1)', [id(7)])).rejects.toThrow('not editable');
  await as(owner);await expect(db.query(`select jobs_admin_review($1,'approve')`, [id(7)])).rejects.toThrow('Staff access');
  await as(staff);await db.query(`select jobs_admin_review($1,'approve')`, [id(7)]);expect(await status('jobs', id(7))).toBe('approved');
  // Jobs review has no logo predicate; employers have no native status column.
  // Execute the actual employer reference ownership guard, not invented publication.
  await service();
  await mediaFixture('jobs', id(70), 'logo', id(107));
  await as(other);await expect(db.query('update employers set logo=$1 where id=$2', [`media-asset:${id(107)}`, id(70)])).rejects.toThrow('Invalid or cross-owner');
  await as(owner);await db.query('update employers set logo=$1 where id=$2', [`media-asset:${id(107)}`, id(70)]);
});