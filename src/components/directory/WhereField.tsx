import { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2, MapPin, Navigation, X } from "lucide-react";
import { useLocationSuggest, resolveNearestCity, type LocationSuggestion } from "@/hooks/useLocationSuggest";
import { ALL_LOCATIONS, useUserLocation, type UserLocation } from "@/hooks/useUserLocation";
import { track } from "@/lib/analytics/track";
import type { DirectorySurface } from "@/lib/analytics/events";

type Props = {
  /** Analytics surface for location events. */
  surface?: DirectorySurface;
  className?: string;
  /** Called after a location is committed (used to move focus to Search). */
  onCommit?: (loc: UserLocation) => void;
  label?: string;
};

const useDebounced = (value: string, ms = 250) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

const toLocation = (s: LocationSuggestion): UserLocation => ({
  state: s.state || "all",
  city: s.city || "all",
  citySlug: s.city_slug ?? undefined,
  zip: s.zip ?? undefined,
  neighborhood: s.neighborhood ?? undefined,
  label: s.label,
  source: "user",
});

/**
 * Unified "Where" input — city, ZIP or neighborhood in one field.
 *
 * Writes straight into the canonical Active Location context, so the header
 * picker and the hero can never disagree. Browser geolocation is requested
 * only when the visitor explicitly asks for it.
 */
const WhereField = ({ surface = "directory_hub", className, onCommit, label = "Where" }: Props) => {
  const { location, setLocation, recentLocations } = useUserLocation();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const debounced = useDebounced(term);
  const { data: suggestions = [], isFetching } = useLocationSuggest(open ? debounced : "");

  useEffect(() => setActive(0), [debounced]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const commit = (loc: UserLocation, via: "autocomplete" | "recent" | "device" | "clear") => {
    setLocation(loc);
    setTerm("");
    setOpen(false);
    setNotice(null);
    if (via !== "clear") {
      track({
        type: via === "autocomplete" ? "location_autocomplete_selected" : "location_selected",
        surface,
        city: loc.city !== "all" ? loc.city : null,
        state: loc.state !== "all" ? loc.state : null,
        metadata: { via, neighborhood: loc.neighborhood ?? null, has_zip: !!loc.zip },
      });
    }
    onCommit?.(loc);
  };

  const useCurrentLocation = () => {
    setNotice(null);
    if (!("geolocation" in navigator)) {
      setNotice("Location isn't supported by your browser. Search by city or ZIP instead.");
      inputRef.current?.focus();
      return;
    }
    setLocating(true);
    track({ type: "current_location_requested", surface });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const nearest = await resolveNearestCity(latitude, longitude);
        setLocating(false);
        track({
          type: "current_location_success",
          surface,
          city: nearest?.city ?? null,
          state: nearest?.state ?? null,
        });
        commit(
          {
            state: nearest?.state || "all",
            city: nearest?.city || "all",
            citySlug: nearest?.city_slug ?? undefined,
            label: nearest?.city ? `Near ${nearest.city}, ${nearest.state}` : "Near me",
            latitude,
            longitude,
            source: "device",
          },
          "device",
        );
      },
      () => {
        setLocating(false);
        track({ type: "current_location_denied", surface });
        setNotice("Location access wasn't available. Search by city or ZIP instead.");
        inputRef.current?.focus();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  };

  const rows: { key: string; render: string; sub?: string; onPick: () => void }[] = [
    ...suggestions.map((s, i) => ({
      key: `s-${i}-${s.label}`,
      render: s.label,
      sub: s.kind === "zip" ? "ZIP code" : s.kind === "neighborhood" ? "Neighborhood" : "City",
      onPick: () => commit(toLocation(s), "autocomplete"),
    })),
  ];

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") return setOpen(false);
    if (!open) setOpen(true);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(rows.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && rows.length > 0 && term.trim().length >= 2) {
      e.preventDefault();
      rows[active]?.onPick();
    }
  };

  const displayValue = open ? term : location.label === ALL_LOCATIONS.label ? "" : location.label;

  return (
    <div ref={wrapRef} className={`relative min-w-0 ${className ?? ""}`}>
      <div className="flex items-center gap-2 h-12 px-3 rounded-xl bg-background border border-border/60 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-smooth">
        <MapPin className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <label htmlFor="directory-where" className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
            {label}
          </label>
          <input
            id="directory-where"
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            aria-controls="directory-where-listbox"
            value={displayValue}
            onChange={(e) => {
              setTerm(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="City, ZIP or neighborhood"
            className="w-full bg-transparent border-0 outline-none h-7 text-sm text-foreground placeholder:text-muted-foreground/70 mt-0.5"
          />
        </div>
        {location.label !== ALL_LOCATIONS.label && !open && (
          <button
            type="button"
            aria-label="Clear location"
            onClick={() => commit(ALL_LOCATIONS, "clear")}
            className="h-6 w-6 grid place-items-center text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
      </div>

      {notice && (
        <p className="mt-1 text-[11px] text-muted-foreground" role="status">
          {notice}
        </p>
      )}

      {open && (
        <div
          id="directory-where-listbox"
          role="listbox"
          className="absolute z-50 mt-2 w-[min(92vw,24rem)] rounded-xl border border-border bg-popover shadow-elevated overflow-hidden"
        >
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="w-full flex items-center gap-2 px-4 py-3 text-sm font-medium text-primary hover:bg-accent/60 text-left"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
            {locating ? "Locating…" : "Use my current location"}
          </button>

          {term.trim().length >= 2 && (
            <div className="border-t border-border/60 max-h-72 overflow-y-auto">
              {isFetching && rows.length === 0 && (
                <div className="px-4 py-3 text-sm text-muted-foreground">Searching locations…</div>
              )}
              {!isFetching && rows.length === 0 && (
                <div className="px-4 py-3 text-sm text-muted-foreground">No matching location found.</div>
              )}
              {rows.map((r, i) => (
                <button
                  key={r.key}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={r.onPick}
                  className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between gap-3 ${
                    i === active ? "bg-accent/60" : ""
                  }`}
                >
                  <span className="truncate text-foreground">{r.render}</span>
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground shrink-0">{r.sub}</span>
                </button>
              ))}
            </div>
          )}

          {term.trim().length < 2 && (
            <div className="border-t border-border/60">
              {location.label !== ALL_LOCATIONS.label && (
                <div className="py-1">
                  <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Current</div>
                  <div className="px-4 py-2 text-sm font-medium text-foreground">{location.label}</div>
                </div>
              )}
              {recentLocations.length > 0 && (
                <div className="py-1 border-t border-border/60">
                  <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Recent</div>
                  {recentLocations.map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => commit({ ...r, source: "user" }, "recent")}
                      className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-accent/60"
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => commit(ALL_LOCATIONS, "clear")}
                className="w-full text-left px-4 py-2.5 text-sm text-muted-foreground hover:bg-accent/60 border-t border-border/60"
              >
                Browse all locations
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WhereField;
