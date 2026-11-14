import { useMemo, useState } from "react";
import { ChevronDown, MapPin, Navigation, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useFeaturedCities, type GeoCity } from "@/hooks/useGeo";
import { resolveNearestCity } from "@/hooks/useLocationSuggest";
import { ALL_LOCATIONS, useUserLocation, type UserLocation } from "@/hooks/useUserLocation";

// Re-export so existing imports keep working.
export type PickedLocation = UserLocation;

const ALL = ALL_LOCATIONS;

type Props = {
  /** Optional controlled value — falls back to the shared user-location store. */
  value?: PickedLocation;
  /** Optional change handler — also writes through to the shared store. */
  onChange?: (loc: PickedLocation) => void;
  className?: string;
  compact?: boolean;
};

const groupByState = (cities: GeoCity[]) => {
  const m = new Map<string, GeoCity[]>();
  cities.forEach((c) => {
    const arr = m.get(c.state) || [];
    arr.push(c);
    m.set(c.state, arr);
  });
  return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
};

const LocationPicker = ({ value, onChange, className, compact = false }: Props) => {
  const { location: stored, setLocation: setStored } = useUserLocation();
  const current: PickedLocation = value ?? stored;

  const emit = (loc: PickedLocation) => {
    setStored(loc);
    onChange?.(loc);
  };

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [locating, setLocating] = useState(false);
  const { data: cities = [], isLoading } = useFeaturedCities();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return cities;
    return cities.filter(
      (c) =>
        c.name.toLowerCase().includes(s) ||
        c.state.toLowerCase().includes(s) ||
        (c.metro?.toLowerCase().includes(s) ?? false),
    );
  }, [cities, q]);

  const grouped = useMemo(() => groupByState(filtered), [filtered]);

  const pick = (c: GeoCity) => {
    emit({ state: c.state, city: c.name, citySlug: c.slug, label: `${c.name}, ${c.state}`, source: "user" });
    setOpen(false);
    setQ("");
  };

  const useCurrent = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nearest = await resolveNearestCity(pos.coords.latitude, pos.coords.longitude);
        emit({
          state: nearest?.state || "all",
          city: nearest?.city || "all",
          citySlug: nearest?.city_slug ?? undefined,
          label: nearest?.city ? `Near ${nearest.city}, ${nearest.state}` : "Near me",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          source: "device",
        });
        setLocating(false);
        setOpen(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {compact ? (
          <button
            type="button"
            className={`flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-background border border-border/60 hover:border-primary/50 transition-smooth text-left min-w-0 max-w-[160px] ${className ?? ""}`}
          >
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs xl:text-sm font-medium text-foreground truncate">{current.label}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            className={`flex items-center gap-2 h-12 px-3 rounded-xl bg-background border border-border/60 hover:border-primary/50 transition-smooth text-left min-w-0 ${className ?? ""}`}
          >
            <MapPin className="h-5 w-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="public-label font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                Location
              </div>
              <div className="text-sm font-medium text-foreground truncate mt-0.5">{current.label}</div>
            </div>
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,28rem)] p-0 bg-popover" sideOffset={8}>
        <div className="p-3 border-b border-border/60">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search city, metro or state…"
              className="pl-9 pr-9 h-10"
            />
            {q && (
              <button
                onClick={() => setQ("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center text-muted-foreground hover:text-foreground"
                aria-label="Clear"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={useCurrent}
              disabled={locating}
              className="gap-2"
            >
              <Navigation className="h-3.5 w-3.5" />
              {locating ? "Locating…" : "Use my location"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                emit(ALL);
                setOpen(false);
              }}
            >
              All locations
            </Button>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {isLoading && <div className="px-4 py-6 text-sm text-muted-foreground">Loading cities…</div>}
          {!isLoading && grouped.length === 0 && (
            <div className="px-4 py-6 text-sm text-muted-foreground">No cities match "{q}".</div>
          )}
          {grouped.map(([state, list]) => (
            <div key={state} className="py-1">
              <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {state}
              </div>
              <div className="grid grid-cols-2 gap-px">
                {list.map((c) => {
                  const active = current.city === c.name && current.state === c.state;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => pick(c)}
                      className={`text-left px-4 py-2 text-sm hover:bg-accent/60 ${
                        active ? "bg-primary/10 text-primary font-semibold" : "text-foreground"
                      }`}
                    >
                      <div className="truncate">{c.name}</div>
                      {c.metro && (
                        <div className="text-[11px] text-muted-foreground truncate">{c.metro}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default LocationPicker;
