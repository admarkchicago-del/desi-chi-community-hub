import {expect,it,vi} from 'vitest';
import {renderVariants,reusableVariants,completeVariants,nextVariant,shapes,variantNames} from '../../supabase/functions/media-director/processing';
it('four Directory cover variants decode the original exactly once in sequence',async()=>{
  const source={pixels:new Uint8Array([1,2,3])},decode=vi.fn().mockResolvedValue(source),seen:string[]=[];
  await renderVariants(new Uint8Array([0]),variantNames('cover','directory'),decode,async(image,name)=>{
    expect(image).toBe(source);seen.push(name);
  });
  expect(decode).toHaveBeenCalledTimes(1);
  expect(seen).toEqual(['card_landscape','card_standard','cover_wide','social_share']);
  expect(source.pixels).toEqual(new Uint8Array([1,2,3]));
});
it.each(['logo','cover'])('%s resumes one missing variant at a time and stays incomplete until the last step',role=>{
  const names=variantNames(role,'directory');const variants:Record<string,unknown>={};
  for(const name of names){
    expect(nextVariant(variants,names,3)).toBe(name);
    expect(completeVariants(variants,names,3)).toBe(false);
    variants[name]={path:`fixture/${name}.png`,version:3,mime:'image/png',width:shapes[name][0],height:shapes[name][1]};
  }
  expect(nextVariant(variants,names,3)).toBeUndefined();
  expect(completeVariants(variants,names,3)).toBe(true);
  expect(reusableVariants(variants,names,3,'uploaded')).toBe(false);
  expect(nextVariant(variants,names,4)).toBe(names[0]);
});
it('a missing, stale or malformed variant is regenerated rather than skipped',()=>{
  const names=variantNames('logo','directory');
  for(const value of [null,{path:'',version:3},{path:'fixture',version:2},{path:'fixture',version:3,mime:'image/png',width:1,height:512}]){
    expect(nextVariant({logo_square:value},names,3)).toBe('logo_square');
  }
});
it('only complete ready current-version PNG variants are reusable',()=>{
  const names=variantNames('logo','directory');
  const variants=Object.fromEntries(names.map(name=>[name,{path:`fixture/${name}.png`,version:3,mime:'image/png',width:shapes[name][0],height:shapes[name][1]}]));
  expect(reusableVariants(variants,names,3,'ready')).toBe(true);
  expect(reusableVariants(variants,names,4,'ready')).toBe(false);
  expect(reusableVariants(variants,names,3,'uploaded')).toBe(false);
  expect(reusableVariants({...variants,social_share:null},names,3,'ready')).toBe(false);
  expect(reusableVariants({...variants,logo_square:{...variants.logo_square,width:1}},names,3,'ready')).toBe(false);
});