import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { previewAsset, deliveryUrl, publicVariant, prepareMedia, reviewMedia } from '@/lib/media/client';
import { capturePosterFrame } from '@/lib/reels/posterFrame';
import { readReelPosters, uploadReelPoster, cancelReelPoster, posterReadiness, type ReelPosterState, type ReelPosterCandidate } from '@/lib/reels/posters';

function CandidatePreview({ candidate, reelId, current }: { candidate: ReelPosterCandidate; reelId: string; current: boolean }) {
 const [urls,setUrls]=useState<{portrait?:string;landscape?:string}>({});
 useEffect(()=>{let alive=true;setUrls({});void(async()=>{
  if(candidate.moderation==='approved'&&current){
   const [portrait,landscape]=await Promise.all([publicVariant('reels',reelId,'poster','reel_poster'),publicVariant('reels',reelId,'poster','card_landscape')]);
   if(alive)setUrls({...(portrait===candidate.id?{portrait:deliveryUrl(portrait,'reel_poster')}:{ }),...(landscape===candidate.id?{landscape:deliveryUrl(landscape,'card_landscape')}:{ })});
  } else if(candidate.moderation!=='approved'){const portrait=await previewAsset(candidate.id);if(alive)setUrls({portrait});}
 })().catch(()=>{if(alive)setUrls({});});return()=>{alive=false;};},[candidate.id,candidate.version,candidate.moderation,current,reelId]);
 return <div className="grid gap-3 sm:grid-cols-2"><div className="aspect-[9/16] w-full max-w-48 overflow-hidden border rounded-md bg-muted">{urls.portrait?<img src={urls.portrait} alt="Selected Reel poster" className="w-full h-full object-contain"/>:<p className="p-3 text-sm text-muted-foreground">{candidate.moderation==='approved'?'Processed preview requires a public Reel.':'Private preview unavailable.'}</p>}</div>{urls.landscape&&<div className="space-y-1"><div className="aspect-video overflow-hidden border rounded-md bg-muted"><img src={urls.landscape} alt="Reel card poster" className="w-full h-full object-contain"/></div><p className="text-xs text-muted-foreground">Card / share framing</p></div>}</div>;
}

