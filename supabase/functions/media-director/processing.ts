export const shapes: Record<string, [number, number]> = {
  logo_square:[512,512],card_landscape:[1280,720],card_standard:[800,600],cover_wide:[1500,500],
  social_share:[1200,630],poster_portrait:[800,1000],reel_poster:[720,1280],video_thumbnail:[1280,720],
};
export function variantNames(role: string, module: string): string[] {
  return role==='logo'?['logo_square','social_share']:module==='reels'?['reel_poster','card_landscape','social_share']:
    module==='tv'?['video_thumbnail','card_landscape','social_share']:module==='events'?['poster_portrait','card_landscape','social_share']:
    ['card_landscape','card_standard','cover_wide','social_share'];
}
export function completeVariants(variants: Record<string, unknown> | null, names: string[], version: number): boolean {
  return names.every(name=>{
    const value=variants?.[name];
    if(!value||typeof value!=='object')return false;
    const v=value as Record<string,unknown>;
    return typeof v.path==='string'&&v.path.length>0&&v.version===version&&v.mime==='image/png'&&
      v.width===shapes[name]?.[0]&&v.height===shapes[name]?.[1];
  });
}
export function reusableVariants(variants: Record<string, unknown> | null, names: string[], version: number, state: string): boolean {
  return state==='ready' && completeVariants(variants,names,version);
}
/** One transform per worker invocation; persisted current-version outputs resume safely. */
export function nextVariant(variants: Record<string, unknown> | null, names: string[], version: number): string | undefined {
  return names.find(name=>!completeVariants(variants,[name],version));
}
/** Decode once; each render owns a new output and never mutates the source. */
export async function renderVariants<T>(bytes: Uint8Array, names: string[], decode: (bytes: Uint8Array)=>Promise<T>,
  render: (source:T,name:string)=>Promise<void>) {
  const source=await decode(bytes);
  for(const name of names)await render(source,name);
}