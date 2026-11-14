import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DirectoryImages from '@/components/media/DirectoryImages';
import OwnerMediaManager from '@/components/dashboard/business/OwnerMediaManager';
import { directorySlot, directoryStatusError, type DirectoryImage } from '@/lib/media/directoryImages';
const mocks = vi.hoisted(() => ({ read:vi.fn(), preview:vi.fn(), review:vi.fn(), prepare:vi.fn(),listing:vi.fn(),assign:vi.fn() }));
vi.mock('@/lib/media/directoryImages',async original => ({ ...await original<Record<string,unknown>>(), readDirectoryImages:mocks.read,readDirectoryListing:mocks.listing,assignDirectoryReplacement:mocks.assign }));
vi.mock('@/lib/media/client',async original => ({ ...await original<Record<string,unknown>>(), previewAsset:mocks.preview,reviewMedia:mocks.review,prepareMedia:mocks.prepare }));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:vi.fn()}}));
vi.mock('@/hooks/useBusinessEntitlements',()=>({useBusinessEntitlements:()=>({limit:()=>5,loading:false})}));
vi.mock('@/components/media/MediaUploadField',()=>({default:()=>null}));
const listing={id:'20000000-0000-0000-0000-000000000001',logo:null,cover_image:null,name:'QA only'};
const pending: DirectoryImage={id:'30000000-0000-0000-0000-000000000001',source_module:'directory',source_record_id:listing.id,media_role:'logo',asset_version:3,moderation_state:'pending',processing_state:'uploaded',created_at:'2026-11-13',variants:{}};
afterEach(()=>{cleanup();vi.resetAllMocks();});
it.each(['logo','cover'] as const)('%s assignment shows only valid staff replacement and persists authoritative readback',async role=>{
 const old={...pending,media_role:role,moderation_state:'rejected'};
 const ready={...pending,id:'30000000-0000-0000-0000-000000000002',media_role:role,moderation_state:'approved',processing_state:'ready',variants:{logo_square:{path:'fixture/square.png',version:3},card_landscape:{path:'fixture/card.png',version:3},social_share:{path:'fixture/share.png',version:3}}};
 const row={...listing,status:'draft',updated_at:'2026-11-13T00:00:00Z',[role==='logo'?'logo':'cover_image']:`media-asset:${old.id}`};
 const next={...row,updated_at:'2026-11-13T00:01:00Z',[role==='logo'?'logo':'cover_image']:`media-asset:${ready.id}`};
 mocks.listing.mockResolvedValue(row);mocks.read.mockResolvedValue([ready,old]);mocks.preview.mockResolvedValue('https://example.test/private.png');mocks.assign.mockResolvedValue(next);
 const onReviewed=vi.fn();const view=render(<DirectoryImages listing={row} staff onReviewed={onReviewed}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Assign approved replacement'}));
 expect(await screen.findByText(/Approved replacement assigned/)).toBeInTheDocument();
 expect(mocks.assign).toHaveBeenCalledWith(row,ready,role);expect(onReviewed).toHaveBeenCalledTimes(1);
 expect(screen.queryByRole('button',{name:'Assign approved replacement'})).toBeNull();
 mocks.listing.mockResolvedValue(next);view.unmount();render(<DirectoryImages listing={next} staff/>);
 await screen.findByAltText(`Current ${role}`);expect(screen.queryByRole('button',{name:'Assign approved replacement'})).toBeNull();
});
it('assignment conflict refreshes and lets staff reselect rather than claiming success',async()=>{
 const old={...pending,moderation_state:'rejected'},ready={...pending,id:'30000000-0000-0000-0000-000000000002',moderation_state:'approved',processing_state:'ready',variants:{logo_square:{path:'fixture/logo.png',version:3}}};
 const row={...listing,logo:`media-asset:${old.id}`,status:'draft',updated_at:'2026-11-13T00:00:00Z'};
 mocks.listing.mockResolvedValue(row);mocks.read.mockResolvedValue([old,ready]);mocks.preview.mockResolvedValue('https://example.test/private.png');mocks.assign.mockRejectedValue(new Error('Listing changed'));
 render(<DirectoryImages listing={row} staff/>);fireEvent.click(await screen.findByRole('button',{name:'Assign approved replacement'}));
 expect(await screen.findByText(/Listing changed.*reselect/)).toBeInTheDocument();await waitFor(()=>expect(mocks.listing).toHaveBeenCalledTimes(2));
 expect(screen.queryByText(/Approved replacement assigned/)).toBeNull();
});
it.each(['owner','public','stale','pending'])('assignment action absent for %s case',async mode=>{
 const old={...pending,moderation_state:'rejected'},ready={...pending,id:'30000000-0000-0000-0000-000000000002',moderation_state:mode==='pending'?'pending':'approved',processing_state:'ready',variants:{logo_square:{path:'fixture/logo.png',version:mode==='stale'?2:3}}};
 const row={...listing,logo:`media-asset:${old.id}`,status:mode==='public'?'published':'draft',updated_at:'2026-11-13T00:00:00Z'};
 mocks.listing.mockResolvedValue(row);mocks.read.mockResolvedValue([old,ready]);mocks.preview.mockResolvedValue('https://example.test/private.png');
 render(<DirectoryImages listing={row} staff={mode!=='owner'}/>);await screen.findByAltText('logo rejected candidate');expect(screen.queryByRole('button',{name:'Assign approved replacement'})).toBeNull();
});
it('owner Photos reads attached-only pending state after reload',async()=>{
  mocks.read.mockResolvedValue([pending]);mocks.preview.mockResolvedValue('https://example.test/private.png');
  const props={business:{...listing,gallery:[]} as never,onSaved:vi.fn()};
  const view=render(<OwnerMediaManager {...props}/>);
  expect(await screen.findByText(/Latest pending replacement/)).toBeInTheDocument();
  expect(mocks.read).toHaveBeenCalledWith(expect.objectContaining({id:listing.id,logo:null}));
  view.unmount();render(<OwnerMediaManager {...props}/>);
  expect(await screen.findByAltText('logo pending candidate')).toHaveAttribute('src','https://example.test/private.png');
  expect(screen.queryByRole('button',{name:'Approve image'})).toBeNull();
});
it('pending replacement preserves approved predecessor',()=>{
  const approved={...pending,id:'30000000-0000-0000-0000-000000000002',moderation_state:'approved',processing_state:'ready'};
  expect(directorySlot(listing,[pending,approved],'logo').current).toBe(`media-asset:${approved.id}`);
  expect(directorySlot({...listing,logo:'https://example.test/old.png'},[pending],'logo').current).toBe('https://example.test/old.png');
});
it('staff prioritizes exact blocking reference and approves only that version',async()=>{
  mocks.listing.mockResolvedValue({...listing,logo:`media-asset:${pending.id}`});
  const older={...pending,id:'30000000-0000-0000-0000-000000000002'};
  mocks.read.mockResolvedValue([older,pending]);mocks.preview.mockResolvedValue('https://example.test/private.png');mocks.review.mockResolvedValue({});
  render(<DirectoryImages listing={{...listing,logo:`media-asset:${pending.id}`}} staff/>);
  await screen.findByText(/Listing slot reference/);
  fireEvent.click(screen.getAllByRole('button',{name:'Approve image'})[0]);
  await waitFor(()=>expect(mocks.review).toHaveBeenCalledWith(pending.id,3,'approved'));
  expect(mocks.review).toHaveBeenCalledTimes(1);
  expect(await screen.findByText(/Listing approval\/publication is still a separate action/)).toBeInTheDocument();
});
it('changed listing hides old previews and rejects late reads',async()=>{
  let resolve: (a:DirectoryImage[])=>void=()=>{};
  mocks.read.mockReturnValueOnce(new Promise<DirectoryImage[]>(r=>{resolve=r;})).mockResolvedValueOnce([]);
  const view=render(<DirectoryImages listing={listing}/>);
  view.rerender(<DirectoryImages listing={{id:'20000000-0000-0000-0000-000000000002'}}/>);
  await screen.findAllByText('No attached uploads');resolve([pending]);
  await waitFor(()=>expect(screen.queryByText(/Latest pending replacement/)).toBeNull());
});
it('failed read and private preview offer retries, never a raw asset URL',async()=>{
  mocks.read.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([pending]);mocks.preview.mockRejectedValue(new Error('Offline'));
  render(<DirectoryImages listing={listing}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Retry photos'}));
  expect(await screen.findByRole('button',{name:'Retry preview'})).toBeInTheDocument();
  expect(document.querySelector('img[src^="media-asset:"]')).toBeNull();
});
it('blocked listing status provides the exact next action without claiming publication',()=>{
  expect(directoryStatusError('QA only','Approved media variants required before publication')).toContain('QA only: image review blocks this status change. Open Review images');
});