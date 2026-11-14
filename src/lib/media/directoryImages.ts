import { supabase } from '@/integrations/supabase/client';
import { assetId, assetReference } from './client';

export type DirectoryImage = {
  id: string; source_module: string | null; source_record_id: string | null;
  media_role: string | null; asset_version: number; moderation_state: string;
  processing_state: string; created_at: string; variants: Record<string, unknown>;
};
export type DirectoryImageListing = { id: string; name?: string; logo?: string | null; cover_image?: string | null; status?: string; updated_at?: string };
export async function readDirectoryListing(id: string): Promise<DirectoryImageListing> {
  const {data,error}=await supabase.from('businesses').select('id,name,logo,cover_image,status,updated_at').eq('id',id).single();
  if(error||!data)throw new Error(error?.message||'Listing could not be refreshed');
  return data;
}
export function canAssignReplacement(listing:DirectoryImageListing,images:DirectoryImage[],a:DirectoryImage,role:'logo'|'cover') {
  const exact=images.find(x=>x.id===assetId(role==='logo'?listing.logo:listing.cover_image));
  const required=role==='logo'?['logo_square']:['card_landscape','social_share'];
  return !!listing.updated_at&&['draft','submitted','pending_review','pending','rejected'].includes(listing.status||'')&&
    exact?.moderation_state==='rejected'&&exact.media_role===role&&a.id!==exact.id&&a.source_module==='directory'&&
    a.source_record_id===listing.id&&a.media_role===role&&a.moderation_state==='approved'&&a.processing_state==='ready'&&
    required.every(name=>{const value=a.variants[name];if(!value||typeof value!=='object')return false;const v=value as Record<string,unknown>;
      return typeof v.path==='string'&&v.path.trim().length>0&&v.version===a.asset_version&&!/(^|\/)original([./]|$)|^(https?:|media-asset:)/i.test(v.path);});
}
export async function assignDirectoryReplacement(listing:DirectoryImageListing,a:DirectoryImage,role:'logo'|'cover') {
  if(!listing.updated_at||!listing.status)throw new Error('Refresh listing before assigning');
  const {error}=await supabase.rpc('admin_directory_assign_replacement_v1',{_listing:listing.id,_role:role,_candidate:a.id,
    _asset_version:a.asset_version,_expected_revision:listing.updated_at,_expected_status:listing.status,
    _expected_reference:(role==='logo'?listing.logo:listing.cover_image)||''});
  if(error)throw new Error(error.message);
  return readDirectoryListing(listing.id);
}
export const directoryImageColumns = 'id,source_module,source_record_id,media_role,asset_version,moderation_state,processing_state,created_at,variants';

export async function readDirectoryImages(listing: DirectoryImageListing): Promise<DirectoryImage[]> {
  const refs = [assetId(listing.logo), assetId(listing.cover_image)].filter((id): id is string => !!id);
  let query = supabase.from('media_assets').select(directoryImageColumns)
    .eq('contract_version', 1).eq('source_module', 'directory').is('removed_at', null);
  query = refs.length ? query.or(`source_record_id.eq.${listing.id},id.in.(${refs.join(',')})`) : query.eq('source_record_id', listing.id);
  const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).filter(a => a.source_record_id === listing.id ||
    (a.source_record_id === null && ((a.media_role === 'logo' && a.id === assetId(listing.logo)) ||
      (a.media_role === 'cover' && a.id === assetId(listing.cover_image))))) as DirectoryImage[];
}

export function directorySlot(listing: DirectoryImageListing, images: DirectoryImage[], role: 'logo' | 'cover') {
  const reference = role === 'logo' ? listing.logo : listing.cover_image;
  const exactId = assetId(reference);
  const candidates = images.filter(a => a.media_role === role);
  const exact = candidates.find(a => a.id === exactId);
  const approved = candidates.find(a => a.source_record_id === listing.id && a.moderation_state === 'approved' && a.processing_state === 'ready');
  // Match canonical creation ordering: a pending/rejected replacement never displaces an approved predecessor.
  const current = approved ? assetReference(approved.id) : exact?.moderation_state === 'approved' && exact.processing_state === 'ready' ? reference : exactId ? null : reference;
  const reviews = [...candidates].sort((a, b) => Number(b.id === exactId) - Number(a.id === exactId));
  return { current, reviews, exactId };
}

export function directoryStatusError(name: string, message: string) {
  return /media|image.*publication/i.test(message)
    ? `${name}: image review blocks this status change. Open Review images, prepare and approve the referenced logo/cover or assign an approved replacement if that reference is rejected, then retry the listing action. No listing status was changed.`
    : `${name}: ${message}`;
}