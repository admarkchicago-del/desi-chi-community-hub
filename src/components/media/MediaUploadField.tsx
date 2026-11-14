import {useEffect,useId,useRef,useState} from 'react';
import {Upload,RotateCcw,Trash2,Check,SlidersHorizontal} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Progress} from '@/components/ui/progress';
import {Slider} from '@/components/ui/slider';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {uploadMedia,attachMedia,setManual,removeMediaAsset,analyzeMedia,type MediaUpload} from '@/lib/media/client';
import {mediaPolicy,type Choice,type MediaModule,type MediaRole} from '@/lib/media/policy';
import ResolvedMedia from './ResolvedMedia';
export default function MediaUploadField({label,module,role,value,onChange,recordId,disabled=false,upload,ensureRecordId,onReplacementRemoved}: {label:string;module:MediaModule;role:MediaRole;value?:string|null;onChange:(value:string)=>void;recordId?:string|null;disabled?:boolean;upload?:(file:File,onProgress:(n:number)=>void)=>Promise<string>;ensureRecordId?:()=>Promise<string|null>;onReplacementRemoved?:()=>void}) {
 const id=useId();const input=useRef<HTMLInputElement>(null);const sequence=useRef(0);const [file,setFile]=useState<File|null>(null);const [local,setLocal]=useState<string|null>(null);const [asset,setAsset]=useState<MediaUpload|null>(null);const [busy,setBusy]=useState(false);const [progress,setProgress]=useState(0);const [error,setError]=useState('');const [warning,setWarning]=useState('');const [choice,setChoice]=useState<Choice>({mode:'contain',x:.5,y:.5});const [analysis,setAnalysis]=useState('');
 const policy=mediaPolicy(module,role);
 useEffect(()=>()=>{sequence.current++;},[]);
 useEffect(()=>{if(!file){setLocal(null);return;}const url=URL.createObjectURL(file);setLocal(url);return()=>URL.revokeObjectURL(url);},[file]);
 async function send(selected:File){const run=++sequence.current;setFile(selected);setError('');setBusy(true);setProgress(0);try{
  if(!['image/png','image/jpeg'].includes(selected.type)||selected.size>8*1024*1024)throw new Error('Choose PNG or JPEG, up to 8 MB.');
  if(upload){const url=await upload(selected,setProgress);if(run===sequence.current)onChange(url);}
  else {const target=recordId??(ensureRecordId?await ensureRecordId():null);if(ensureRecordId&&!target)throw new Error("Save the draft first.");const next=await uploadMedia(selected,module,role,setProgress);if(run!==sequence.current)return;if(target)await attachMedia(next.reference,target);if(run!==sequence.current)return;setAsset(next);setWarning(next.width<1200||next.height<630?'Low resolution: large cards and sharing may look soft.':'');onChange(next.reference);setAnalysis('Original saved privately. Media review pending.');}
 }catch(e){if(run===sequence.current)setError(e instanceof Error?e.message:'Upload failed. Your other fields are unchanged.');}finally{if(run===sequence.current)setBusy(false);}}
 async function apply(){if(!asset)return;setBusy(true);try{setAsset(await setManual(asset,choice));setAnalysis('Manual framing saved; it takes priority over recommendations.');}catch(e){setError(e instanceof Error?e.message:'Could not save framing.');}finally{setBusy(false);}}
 async function remove(){sequence.current++;setBusy(false);try{if(asset)await removeMediaAsset(asset);if(asset&&onReplacementRemoved)onReplacementRemoved();else onChange('');setAsset(null);setFile(null);setError('');setAnalysis('');}catch(e){setError(e instanceof Error?e.message:'Could not remove image.');}}
 async function recommend(){if(!asset)return;setBusy(true);try{const result=await analyzeMedia(asset);setAnalysis(result.message||'Recommendation saved for review. No public image changed.');}catch(e){setError(e instanceof Error?e.message:'Recommendations unavailable; manual framing remains available.');}finally{setBusy(false);}}
 return <div className="relative space-y-3 min-w-0" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&!disabled&&e.dataTransfer.files[0])void send(e.dataTransfer.files[0]);}}>
  <Label htmlFor={id}>{label}</Label><Input ref={input} id={id} type="file" accept="image/png,image/jpeg" className="sr-only" disabled={busy||disabled} onChange={e=>{const selected=e.target.files?.[0];if(selected)void send(selected);e.target.value='';}}/>
  {(local||value)&&<div className={`border rounded-lg bg-muted overflow-hidden ${role==='logo'?'aspect-square max-w-48':'aspect-video'}`}><ResolvedMedia src={local||value} variant={role==='logo'?'logo_square':'card_landscape'} privatePreview={!local} alt={`${label} preview`} className="h-full w-full"/></div>}
  <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy||disabled} onClick={()=>input.current?.click()}><Upload className="h-4 w-4"/>{value||asset?'Replace image':label}</Button>{(value||asset)&&<Button type="button" variant="ghost" disabled={busy||disabled} onClick={()=>void remove()}><Trash2 className="h-4 w-4"/>{asset&&onReplacementRemoved?'Cancel replacement':'Remove'}</Button>}</div>
  {busy&&<div role="status"><Progress value={progress}/><p className="text-xs text-muted-foreground">{progress<100?'Uploading…':'Saving…'}</p></div>}
  {error&&<div role="alert" className="text-sm text-destructive">{error}{file&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void send(file)}><RotateCcw className="h-4 w-4"/>Retry upload</Button>}</div>}
  {warning&&<p role="status" className="text-sm text-muted-foreground">{warning}</p>}
  {asset&&<details><summary className="cursor-pointer text-sm font-medium flex gap-2"><SlidersHorizontal className="h-4 w-4"/>Framing & review</summary><div className="space-y-3 pt-3">
   <Select value={choice.mode} onValueChange={mode=>setChoice(c=>({...c,mode:mode as Choice['mode']}))}><SelectTrigger aria-label="Framing"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="contain">Keep full image</SelectItem>{!policy.contain&&<SelectItem value="crop">Manual crop</SelectItem>}</SelectContent></Select>
   {!policy.contain&&choice.mode==='crop'&&<><Label>Horizontal focal point</Label><Slider aria-label="Horizontal focal point" value={[choice.x*100]} onValueChange={([x])=>setChoice(c=>({...c,x:x/100}))}/><Label>Vertical focal point</Label><Slider aria-label="Vertical focal point" value={[choice.y*100]} onValueChange={([y])=>setChoice(c=>({...c,y:y/100}))}/></>}
   <div className="grid grid-cols-3 gap-2">{['Card','Profile','Share'].map((name,i)=><div key={name}><div className={i===1?'aspect-[3/1]':'aspect-video'}><img src={local||asset.preview} alt={`${name} framing preview`} className={`h-full w-full ${policy.contain||choice.mode==='contain'?'object-contain':'object-cover'}`} style={{objectPosition:`${choice.x*100}% ${choice.y*100}%`}}/></div><span className="text-xs text-muted-foreground">{name}</span></div>)}</div>
   <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={()=>void apply()} disabled={busy}><Check className="h-4 w-4"/>Save framing</Button><Button type="button" variant="outline" onClick={()=>void recommend()} disabled={busy}>Request recommendation</Button></div>
  </div></details>}
  {analysis&&<p role="status" className="text-sm text-muted-foreground">{analysis}</p>}
  {!upload&&<details><summary className="cursor-pointer text-xs text-muted-foreground">Advanced: import from URL</summary><Input aria-label={`${label} URL`} type="url" value={value?.startsWith('media-asset:')?'':value||''} disabled={disabled||busy} onChange={e=>onChange(e.target.value)} placeholder="https://"/></details>}
 </div>;
}
