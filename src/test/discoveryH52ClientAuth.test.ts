import { it, expect, vi } from 'vitest';
let authChanged: ((event: string) => void) | undefined;
const invoke = vi.fn(async (_name: string, _args: unknown) => ({data:{disabled:true},error:null}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke},auth:{onAuthStateChange:(cb:(event:string)=>void)=>{authChanged=cb;return {data:{subscription:{unsubscribe(){}}}};}}}}));
it('auth boundary clears queued exposure before another account; transport invokes Edge with only events',async()=>{
 const m=await import('@/lib/discovery/measurement');m.__test.reset();m.__test.setForceEnabled(true);
 const input={name:'card_open' as const,module:'directory' as const,entityId:'11111111-1111-4111-8111-111111111111',surface:'home_rail' as const,slot:0};
 m.trackDiscovery(input);expect(m.__test.queue()).toHaveLength(1);authChanged?.('SIGNED_OUT');expect(m.__test.queue()).toHaveLength(0);
 m.trackDiscovery(input);authChanged?.('SIGNED_IN');expect(m.__test.queue()).toHaveLength(0);
 m.trackDiscovery(input);await m.flushDiscoveryEvents();expect(invoke).toHaveBeenCalledWith('ingest-discovery-events',{body:{events:[expect.objectContaining({event_name:'card_open'})]}});expect(m.__test.isDisabled()).toBe(true);m.__test.setForceEnabled(false);m.__test.reset();
});
