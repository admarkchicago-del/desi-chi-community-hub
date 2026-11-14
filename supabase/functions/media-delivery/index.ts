import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import {createClient} from 'npm:@supabase/supabase-js@2';
import {corsHeaders} from 'npm:@supabase/supabase-js@2/cors';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='GET')return new Response('GET required',{status:405,headers:corsHeaders});
 const params=new URL(req.url).searchParams;const id=params.get('asset');const variant=params.get('variant');
 if(!id||!/^[0-9a-f-]{36}$/i.test(id)||!variant||!['logo_square','card_landscape','card_standard','cover_wide','social_share','poster_portrait','reel_poster','video_thumbnail'].includes(variant))return new Response('Invalid media request',{status:400,headers:corsHeaders});
 const db=createClient(Deno.env.get('SUPABASE_URL')??'',Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'');
 const {data:a}=await db.from('media_assets').select('source_module,source_record_id,media_role,moderation_state,removed_at,variants,asset_version').eq('id',id).eq('contract_version',1).maybeSingle();
 if(!a||a.removed_at||a.moderation_state!=='approved'||!a.source_record_id)return new Response('Media unavailable',{status:404,headers:corsHeaders});
 const {data:eligible,error}=await db.rpc('media_public_eligible_v1',{_module:a.source_module,_record:a.source_record_id,_role:a.media_role});if(error||!eligible)return new Response('Media unavailable',{status:404,headers:corsHeaders});
 const v=a.variants?.[variant];if(!v?.path||v.version!==a.asset_version)return new Response('Variant unavailable',{status:404,headers:corsHeaders});
 const {data:file,error:download}=await db.storage.from('media').download(v.path);if(download||!file)return new Response('Media unavailable',{status:404,headers:corsHeaders});
 return new Response(file,{headers:{...corsHeaders,'Content-Type':v.mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
});
