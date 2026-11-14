import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { assetId, assetReference, previewAsset, prepareMedia, reviewMedia } from '@/lib/media/client';
import { safeLegacyUrl } from '@/lib/media/policy';
import { directorySlot, readDirectoryImages, readDirectoryListing, canAssignReplacement, assignDirectoryReplacement, type DirectoryImage, type DirectoryImageListing } from '@/lib/media/directoryImages';

export function DirectoryPrivateImage({ src, alt }: { src?: string | null; alt: string }) {
  const [result, setResult] = useState<{ src: string; url?: string; error?: string }>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!src) return;
    const id = assetId(src);
    const read = id ? previewAsset(id) : Promise.resolve(safeLegacyUrl(src));
    void read.then(url => { if (alive) setResult({ src, ...(url ? { url } : { error: 'Image unavailable' }) }); })
      .catch(() => { if (alive) setResult({ src, error: 'Private preview unavailable' }); });
    return () => { alive = false; };
  }, [src, retry]);
  if (!src) return <p className="text-sm text-muted-foreground">No current image</p>;
  if (result?.src !== src) return <p role="status">Loading private preview…</p>;
  if (result.error) return <div role="alert" className="text-sm">{result.error}<Button variant="outline" size="sm" onClick={() => { setResult(undefined); setRetry(n => n + 1); }}>Retry preview</Button></div>;
  return <img src={result.url} alt={alt} className="w-full h-40 object-contain bg-muted border rounded-md" onError={() => setResult({ src, error: 'Private preview unavailable' })} />;
}

function useDirectoryImages(listing: DirectoryImageListing, refresh: number) {
  const identity = `${listing.id}|${listing.logo || ''}|${listing.cover_image || ''}|${refresh}`;
  const [state, setState] = useState<{ identity: string; images: DirectoryImage[]; error?: string }>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    let alive = true;
    setState(undefined);
    void readDirectoryImages(listing).then(images => { if (alive) setState({ identity, images }); })
      .catch(e => { if (alive) setState({ identity, images: [], error: e instanceof Error ? e.message : 'Photos could not be loaded' }); });
    return () => { alive = false; };
    // Identity includes all fields used by the read; old-listing promises cannot update a new selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, revision]);
  return { images: state?.identity === identity ? state.images : [], error: state?.identity === identity ? state.error : undefined, loading: state?.identity !== identity, reload };
}

