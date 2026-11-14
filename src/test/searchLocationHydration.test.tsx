import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { UserLocationProvider, useUserLocation, type UserLocation } from "@/hooks/useUserLocation";
import { useSearchLocationHydration } from "@/hooks/useSearchLocationHydration";
import { homeBrowseHref } from "@/lib/home/discovery";

const cities=vi.hoisted(()=>({from:vi.fn(),select:vi.fn(),eq:vi.fn(),ilike:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:cities.from,rpc:vi.fn()}}));
const losAngeles:UserLocation={city:"Los Angeles",state:"CA",label:"Los Angeles, CA",source:"user"};
const chicago:UserLocation={city:"Chicago",state:"IL",citySlug:"chicago-il",label:"Chicago, IL",source:"user"};
beforeEach(()=>{
  localStorage.clear();vi.clearAllMocks();
  cities.from.mockReturnValue({select:cities.select});
  cities.select.mockReturnValue({eq:cities.eq});
  cities.eq.mockReturnValue({ilike:cities.ilike});
});
function setup(place=losAngeles){
  return renderHook(()=>({hydration:useSearchLocationHydration(place),context:useUserLocation()}),{wrapper:UserLocationProvider});
}
it("resolves registered URL city/state and persists the same canonical News shortcut identity",async()=>{
  localStorage.setItem("desiherald.location.v1",JSON.stringify(chicago));
  let complete:(value:unknown)=>void=()=>{};
  cities.ilike.mockReturnValue(new Promise(resolve=>{complete=resolve;}));
  const {result}=setup();
  expect(result.current.hydration.activeLocation.city).toBe("Los Angeles");
  expect(cities.from).toHaveBeenCalledWith("cities");
  expect(cities.eq).toHaveBeenCalledWith("state","CA");
  expect(cities.ilike).toHaveBeenCalledWith("name","Los Angeles");
  await act(async()=>complete({data:[{name:"Los Angeles",state:"CA",slug:"los-angeles-ca"}],error:null}));
  await waitFor(()=>expect(result.current.hydration.initializing).toBe(false));
  expect(result.current.context.location).toEqual({...losAngeles,citySlug:"los-angeles-ca"});
  expect(JSON.parse(localStorage.getItem("desiherald.location.v1") || "{}")).toEqual({...losAngeles,citySlug:"los-angeles-ca"});
  expect(homeBrowseHref("news",result.current.context.location)).toBe("/news/search?city=los-angeles-ca&state=CA");
});
it("a slow city resolution cannot overwrite a newer explicit location or its persisted identity",async()=>{
  let complete:(value:unknown)=>void=()=>{};
  cities.ilike.mockReturnValue(new Promise(resolve=>{complete=resolve;}));
  const {result}=setup();
  act(()=>result.current.context.setLocation(chicago));
  expect(result.current.hydration.activeLocation).toEqual(chicago);
  await act(async()=>complete({data:[{name:"Los Angeles",state:"CA",slug:"los-angeles-ca"}],error:null}));
  expect(result.current.context.location).toEqual(chicago);
  expect(JSON.parse(localStorage.getItem("desiherald.location.v1") || "{}")).toEqual(chicago);
});
it("an unregistered city retains exact geography with an honest message and no invented slug",async()=>{
  cities.ilike.mockResolvedValue({data:[],error:null});
  const {result}=setup({...losAngeles,city:"Unknown"});
  await waitFor(()=>expect(result.current.hydration.initializing).toBe(false));
  expect(result.current.hydration.locationMessage).toContain("isn’t registered");
  expect(result.current.context.location.city).toBe("Unknown");
  expect(result.current.context.location.citySlug).toBeUndefined();
});
it("a rejected registry lookup is recoverable rather than a generated location",async()=>{
  cities.ilike.mockResolvedValue({data:null,error:new Error("offline")});
  const {result}=setup();
  await waitFor(()=>expect(result.current.hydration.initializing).toBe(false));
  expect(result.current.hydration.locationMessage).toContain("Choose your location again to retry");
  expect(result.current.context.location.citySlug).toBeUndefined();
});