export default function ReelPosterPicker({reelId,videoUrl,disabled=false,staff=false,canReview=false,onState,ensureRecordId}:{reelId?:string;videoUrl?:string|null;disabled?:boolean;staff?:boolean;canReview?:boolean;onState?:(state:ReelPosterState)=>void;ensureRecordId?:()=>Promise<string|null>}){
 const [state,setState]=useState<ReelPosterState>();const [mode,setMode]=useState<'video'|'image'>(videoUrl?'video':'image');
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const [loading,setLoading]=useState(false);
 const [duration,setDuration]=useState(0);const [time,setTime]=useState(0);const [sought,setSought]=useState(false);
 const video=useRef<HTMLVideoElement>(null);const input=useRef<HTMLInputElement>(null);const identity=useRef(reelId);identity.current=reelId;
 const sourceChosen=useRef(false);
 const onStateRef=useRef(onState);onStateRef.current=onState;
 const reload=useCallback(async()=>{if(!reelId)return;setLoading(true);try{const next=await readReelPosters(reelId);if(identity.current===reelId){setState(next);onStateRef.current?.(next);}}catch(e){if(identity.current===reelId){setState(undefined);setNotice(e instanceof Error?e.message:'Posters unavailable');}}finally{if(identity.current===reelId)setLoading(false);}},[reelId]);
 useEffect(()=>{setState(undefined);setNotice('');void reload();},[reload]);
 useEffect(()=>{if(videoUrl&&!sourceChosen.current)setMode('video');},[videoUrl]);
 const writable=!disabled&&(!staff||canReview)&&(!reelId||state?.can_mutate===true);
 useEffect(()=>{const v=video.current;setSought(false);setDuration(0);if(!v||!videoUrl||mode!=='video'||!writable)return;v.crossOrigin='anonymous';v.src=videoUrl;v.load();return()=>{v.pause();v.removeAttribute('src');v.load();};},[videoUrl,mode,writable]);
 useEffect(()=>{if(mode!=='video'||!videoUrl||sought||!writable)return;const timer=setTimeout(()=>setNotice('This frame is taking too long. Choose Upload image instead.'),15000);return()=>clearTimeout(timer);},[mode,videoUrl,sought,time,writable]);
 const failure=()=>{setNotice('This video cannot be captured. Choose Upload image instead.');setSought(false);};
 async function send(file:File,source:'video_frame'|'uploaded_image',seconds:number|null){setBusy(true);setNotice('');const start=reelId;try{
  const target=reelId??await ensureRecordId?.();if(!target)throw new Error('Save the Reel draft first.');
  await uploadReelPoster(file,target,source,seconds,()=>{});
  if(identity.current===start){setNotice('Poster attached privately. Image approval is separate from Reel publication.');await reload();}
 }catch(e){if(identity.current===start){setNotice(e instanceof Error?e.message:'Poster upload failed');await reload();}}finally{if(identity.current===start)setBusy(false);}}
 async function capture(){const v=video.current;if(!v||busy)return;setBusy(true);try{const seconds=v.currentTime;const file=await capturePosterFrame(v,sought);await send(file,'video_frame',seconds);}catch{failure();}finally{setBusy(false);}}
 async function act(a:ReelPosterCandidate,action:'prepare'|'approved'|'rejected'|'cancel'){
  if(!writable)return;const start=reelId;if(!start)return;setBusy(true);setNotice('');try{
   if(action==='cancel')await cancelReelPoster(start,a);else if(staff&&canReview){if(action==='prepare')await prepareMedia(a.id,a.version);else await reviewMedia(a.id,a.version,action);}else return;
   if(identity.current===start)setNotice(action==='cancel'?'Replacement canceled; previous approved poster is unchanged.':'Poster review saved. Reel status is unchanged.');
  }catch(e){if(identity.current===start)setNotice(`${e instanceof Error?e.message:'Poster changed'}. Refresh and reselect before retrying.`);}finally{if(identity.current===start){await reload();setBusy(false);}}
 }
 return <section aria-label="Reel poster" className="space-y-3 min-w-0">
  <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">Poster</h2><span role="status" className="text-sm text-muted-foreground">{state?posterReadiness(state):loading?'Loading posters…':reelId?'Poster state unavailable':'Missing poster'}</span></div>
  {state&&staff&&<p className="text-xs text-muted-foreground">Submission policy: {state.enforce_on_submit?'On':'Off'} · Approval policy: {state.enforce_on_approve?'On':'Off'}</p>}
  {notice&&<p role="status" className="text-sm break-words">{notice}</p>}
  {writable&&<><div className="flex flex-wrap gap-2" role="group" aria-label="Poster source"><Button type="button" variant={mode==='video'?'default':'outline'} disabled={!videoUrl||busy} onClick={()=>{sourceChosen.current=true;setMode('video');}}>Select from video</Button><Button type="button" variant={mode==='image'?'default':'outline'} disabled={busy} onClick={()=>{sourceChosen.current=true;setMode('image');}}>Upload image</Button></div>
   {mode==='video'&&videoUrl&&<div className="space-y-3"><div className="aspect-[9/16] max-w-60 bg-muted border rounded-md overflow-hidden"><video ref={video} crossOrigin="anonymous" muted playsInline preload="metadata" aria-label="Poster frame video" className="w-full h-full object-contain" onLoadedMetadata={e=>{const v=e.currentTarget;if(!Number.isFinite(v.duration)||v.duration<=0){failure();return;}setDuration(v.duration);setSought(false);v.currentTime=Math.min(.05,v.duration/2);}} onSeeking={()=>setSought(false)} onSeeked={e=>{if(e.currentTarget.readyState>=2&&!e.currentTarget.seeking){setTime(e.currentTarget.currentTime);setSought(true);}}} onError={failure}/></div><Label>Frame time · {time.toFixed(2)}s</Label><Slider aria-label="Poster frame time" min={0} max={Math.max(duration-.01,.01)} step={.01} value={[time]} disabled={!duration||busy} onValueChange={([next])=>{setTime(next);setSought(false);if(video.current)video.current.currentTime=next;}}/><Button type="button" disabled={busy||!sought} onClick={()=>void capture()}>Use current frame</Button></div>}
   {mode==='image'&&<><Input ref={input} aria-label="Upload Reel poster image" type="file" accept="image/png,image/jpeg" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void send(file,'uploaded_image',null);e.target.value='';}}/><p className="text-xs text-muted-foreground">PNG or JPEG · up to 8 MB</p></>}
  </>}
  {state?.current_id&&<p className="text-sm">Current approved poster remains available while a replacement is reviewed.</p>}
  {state?.candidates.map(a=><div key={a.id} className="border rounded-md p-3 space-y-2"><p className="text-sm font-medium">{a.id===state.current_id?'Current approved poster':'Replacement candidate'} · {a.moderation} · {a.processing} · version {a.version}</p><p className="text-xs text-muted-foreground">{a.source==='video_frame'?`Video frame · ${a.selected_seconds?.toFixed(2)}s`:a.source==='uploaded_image'?'Uploaded image':'Source not recorded'}</p><CandidatePreview candidate={a} reelId={state.reel_id} current={a.id===state.current_id}/><div className="flex flex-wrap gap-2">{writable&&a.can_cancel&&a.moderation!=='approved'&&<Button type="button" variant="ghost" disabled={busy} onClick={()=>void act(a,'cancel')}>Cancel replacement</Button>}{writable&&staff&&canReview&&<><Button type="button" variant="outline" disabled={busy} onClick={()=>void act(a,'prepare')}>Prepare poster</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>void act(a,'approved')}>Approve poster</Button><Button type="button" variant="ghost" disabled={busy||a.id===state.current_id} onClick={()=>void act(a,'rejected')}>Reject poster</Button></>}</div></div>)}
  {reelId&&<Button type="button" variant="outline" disabled={busy||loading} onClick={()=>void reload()}>Refresh posters</Button>}
 </section>;
}
