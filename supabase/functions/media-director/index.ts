import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import {createClient} from 'npm:@supabase/supabase-js@2';
import {corsHeaders} from 'npm:@supabase/supabase-js@2/cors';
import {Image} from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import {z} from 'npm:zod@3';
import Framebuffer from 'https://deno.land/x/imagescript@1.3.0/v2/framebuffer.mjs';
import {imageDimensions} from './dimensions.ts';
import {deterministicAnalysis} from './recommendation.ts';
import {shapes,variantNames,reusableVariants,completeVariants,nextVariant,renderVariants} from './processing.ts';
const modules=['directory','marketplace','news','reels','tv','events','jobs','deals'] as const;
const bodySchema=z.union([
 z.object({action:z.literal('upload'),module:z.enum(modules),role:z.enum(['logo','cover','gallery','primary','poster','thumbnail','banner']),mime:z.enum(['image/jpeg','image/png']),base64:z.string().min(1).max(11200000)}),
 z.object({action:z.enum(['analyze','process','preview']),id:z.string().uuid(),version:z.number().int().positive().optional()}),
 z.object({action:z.literal('cleanup'),dry_run:z.boolean().default(true)}),
 z.object({action:z.literal('review'),id:z.string().uuid(),version:z.number().int().positive(),decision:z.enum(['approved','rejected'])}),
]);
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
function crop(image:Image,w:number,h:number,mode:string,x=.5,y=.5){
 const factor=mode==='crop'?Math.max(w/image.width,h/image.height):Math.min(w/image.width,h/image.height);
 if(Math.round(image.width*factor)*Math.round(image.height*factor)>25000000)throw new Error('Crop exceeds safe limits. Choose full-image containment.');
 const frame=new Framebuffer(image.width,image.height,image.bitmap).resize('cubic',Math.max(1,Math.round(image.width*factor)),Math.max(1,Math.round(image.height*factor)));
 const resized=new Image(frame.width,frame.height);resized.bitmap.set(frame.u8);image=resized;
 if(mode==='crop')return image.crop(Math.round((image.width-w)*x),Math.round((image.height-h)*y),w,h);
 const canvas=new Image(w,h);canvas.composite(image,Math.round((w-image.width)/2),Math.round((h-image.height)/2));return canvas;
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return reply({error:'POST required'},405);
 try {
 const url=Deno.env.get('SUPABASE_URL')??'';const key=Deno.env.get('SUPABASE_ANON_KEY')??'';
 const auth=req.headers.get('Authorization')??'';const caller=createClient(url,key,{global:{headers:{Authorization:auth}}});
 const {data:{user},error:authError}=await caller.auth.getUser();if(authError||!user)return reply({error:'Sign in to manage media'},401);
 const parsed=bodySchema.safeParse(await req.json());if(!parsed.success)return reply({error:'Invalid media request'},400);const b=parsed.data;
 const service=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'');
 const {data:staff}=await caller.rpc('is_admin_user',{_user_id:user.id});
 if(b.action==='cleanup'){if(!staff)return reply({error:'Administrator permission required'},403);const {data,error}=await service.rpc('media_cleanup_orphans_v1',{_dry_run:b.dry_run});if(error)throw error;return reply({dry_run:b.dry_run,candidates:data});}
 if(b.action==='upload'){
  const binary=atob(b.base64);const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));if(bytes.length>8388608)return reply({error:'Maximum image size is 8 MB'},400);
  const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(!((b.mime==='image/png'&&png)||(b.mime==='image/jpeg'&&jpeg)))return reply({error:'File contents do not match the image type'},400);
  imageDimensions(bytes,b.mime);
  const image=await Image.decode(bytes);if(image.width*image.height>25000000||image.width>12000||image.height>12000)return reply({error:'Image dimensions exceed safe processing limits'},400);
  const id=crypto.randomUUID();const path=`${user.id}/contract-v1/${id}/original.${png?'png':'jpg'}`;
  const {error:up}=await service.storage.from('media').upload(path,bytes,{contentType:b.mime,upsert:false});if(up)throw up;
  const {error:insert}=await service.from('media_assets').insert({id,url:`media-asset:${id}`,storage_path:path,uploaded_by:user.id,kind:b.role==='logo'?'logo':'image',mime_type:b.mime,file_size:bytes.length,width:image.width,height:image.height,contract_version:1,source_module:b.module,media_role:b.role,processing_state:'uploaded',moderation_state:'pending',intent_expires_at:new Date(Date.now()+86400000).toISOString(),analysis:deterministicAnalysis(image.width,image.height)});
  if(insert){await service.storage.from('media').remove([path]);throw insert;}
  const {data:signed,error:signError}=await service.storage.from('media').createSignedUrl(path,3600);if(signError)throw signError;
  return reply({id,version:1,preview:signed?.signedUrl,width:image.width,height:image.height});
 }
 const {data:a,error:read}=await service.from('media_assets').select('*').eq('id',b.id).eq('contract_version',1).is('removed_at',null).maybeSingle();if(read||!a||(a.uploaded_by!==user.id&&!staff))return reply({error:'Media unavailable or not owned by your account'},403);
 if('version' in b&&b.version&&a.asset_version!==b.version)return reply({error:'The image changed; refresh before retrying'},409);
 if(b.action==='preview'){const {data:signed}=await service.storage.from('media').createSignedUrl(a.storage_path,3600);return reply({preview:signed?.signedUrl});}
 if(b.action==='analyze'){
  // Release is deterministically shadow-only even if an external flag is changed.
  // No provider is called, no billed work or retry can occur.
  const analysis=deterministicAnalysis(a.width,a.height);
  const {error}=await service.from('media_assets').update({analysis}).eq('id',a.id).eq('asset_version',a.asset_version).is('removed_at',null);if(error)throw error;
  return reply({message:'Deterministic recommendation saved. AI is off; full-image containment and manual framing remain available.',status:'fallback'});
 }
 if(b.action==='review'&&!staff)return reply({error:'Editorial review permission required'},403);
 if(b.action==='review'&&b.decision==='rejected'){const {error}=await service.from('media_assets').update({moderation_state:'rejected'}).eq('id',a.id).eq('asset_version',a.asset_version).is('removed_at',null);if(error)throw error;return reply({message:'Image rejected; previous approved media remains available.'});}
 if(b.action==='process'||b.action==='review'){
  if(!staff)return reply({error:'Editorial media processing permission required'},403);
  const directoryApproval = (a.source_module === 'directory' && ['cover', 'gallery'].includes(a.media_role));
  const saveDirectoryApproval = (variants: Record<string, unknown>) => service.rpc('directory_media_approve_v1', {
    _asset: a.id, _record: a.source_record_id, _role: a.media_role, _version: a.asset_version,
    _moderation: a.moderation_state, _processing: a.processing_state, _variants: a.variants, _approved_variants: variants,
  });
  const approvalConflict = () => reply({error:'Image changed during review; refresh before retrying'},409);
  const approvalError = (error: { code: string; message: string }) => {
    if (error.code === '23514') return reply({error: error.message}, 422);
    if (error.code === '55P03') return approvalConflict();
    throw error;
  };
  const names=variantNames(a.media_role,a.source_module);
  if(reusableVariants(a.variants,names,a.asset_version,a.processing_state)){
   if(b.action==='review'){
    if (directoryApproval) {
      const { data: approved, error } = await saveDirectoryApproval(a.variants);
      if (error) return approvalError(error);
      if (!approved) return approvalConflict();
    } else {
      const {data:updated,error}=await service.from('media_assets').update({moderation_state:'approved'}).eq('id',a.id).eq('asset_version',a.asset_version).eq('moderation_state',a.moderation_state).eq('processing_state','ready').eq('variants',JSON.stringify(a.variants)).is('removed_at',null).select('id');
      if(error)throw error;if(!updated?.length)return approvalConflict();
    }
   }
   return reply({message:b.action==='review'?'Prepared variants approved; public display still requires an eligible record.':'Private variants already prepared.',variants:a.variants});
  }
  const name=nextVariant(a.variants,names,a.asset_version);
  const variants:Record<string,unknown>={...a.variants};
  const forceContain=a.media_role==='logo'||['events','deals'].includes(a.source_module);const mode=forceContain?'contain':a.manual_override?.mode??'contain';
  let uploadedPath:string|undefined;
  if(name){
   const {data:original,error:download}=await service.storage.from('media').download(a.storage_path);if(download||!original)throw download||new Error('Original unavailable');const bytes=new Uint8Array(await original.arrayBuffer());
   imageDimensions(bytes,a.mime_type);
   await renderVariants(bytes,[name],bytes=>Image.decode(bytes),async(image,name)=>{const [w,h]=shapes[name];const output=crop(image,w,h,mode,a.focal_point?.x??.5,a.focal_point?.y??.5);const path=`${a.uploaded_by}/contract-v1/${a.id}/v${a.asset_version}/${crypto.randomUUID()}/${name}.png`;const encoded=await output.encode(0);const {error}=await service.storage.from('media').upload(path,encoded,{contentType:'image/png',upsert:false});if(error)throw error;uploadedPath=path;variants[name]={path,width:w,height:h,mime:'image/png',version:a.asset_version};});
  }
  const complete=completeVariants(variants,names,a.asset_version);
  // CAS the full snapshot: concurrent prepare/reject/manual-framing/removal cannot
  // overwrite another step or resurrect approval. Only the final step may approve.
  const approving = complete && b.action === 'review';
  if (approving && directoryApproval) {
    const { data: approved, error } = await saveDirectoryApproval(variants);
    if (error || !approved) {
      if (uploadedPath) await service.storage.from('media').remove([uploadedPath]);
      if (error) return approvalError(error);
      return approvalConflict();
    }
  } else {
    const {data:updated,error}=await service.from('media_assets').update({variants,processing_state:complete?'ready':'uploaded',...(approving?{moderation_state:'approved'}:{})}).eq('id',a.id).eq('asset_version',a.asset_version).eq('moderation_state',a.moderation_state).eq('processing_state',a.processing_state).eq('variants',JSON.stringify(a.variants)).is('removed_at',null).select('id');
    if(error||!updated?.length){if(uploadedPath)await service.storage.from('media').remove([uploadedPath]);if(error)throw error;return reply({error:'Image changed during processing; refresh before retrying'},409);}
  }
  const remaining=names.filter(name=>!completeVariants(variants,[name],a.asset_version)).length;
  return reply({message:complete?(b.action==='review'?'Approved variants prepared; public display still requires an eligible record.':'Private variants prepared.'):'Private preview step saved; image approval is not complete.',variants,...(!complete?{continue_processing:true,remaining}:{})},complete?200:202);
 }
 return reply({error:'Unknown action'},400);
 }catch(e){return reply({error:e instanceof Error?e.message:'Media request failed'},500);}
});
