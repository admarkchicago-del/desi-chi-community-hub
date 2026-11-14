export const MEDIA_MODULES = ['directory','marketplace','news','reels','tv','events','jobs','deals'] as const;
export type MediaModule = typeof MEDIA_MODULES[number];
export type MediaRole = 'logo' | 'cover' | 'gallery' | 'primary' | 'poster' | 'thumbnail' | 'banner';
export type Variant = 'logo_square' | 'card_landscape' | 'card_standard' | 'cover_wide' | 'social_share' | 'poster_portrait' | 'reel_poster' | 'video_thumbnail';
export const VARIANTS: Record<Variant, readonly [number,number]> = {logo_square:[512,512],card_landscape:[1280,720],card_standard:[800,600],cover_wide:[1500,500],social_share:[1200,630],poster_portrait:[800,1000],reel_poster:[720,1280],video_thumbnail:[1280,720]};
export type Choice = {mode:'contain'|'crop';x:number;y:number};
export type Region = {x:number;y:number;width:number;height:number};
export function mediaPolicy(module:MediaModule,role:MediaRole) {
  return {generative:false as const,contain:role==='logo'||module==='events'||module==='deals',protectedText:module==='events'||module==='deals',variants:role==='logo' ? ['logo_square','social_share'] as Variant[] : [...(module==='reels'?['reel_poster','card_landscape']:module==='tv'?['video_thumbnail','card_landscape']:module==='events'?['poster_portrait','card_landscape']:['card_landscape','card_standard','cover_wide']),'social_share'] as Variant[]};
}
export function deterministicRecommendation(module:MediaModule,role:MediaRole,width:number,height:number) {
  return {provider:'deterministic',version:'media-director-v1',status:'fallback',confidence:0,mode:'contain' as const,focal:{x:.5,y:.5},protectedRegions:[] as Region[],altText:null,moderation:'pending',lowResolution:width<1200||height<630,policy:mediaPolicy(module,role)};
}
export function effectiveChoice(module:MediaModule,role:MediaRole,manual:Choice|null,confidence:number,regions:Region[]=[]):Choice {
  if(mediaPolicy(module,role).contain) return {mode:'contain',x:.5,y:.5};
  if(manual) return manual;
  return {mode:confidence>=.85&&regions.length<=1?'crop':'contain',x:.5,y:.5};
}
export function currentJob(version:number,currentVersion:number,removed:boolean){return version===currentVersion&&!removed;}
export function safeLegacyUrl(value?:string|null){if(!value)return null;return /^(https?:\/\/|\/(?!\/)|blob:)/i.test(value)?value:null;}
export const SHARE_FALLBACK='/desiherald-share.jpg';

export const REPRESENTATIVE_ROLES:Record<MediaModule,MediaRole[]>={directory:['logo','cover'],marketplace:['primary'],news:['cover'],reels:['poster'],tv:['thumbnail'],events:['poster'],jobs:['logo'],deals:['cover']};
export function representativeRole(module:MediaModule):MediaRole{return REPRESENTATIVE_ROLES[module].at(-1)??'cover';}
