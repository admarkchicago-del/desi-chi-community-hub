import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { stateFromCode } from "@/lib/usStates";

/**
 * Shared, persisted location preference for the whole DesiHerald ecosystem.
 *
 * This is the single canonical "Active Location". The header picker, the
 * Directory hero "Where" field and every section read/write the same object,
 * so they can never contradict one another.
 *
 * Resolution authority (highest wins):
 *   1. explicit user selection ("user")
 *   2. browser geolocation ("device", user-initiated only)
 *   3. approximate/inferred context ("approx" — suggestion only)
 *   4. none → "All locations"
 */
export type LocationSource = "user" | "device" | "approx" | "none";

export type UserLocation = {
  state: string;  // "all" or 2-letter code
  city: string;   // "all" or city name (matches DB cities.name)
  citySlug?: string;
  label: string;  // display string e.g. "Houston, TX"
  /** Optional refinements resolved from the unified Where field. */
  zip?: string;
  neighborhood?: string;
  /** Only present for user-initiated browser geolocation (session only). */
  latitude?: number;
  longitude?: number;
  source?: LocationSource;
};

export const ALL_LOCATIONS: UserLocation = { state: "all", city: "all", label: "All locations", source: "none" };

const STORAGE_KEY = "desiherald.location.v1";
const RECENTS_KEY = "desiherald.location.recents.v1";
const MAX_RECENTS = 5;

type Ctx = {
  location: UserLocation;
  setLocation: (loc: UserLocation) => void;
  clearLocation: () => void;
  /** Small list of recent explicit location choices (max 5). */
  recentLocations: UserLocation[];
  /** Convenience for building URL params consistent across sections. */
  toQueryParams: (extra?: Record<string, string | undefined>) => URLSearchParams;
};

const UserLocationContext = createContext<Ctx | undefined>(undefined);

/** Precise coordinates are never persisted — only the public geographic context. */
const stripCoords = (loc: UserLocation): UserLocation => {
  const { latitude, longitude, ...rest } = loc;
  return rest;
};

const safeRead = (): UserLocation => {
  if (typeof window === "undefined") return ALL_LOCATIONS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ALL_LOCATIONS;
    const parsed = JSON.parse(raw) as UserLocation;
    if (!parsed || typeof parsed !== "object" || !parsed.state || !parsed.city || !parsed.label) {
      return ALL_LOCATIONS;
    }
    return parsed;
  } catch {
    return ALL_LOCATIONS;
  }
};

const readRecents = (): UserLocation[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    const arr = raw ? (JSON.parse(raw) as UserLocation[]) : [];
    return Array.isArray(arr) ? arr.filter((l) => l && l.label).slice(0, MAX_RECENTS) : [];
  } catch {
    return [];
  }
};

const safeWrite = (loc: UserLocation) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripCoords(loc)));
  } catch {
    /* ignore quota / privacy errors */
  }
};

export const UserLocationProvider = ({ children }: { children: ReactNode }) => {
  const [location, setLocationState] = useState<UserLocation>(() => safeRead());
  const [recentLocations, setRecentLocations] = useState<UserLocation[]>(() => readRecents());

  useEffect(() => {
    safeWrite(location);
  }, [location]);

  // Cross-tab sync — picking a city in one tab updates the others.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setLocationState(JSON.parse(e.newValue));
        } catch {
          /* ignore */
        }
      }
      if (e.key === RECENTS_KEY) setRecentLocations(readRecents());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLocation = useCallback((loc: UserLocation) => {
    setLocationState(loc);
    if (loc.city !== "all" || loc.state !== "all" || loc.zip || loc.neighborhood) {
      setRecentLocations((prev) => {
        const next = [stripCoords(loc), ...prev.filter((p) => p.label !== loc.label)].slice(0, MAX_RECENTS);
        try {
          window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    }
  }, []);

  const clearLocation = useCallback(() => setLocationState(ALL_LOCATIONS), []);

  const toQueryParams = useCallback(
    (extra?: Record<string, string | undefined>) => {
      const p = new URLSearchParams();
      if (location.state !== "all") p.set("state", location.state);
      if (location.city !== "all") p.set("city", location.city);
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => {
          if (v && v.trim()) p.set(k, v.trim());
        });
      }
      return p;
    },
    [location.state, location.city],
  );

  const value = useMemo<Ctx>(
    () => ({ location, setLocation, clearLocation, recentLocations, toQueryParams }),
    [location, setLocation, clearLocation, recentLocations, toQueryParams],
  );

  return <UserLocationContext.Provider value={value}>{children}</UserLocationContext.Provider>;
};

export const useUserLocation = () => {
  const ctx = useContext(UserLocationContext);
  if (!ctx) throw new Error("useUserLocation must be used inside <UserLocationProvider>");
  return ctx;
};

/** Build a label from a state code + city name without touching the store. */
export const buildLabel = (stateCode: string, city: string) => {
  if (stateCode === "all" && city === "all") return "All locations";
  if (city !== "all" && stateCode !== "all") return `${city}, ${stateCode}`;
  if (stateCode !== "all") return stateFromCode(stateCode)?.name ?? stateCode;
  return city;
};
