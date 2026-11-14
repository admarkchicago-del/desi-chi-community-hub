import { useEffect, useRef, useState } from "react";
import { useUserLocation, type UserLocation } from "@/hooks/useUserLocation";
import { resolveHomeNewsLocation } from "@/lib/home/newsLocation";

/** URL geography uses the picker’s canonical city registry, without overriding later choices. */
export function useSearchLocationHydration(initialPlace: UserLocation | null) {
  const { location, setLocation } = useUserLocation();
  const original = useRef(location);
  const latest = useRef(location);
  latest.current = location;
  const [initializing, setInitializing] = useState(Boolean(initialPlace));
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!initialPlace) return;
    let active = true;
    // Immediately replace the old context; discovery never renders old-city cards under URL geography.
    latest.current = initialPlace;
    setLocation(initialPlace);
    const stillCurrent = () => active && latest.current === initialPlace;
    void resolveHomeNewsLocation(initialPlace).then(resolved => {
      if (!stillCurrent()) return;
      if (resolved) setLocation(resolved);
      else setLocationMessage("This city isn’t registered for local News. Choose another location to browse local News.");
    }).catch(() => {
      if (stillCurrent()) setLocationMessage("We couldn’t check this News location. Choose your location again to retry.");
    }).finally(() => {
      if (active) setInitializing(false);
    });
    return () => { active = false; };
  }, [initialPlace, setLocation]);

  return {
    activeLocation: initializing && initialPlace && location === original.current ? initialPlace : location,
    initializing,
    locationMessage,
  };
}