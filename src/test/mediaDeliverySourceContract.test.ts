// Source-boundary assertions only. No edge handler, storage or connected request runs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync('supabase/functions/media-delivery/index.ts', 'utf8');

describe('media-delivery source contract (edge execution unverified)', () => {
  it('reads only versioned assets and rejects removed, unapproved or unattached media', () => {
    expect(source).toContain(".eq('contract_version',1)");
    expect(source).toContain("if(!a||a.removed_at||a.moderation_state!=='approved'||!a.source_record_id)");
  });

  it('rechecks canonical eligibility before attempting storage delivery', () => {
    const eligibility = source.indexOf("db.rpc('media_public_eligible_v1'");
    const denial = source.indexOf("if(error||!eligible)return new Response('Media unavailable',{status:404");
    const download = source.indexOf("db.storage.from('media').download(v.path)");
    expect(eligibility).toBeGreaterThan(-1);
    expect(denial).toBeGreaterThan(eligibility);
    expect(download).toBeGreaterThan(denial);
    expect(source).toContain('_module:a.source_module,_record:a.source_record_id,_role:a.media_role');
  });

  it('requires an existing current-version variant before download', () => {
    const guard = source.indexOf("if(!v?.path||v.version!==a.asset_version)");
    expect(guard).toBeGreaterThan(-1);
    expect(source.indexOf("db.storage.from('media').download(v.path)")).toBeGreaterThan(guard);
    expect(source).toContain("new Response('Variant unavailable',{status:404");
  });

  it('fails closed when storage is unavailable and avoids cached post-unpublish delivery', () => {
    expect(source).toContain("if(download||!file)return new Response('Media unavailable',{status:404");
    expect(source).toContain("'Cache-Control':'no-store'");
    expect(source).toContain("'X-Content-Type-Options':'nosniff'");
  });
});