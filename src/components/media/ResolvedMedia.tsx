import {useEffect,useState,type ReactNode} from 'react';
import {usePublicMediaAsset} from '@/lib/media/usePublicMediaAsset';
import logo from '@/assets/desiherald-logo-new.png';
import {assetId,deliveryUrl,previewAsset} from '@/lib/media/client';
import {safeLegacyUrl,type Variant,type MediaModule,type MediaRole} from '@/lib/media/policy';
export default function ResolvedMedia({src,variant='card_landscape',alt='',className='',privatePreview=false,module,recordId,role,fallback}:{src?:string|null;variant?:Variant;alt?:string;className?:string;privatePreview?:boolean;module?:MediaModule;recordId?:string;role?:MediaRole;fallback?:ReactNode}) {
  const id=assetId(src);const resolved=id?(privatePreview?null:module&&recordId?null:deliveryUrl(id,variant)):safeLegacyUrl(src);
  const approved=usePublicMediaAsset(module,recordId,role,variant,!privatePreview);
  const [url,setUrl]=useState(resolved);const [failed,setFailed]=useState(false);
  useEffect(()=>{let alive=true;setFailed(false);setUrl(approved||resolved);if(id&&privatePreview)void previewAsset(id).then(u=>{if(alive)setUrl(u);}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;};},[resolved,id,privatePreview,approved]);
  if ((!url||failed)&&fallback!==undefined) return <>{fallback}</>;
  return <img src={!url||failed?logo:url} alt={!url||failed?'DesiHerald — image unavailable':alt} loading="lazy" className={`${className} ${variant==='logo_square'||module==='events'||module==='deals'||!url||failed?'object-contain p-2 bg-muted':'object-cover'}`} onError={()=>setFailed(true)}/>;
}
