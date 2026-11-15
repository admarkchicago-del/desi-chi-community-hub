import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const mock = vi.hoisted(() => ({ listener: null as null | ((event:string,session:unknown)=>void), resolveUser: null as null | ((result:unknown)=>void), channels:vi.fn(async()=>{}), signOut:vi.fn(async()=>({error:null})) }));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
 auth:{getSession:async()=>({data:{session:null}}),getUser:()=>new Promise(resolve=>{mock.resolveUser=resolve;}),onAuthStateChange:(cb:typeof mock.listener)=>{mock.listener=cb;return{data:{subscription:{unsubscribe:()=>{mock.listener=null;}}}};},signOut:mock.signOut},
 removeAllChannels:mock.channels,from:()=>({select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})})})
}}));
vi.mock("@/lib/account/security",()=>({securityRpc:async()=>({})}));
import { AuthProvider, useAuth } from "@/hooks/useAuth";
it("logout purges private caches/subscriptions and discards late identity validation",async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}><MemoryRouter><AuthProvider>{children}</AuthProvider></MemoryRouter></QueryClientProvider>;
 const hook=renderHook(()=>useAuth(),{wrapper});
 await waitFor(()=>expect(hook.result.current.loading).toBe(false));
 client.setQueryData(["private","old"],{secret:"synthetic"});
 act(()=>mock.listener?.("SIGNED_IN",{user:{id:"one"},access_token:"synthetic-not-a-jwt"}));
 await waitFor(()=>expect(mock.resolveUser).not.toBeNull());
 await act(async()=>{await hook.result.current.signOut();});
 await act(async()=>{mock.resolveUser?.({data:{user:{id:"one"}},error:null});});
 expect(hook.result.current.user).toBeNull();expect(hook.result.current.isAdmin).toBe(false);
 expect(client.getQueryData(["private","old"])).toBeUndefined();expect(mock.channels).toHaveBeenCalled();
 hook.unmount();
});