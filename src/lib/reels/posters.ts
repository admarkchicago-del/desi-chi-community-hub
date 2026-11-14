import { supabase } from '@/integrations/supabase/client';
import { attachMedia, uploadMedia } from '@/lib/media/client';
import { z } from 'zod';
export const posterSchema = z.object({
  id: z.string().uuid(), version: z.number().int().positive(), moderation: z.enum(['pending','approved','rejected']),
  processing: z.string(), ready: z.boolean(), created_at: z.string(), source: z.enum(['video_frame','uploaded_image']).nullable(),
  selected_seconds: z.number().nonnegative().nullable(), can_cancel: z.boolean(),
});
const stateSchema = z.object({reel_id:z.string().uuid(),status:z.string(),source_type:z.enum(['upload','youtube']),current_id:z.string().uuid().nullable(),ready:z.boolean(),can_mutate:z.boolean(),enforce_on_submit:z.boolean(),enforce_on_approve:z.boolean(),candidates:z.array(posterSchema)});
export type ReelPosterCandidate = z.infer<typeof posterSchema>;
export type ReelPosterState = z.infer<typeof stateSchema>;
async function rpc(name: string, args: Record<string, unknown>) {
  const {data,error}=await supabase.rpc(name as never,args as never);
  if(error)throw new Error(error.message);return data;
}
export async function readReelPosters(id:string){return stateSchema.parse(await rpc('reel_poster_state_v1',{_reel:id}));}
export async function uploadReelPoster(file:File,reel:string,source:'video_frame'|'uploaded_image',seconds:number|null,onProgress:(n:number)=>void){
  const asset=await uploadMedia(file,'reels','poster',onProgress);
  await attachMedia(asset.reference,reel);
  // Source is separate from deterministic analysis. Attachment remains recoverable if provenance fails.
  try {await rpc('reel_poster_provenance_set_v1',{_reel:reel,_asset:asset.id,_version:asset.version,_source:source,_seconds:seconds});}
  catch {throw new Error('Poster attached, but source could not be saved. Refresh to review the candidate.');}
  return asset;
}
export async function cancelReelPoster(reel:string,a:ReelPosterCandidate){await rpc('reel_poster_cancel_v1',{_reel:reel,_asset:a.id,_version:a.version,_moderation:a.moderation});}
export function posterReadiness(state:ReelPosterState){
  if(state.source_type==='youtube')return 'Provider thumbnail';
  const latest=state.candidates[0];
  if(latest&&latest.id!==state.current_id){if(latest.moderation==='rejected')return 'Rejected';if(latest.moderation==='pending')return latest.processing==='ready'?'Candidate pending':'Needs processing';}
  if(state.ready)return 'Approved and ready';
  if(!latest)return 'Missing poster';
  if(latest.moderation==='rejected')return 'Rejected';
  return latest.processing==='ready'?'Candidate pending':'Needs processing';
}
export async function missingReelPosters(filters:{q?:string|null;category?:string|null;city?:string|null;state?:string|null;limit?:number;offset?:number}={}){
 const result=await rpc('admin_reels_missing_posters_v1',{_q:filters.q||null,_category:filters.category||null,_city:filters.city||null,_state:filters.state||null,_limit:filters.limit??20,_offset:filters.offset??0});
 return z.object({missing_count:z.number().int().nonnegative(),total:z.number().int().nonnegative(),items:z.array(z.object({id:z.string().uuid(),title:z.string(),slug:z.string().nullable(),status:z.literal('approved'),source_type:z.literal('upload'),city:z.string().nullable(),state:z.string().nullable(),category:z.string().nullable(),updated_at:z.string().nullable()}))}).parse(result);
}
