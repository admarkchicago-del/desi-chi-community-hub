import MediaUploadField from "@/components/media/MediaUploadField";
export default function DealImageUploader({businessId,dealId,imageUrl,ensureDealId,onChange}: {businessId:string;dealId:string|null;imageUrl:string|null;ensureDealId:()=>Promise<string|null>;onChange:(url:string|null)=>void}) {
 return <MediaUploadField label="Upload deal cover" module="deals" role="cover" recordId={dealId} value={imageUrl} disabled={!businessId} ensureRecordId={ensureDealId} onChange={onChange}/>;
}
