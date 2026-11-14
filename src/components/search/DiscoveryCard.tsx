import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ResolvedMedia from "@/components/media/ResolvedMedia";
import AccountSaveButton from "@/components/saves/AccountSaveButton";
import type { DiscoveryItem } from "@/lib/discovery/types";
import { knownDate, HOME_TITLES } from "@/lib/home/discovery";
import { resolveReelMedia } from "@/lib/reels/api";
import { trackClick, trackImpression, type SearchSurface } from "@/lib/search/analytics";
import { trackDiscovery, type DiscoveryEventInput } from "@/lib/discovery/measurement";
import { useCardImpression } from "@/hooks/useCardImpression";
export default function DiscoveryCard({item,position,requestId,surface="results_strip",reason=false,query=""}:{item:DiscoveryItem;position:number;requestId:string;surface?:SearchSurface;reason?:boolean;query?:string}) {
  const ref=useRef<HTMLElement>(null);
  const [image,setImage]=useState(item.image);

  const event=useMemo(()=>({surface,section:item.module==="tv" ? "videos" as const : item.module,itemId:item.id,position,query:"",requestId,policyVersion:item.policyVersion}),[surface,item.module,item.id,position,requestId,item.policyVersion]);
  const measured=useMemo<Omit<DiscoveryEventInput,"name">>(()=>({module:item.module,entityId:item.id,surface:surface==="home_highlights" ? "home_highlight" : "search_results",slot:position,requestId,policyVersion:item.policyVersion,query}),[item.module,item.id,surface,position,requestId,item.policyVersion,query]);
  useCardImpression(ref,measured,()=>trackImpression(event));
  useEffect(()=>{let alive=true;setImage(item.image);if(item.imagePath) void resolveReelMedia(item.imagePath).then(url=>{if(alive)setImage(url);});return()=>{alive=false;};},[item.imagePath,item.image]);
  return <article ref={ref} className="min-w-0 rounded-lg border border-border bg-card overflow-hidden">
    <Link to={item.href} onClick={()=>{trackClick(event);trackDiscovery({...measured,name:"card_open"});}} className="block focus-visible:ring-2 focus-visible:ring-ring">
      <div className="aspect-video bg-muted overflow-hidden"><ResolvedMedia module={item.module} recordId={item.id} role={item.module==="jobs"?"logo":item.module==="tv"?"thumbnail":item.module==="events"||item.module==="reels"?"poster":item.module==="marketplace"?"primary":"cover"} src={image} variant={item.module==="jobs"?"logo_square":"card_landscape"} className="w-full h-full"/></div>
      <div className="p-4 space-y-2"><p className="text-xs text-primary font-semibold">{HOME_TITLES[item.module]}{item.sponsorship!=="organic" && <span className="ml-2 text-foreground">{item.sponsorship==="sponsored" ? "Sponsored" : "Promoted"}{item.sponsorLabel ? ` · ${item.sponsorLabel}` : ""}</span>}</p>
      <h3 className="font-semibold text-foreground line-clamp-2 break-words">{item.title}</h3><p className="text-xs text-muted-foreground line-clamp-2">{item.summary}</p>
      <p className="text-xs text-muted-foreground">{item.scope==="national" ? "Across the community" : item.scope==="remote" ? "Online / remote" : [item.city,item.state].filter(Boolean).join(", ")}{item.date ? ` · ${knownDate(item.date)}` : ""}</p></div>
    </Link>
    <div className="px-4 pb-3"><AccountSaveButton target={item} title={item.title}/></div>
    {reason && <details className="px-4 pb-4 text-xs text-muted-foreground"><summary className="cursor-pointer">Why this appears</summary><p className="mt-2">{item.evidence.join(" · ")}</p></details>}
  </article>;
}