export default function DirectoryImages({ listing: inputListing, staff = false, refresh = 0, onReviewed }: {
  listing: DirectoryImageListing; staff?: boolean; refresh?: number; onReviewed?: () => void;
}) {
  const [authoritative,setAuthoritative]=useState<DirectoryImageListing>();
  const [listingError,setListingError]=useState('');
  const [listingRefresh,setListingRefresh]=useState(0);
  const listing=staff&&authoritative?.id===inputListing.id?authoritative:inputListing;
  useEffect(()=>{
    let alive=true;
    if(staff){setAuthoritative(undefined);void readDirectoryListing(inputListing.id).then(row=>{if(alive){setAuthoritative(row);setListingError('');}}).catch(e=>{if(alive)setListingError(e instanceof Error?e.message:'Listing refresh failed');});}
    return()=>{alive=false;};
  },[staff,inputListing.id,listingRefresh,refresh]);
  const { images, error, loading, reload } = useDirectoryImages(listing, refresh);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const currentListing = useRef(listing.id);
  currentListing.current = listing.id;
  async function assign(a:DirectoryImage,role:'logo'|'cover'){
    const id=listing.id;setBusy(a.id);setNotice('');
    try{const row=await assignDirectoryReplacement(listing,a,role);if(currentListing.current!==id)return;
      setAuthoritative(row);setNotice('Approved replacement assigned. Listing status is unchanged; listing approval remains separate.');reload();onReviewed?.();
    }catch(e){if(currentListing.current===id){setAuthoritative(undefined);setNotice(`${e instanceof Error?e.message:'Assignment failed'}. Refreshing; reselect the replacement.`);setListingRefresh(n=>n+1);reload();}}
    finally{if(currentListing.current===id)setBusy(null);}
  }
  async function act(a: DirectoryImage, action: 'prepare' | 'approved' | 'rejected') {
    const id = listing.id;
    setBusy(a.id); setNotice('');
    try {
      if (action === 'prepare') await prepareMedia(a.id, a.asset_version);
      else await reviewMedia(a.id, a.asset_version, action);
      if (currentListing.current !== id) return;
      setNotice(action === 'approved' ? 'Image approved and prepared. Listing approval/publication is still a separate action.' : action === 'prepare' ? 'Private variants prepared. Image approval is still required.' : 'Image rejected. Previous approved image is unchanged.');
      reload(); onReviewed?.();
    } catch (e) {
      if (currentListing.current === id) { setNotice(e instanceof Error ? e.message : 'Image review failed; refresh and retry.'); reload(); }
    } finally { if (currentListing.current === id) setBusy(null); }
  }
  if (loading) return <p role="status">Loading listing photos…</p>;
  if (error) return <div role="alert">Photos could not be loaded: {error}<Button variant="outline" onClick={reload}>Retry photos</Button></div>;
  return <div className="space-y-4 min-w-0">
    {notice && <p role="status" className="text-sm break-words">{notice}</p>}
    {listingError&&<p role="alert">{listingError}. Refresh photos before assigning.</p>}
    {busy && <p role="status">Processing image…</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      {(['logo', 'cover'] as const).map(role => {
        const slot = directorySlot(listing, images, role);
        const pending = images.filter(a => a.media_role === role && a.moderation_state === 'pending');
        return <section key={role} aria-label={`${role} photos`} className="space-y-3 min-w-0">
          <h3 className="font-semibold capitalize">{role}</h3>
          {staff&&slot.reviews.find(a=>a.id===slot.exactId)?.moderation_state==='rejected'&&<p className="text-sm break-words">This slot references rejected image {slot.exactId}. Approving another image does not assign it. Assign an approved replacement; listing approval remains separate.</p>}
          <p className="text-sm">Current image</p>
          <DirectoryPrivateImage key={`${listing.id}:${role}:current`} src={slot.current} alt={`Current ${role}`} />
          {slot.reviews.map(a => <div key={a.id} className="border rounded-md p-3 space-y-2">
            <p className="text-sm font-medium">{a.id === slot.exactId ? 'Listing slot reference · review first' : a.id === pending[0]?.id ? 'Latest pending replacement' : a.moderation_state === 'pending' ? 'Earlier pending replacement' : 'Attached image'} · {role}</p>
            <p className="text-sm capitalize">{a.moderation_state} · {a.processing_state} · version {a.asset_version}</p>
            <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
            <DirectoryPrivateImage src={assetReference(a.id)} alt={`${role} ${a.moderation_state} candidate`} />
            {staff && <div className="flex flex-wrap gap-2">
              {authoritative?.id===listing.id&&!listingError&&canAssignReplacement(listing,images,a,role)&&<Button variant="outline" size="sm" disabled={!!busy} onClick={()=>void assign(a,role)}>Assign approved replacement</Button>}
              <Button variant="outline" size="sm" disabled={!!busy} onClick={() => void act(a, 'prepare')}>Prepare previews</Button>
              <Button variant="outline" size="sm" disabled={!!busy} onClick={() => void act(a, 'approved')}>Approve image</Button>
              <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => void act(a, 'rejected')}>Reject image</Button>
            </div>}
          </div>)}
          {!slot.reviews.length && <p className="text-sm text-muted-foreground">No attached uploads</p>}
        </section>;
      })}
    </div>
    <Button variant="outline" disabled={!!busy} onClick={()=>{reload();setListingRefresh(n=>n+1);}}>Refresh photos</Button>
  </div>;
}