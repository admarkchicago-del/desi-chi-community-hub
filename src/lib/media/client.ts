import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
import {supabase} from '@/integrations/supabase/client';
import type {Choice,MediaModule,MediaRole,Variant} from './policy';
import {finishMediaProcessing} from './processingRequest';
export type MediaUpload = {id:string;version:number;reference:string;preview:string; width:number;height:number;analysis?:Record<string,unknown>};
export function assetReference(id:string){return `media-asset:${id}`;}
export function assetId(reference?:string|null){return reference?.match(/^media-asset:([0-9a-f-]{36})$/i)?.[1]??null;}
export function deliveryUrl(id:string,variant:Variant){return `${resolveBackend().url}/functions/v1/media-delivery?asset=${encodeURIComponent(id)}&variant=${variant}`;}
async function action(body:Record<string,unknown>){const {data,error}=await supabase.functions.invoke('media-director',{body});if(error){let message=error.message;try {const result=await error.context?.json();message=result?.error||message;}catch{/* Preserve the safe transport message. */}throw new Error(message);}if(data?.error)throw new Error(data.error);return data;}
export async function uploadMedia(file:File,module:MediaModule,role:MediaRole,onProgress:(n:number)=>void):Promise<MediaUpload>{
  if(!['image/png','image/jpeg'].includes(file.type)||file.size===0||file.size>8*1024*1024)throw new Error('Choose PNG or JPEG, up to 8 MB.');
  onProgress(10);const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));onProgress(30);
  const result=await action({action:'upload',module,role,mime:file.type,base64:btoa(binary)});onProgress(100);return {...result,reference:assetReference(result.id)};
}
export async function attachMedia(reference:string,recordId:string){const id=assetId(reference);if(!id)return;const {error}=await supabase.rpc('media_attach_v1',{_asset:id,_record:recordId});if(error)throw new Error(error.message);}
export async function setManual(asset:MediaUpload,choice:Choice){const {data,error}=await supabase.rpc('media_manual_v1',{_asset:asset.id,_version:asset.version,_choice:choice});if(error)throw new Error(error.message);return {...asset,version:data};}
export async function removeMediaAsset(asset:MediaUpload){const {error}=await supabase.rpc('media_remove_v1',{_asset:asset.id,_version:asset.version});if(error)throw new Error(error.message);}
export async function analyzeMedia(asset:MediaUpload){const result=await action({action:'analyze',id:asset.id,version:asset.version});if(typeof result!=='string')return result;let message='';for(const line of result.split('\n')){if(!line.trim())continue;const event=JSON.parse(line);if(event.type==='error')throw new Error(event.message);if(event.type==='done')message=event.message;}return {message};}
export const reviewMedia=(id:string,version:number,decision:'approved'|'rejected')=>decision==='rejected'?action({action:'review',id,version,decision}):finishMediaProcessing(()=>action({action:'review',id,version,decision}));
export const prepareMedia=(id:string,version:number)=>finishMediaProcessing(()=>action({action:'process',id,version}));
export async function previewAsset(id:string){const result=await action({action:'preview',id});return result.preview as string;}

export async function publicAsset(module:MediaModule,record:string,role:MediaRole){const {data,error}=await supabase.rpc('media_public_asset_v1',{_module:module,_record:record,_role:role});return error?null:data;}

export async function decideRecommendation(id:string,version:number,decision:'accept'|'adjust'|'ignore'|'reject',choice?:Choice){const {data,error}=await supabase.rpc('media_recommendation_decide_v1',{_asset:id,_version:version,_decision:decision,_choice:choice??null});if(error)throw new Error(error.message);return data;}
export const cleanupMedia=(dryRun=true)=>action({action:'cleanup',dry_run:dryRun});

export async function publicVariant(module:MediaModule,record:string,role:MediaRole,variant:Variant){const {data,error}=await supabase.rpc("media_public_variant_v1",{_module:module,_record:record,_role:role,_variant:variant});return error?null:data;}
