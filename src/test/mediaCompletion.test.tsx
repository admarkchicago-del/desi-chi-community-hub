import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import ResolvedMedia from '@/components/media/ResolvedMedia';
import DealImageUploader from '@/components/deals/DealImageUploader';
import useDocumentMeta from '@/lib/seo/useDocumentMeta';
import { MEDIA_MODULES, mediaPolicy, representativeRole } from '@/lib/media/policy';
import { readFileSync } from 'node:fs';
import { variantNames } from '../../supabase/functions/media-director/processing';
const mock = vi.hoisted(() => ({ publicAsset: vi.fn(), upload: vi.fn(), attach: vi.fn(), preview: vi.fn() }));
vi.mock('@/lib/media/client', async original => ({ ...await original<Record<string, unknown>>(), publicAsset: mock.publicAsset, publicVariant: mock.publicAsset, uploadMedia: mock.upload, attachMedia: mock.attach, previewAsset: mock.preview }));
const id = '90000000-0000-0000-0000-000000000001';
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('attached-only representatives', () => {
 it.each(MEDIA_MODULES)('%s resolves approved media with a null legacy image', async module => {
  mock.publicAsset.mockResolvedValue(id);
  render(<ResolvedMedia module={module} role={representativeRole(module)} recordId={id} src={null} alt="Fixture" fallback={<span>No image</span>} />);
  await waitFor(() => expect(screen.getByRole('img', {name:'Fixture'}).getAttribute('src')).toContain(`asset=${id}`));
  expect(mock.publicAsset).toHaveBeenCalledWith(module,id,representativeRole(module));
 });
 it.each(['directory','jobs'] as const)('%s logos retain square and contained social variants', module => {
  expect(mediaPolicy(module,'logo').variants).toEqual(['logo_square','social_share']);
  expect(mediaPolicy(module,'logo').contain).toBe(true);
  const server=readFileSync('supabase/functions/media-director/index.ts','utf8');
  expect(variantNames('logo',module)).toEqual(['logo_square','social_share']);
  expect(server).toContain("const forceContain=a.media_role==='logo'||['events','deals'].includes(a.source_module)");
 });
});
function DealForm() {
 const [value,setValue]=useState<string|null>(null);
 return <><DealImageUploader businessId={id} dealId={id} imageUrl={value} ensureDealId={async()=>id} onChange={setValue}/><output aria-label="Saved reference">{value}</output></>;
}
it('Deals upload attaches, reaches parent state and previews the reference privately',async()=>{
 vi.stubGlobal('URL',Object.assign(URL,{createObjectURL:()=> 'blob:fixture',revokeObjectURL:()=>{}}));
 mock.upload.mockResolvedValue({id,version:1,reference:`media-asset:${id}`,width:1200,height:630});mock.attach.mockResolvedValue(undefined);mock.preview.mockResolvedValue('https://example.com/private.png');
 render(<DealForm/>);fireEvent.change(screen.getByLabelText('Upload deal cover'),{target:{files:[new File(['png'],'cover.png',{type:'image/png'})]}});
 await waitFor(()=>expect(screen.getByLabelText('Saved reference')).toHaveTextContent(`media-asset:${id}`));
 expect(mock.attach).toHaveBeenCalledWith(`media-asset:${id}`,id);
 cleanup();render(<ResolvedMedia privatePreview module="deals" src={`media-asset:${id}`} alt="Private cover"/>);
 await waitFor(()=>expect(screen.getByRole('img',{name:'Private cover'})).toHaveAttribute('src','https://example.com/private.png'));
 expect(mock.preview).toHaveBeenCalledWith(id);
});
function Head({module,record,legacy}:{module:typeof MEDIA_MODULES[number];record?:string;legacy?:string}) {useDocumentMeta({title:'Fixture',media:{module,recordId:record,role:representativeRole(module)},image:legacy});return null;}
it.each(MEDIA_MODULES)('%s detail metadata selects approved social_share then resets',async module=>{
 mock.publicAsset.mockResolvedValue(id);const {rerender}=render(<Head module={module} record={id} legacy="https://example.com/legacy.jpg"/>);
 await waitFor(()=>expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toContain('variant=social_share'));
 expect(document.querySelector('meta[property="og:image:type"]')).toHaveAttribute('content','image/png');
 rerender(<Head module={module}/>);expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toContain('desiherald-share.jpg');
});
it('representative detail and card slots are not gated by legacy presence',()=>{
 for(const [file,gate] of [['src/pages/ClassifiedListing.tsx','images.length === 0 ?'],['src/components/news/NewsCards.tsx','article.cover_image ?'],['src/pages/NewsArticle.tsx','article.cover_image &&'],['src/components/reels/ReelThumb.tsx','poster ?'],['src/pages/WatchVideo.tsx','video.thumbnail &&'],['src/pages/Videos.tsx','v.thumbnail &&'],['src/components/jobs/JobListingCard.tsx','job.logo ?'],['src/pages/JobDetail.tsx','job.logo ?'],['src/pages/BusinessDetail.tsx','biz.logo &&']] as const) expect(readFileSync(file,'utf8')).not.toContain(gate);
});
