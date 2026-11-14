import {expect,it,vi} from 'vitest';
import {finishMediaProcessing} from '@/lib/media/processingRequest';
import {prepareMedia,reviewMedia} from '@/lib/media/client';
const mocks=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:mocks.invoke}}}));
it('four bounded cover steps return only the final success',async()=>{
  const request=vi.fn().mockResolvedValueOnce({continue_processing:true,remaining:3}).mockResolvedValueOnce({continue_processing:true,remaining:2}).mockResolvedValueOnce({continue_processing:true,remaining:1}).mockResolvedValueOnce({message:'complete'});
  expect(await finishMediaProcessing(request)).toEqual({message:'complete'});
  expect(request).toHaveBeenCalledTimes(4);
});
it.each([0,8,1.5,'1',undefined])('invalid continuation count %s fails closed',async remaining=>{
  const request=vi.fn().mockResolvedValue({continue_processing:true,remaining});
  await expect(finishMediaProcessing(request)).rejects.toThrow('no progress');
  expect(request).toHaveBeenCalledTimes(1);
});
it('repeated continuation stops without an infinite loop',async()=>{
  const request=vi.fn().mockResolvedValue({continue_processing:true,remaining:1});
  await expect(finishMediaProcessing(request)).rejects.toThrow('no progress');
  expect(request).toHaveBeenCalledTimes(2);
});
it.each(['Image changed','WORKER_RESOURCE_LIMIT','Sign in'])('does not retry a failed step: %s',async message=>{
  const request=vi.fn().mockResolvedValueOnce({continue_processing:true,remaining:1}).mockRejectedValueOnce(new Error(message));
  await expect(finishMediaProcessing(request)).rejects.toThrow(message);
  expect(request).toHaveBeenCalledTimes(2);
});
it.each(['prepare','approve'])('%s caller follows bounded continuation with identical identity/version',async kind=>{
  mocks.invoke.mockReset().mockResolvedValueOnce({data:{continue_processing:true,remaining:1}}).mockResolvedValueOnce({data:{message:'complete'}});
  const id='10000000-0000-4000-8000-000000000001';
  await (kind==='prepare'?prepareMedia(id,3):reviewMedia(id,3,'approved'));
  expect(mocks.invoke).toHaveBeenCalledTimes(2);
  const body=kind==='prepare'?{action:'process',id,version:3}:{action:'review',id,version:3,decision:'approved'};
  expect(mocks.invoke).toHaveBeenNthCalledWith(1,'media-director',{body});
  expect(mocks.invoke).toHaveBeenNthCalledWith(2,'media-director',{body});
});
it('rejection remains a single request without preparation',async()=>{
  mocks.invoke.mockReset().mockResolvedValue({data:{message:'rejected'}});
  await reviewMedia('10000000-0000-4000-8000-000000000001',3,'rejected');
  expect(mocks.invoke).toHaveBeenCalledTimes(1);
});