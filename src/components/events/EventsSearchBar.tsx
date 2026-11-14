import { useEffect, useMemo, useRef, useState } from "react";
import { Search, MapPin, X, Loader2, LocateFixed, SlidersHorizontal, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { EVENT_CATEGORIES } from "@/data/eventsMockData";
import {
  DATE_WINDOWS,
  eventsActiveFilterCount,
  locationLabel,
  suggestEventLocations,
  type EventsDateWindow,
  type EventsSearchParams,
  type EventsLocationSuggestion,
  type EventsSort,
} from "@/lib/events/search";
import { useEventsNearMe } from "@/hooks/useEventsSearch";
import { trackEvents } from "@/lib/analytics/eventsTrack";
import { cn } from "@/lib/utils";

const ANY = "__any__";
const TRENDING = ["Diwali Mela", "Garba Night", "Wedding Expo", "Kids classes", "Networking"];

/** Where field — city/ZIP suggestions built from real published event inventory. */
function EventsLocationField({
  value,
  onPick,
  onClear,
  onNearMe,
  nearMeBusy,
}: {
  value: string;
  onPick: (v: { city?: string; state?: string; zip?: string }) => void;
  onClear: () => void;
  onNearMe: () => void;
  nearMeBusy: boolean;
}) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<EventsLocationSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (term.trim().length < 2) { setItems([]); return; }
    let live = true;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const res = await suggestEventLocations(term);
        if (live) setItems(res);
      } catch {
        if (live) setItems([]);
      } finally {
        if (live) setBusy(false);
      }
    }, 180);
    return () => { live = false; clearTimeout(t); };
  }, [term]);

  return (
    <div className="relative" ref={boxRef}>
      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={open ? term : value || term}
        onChange={(e) => { setTerm(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={value || "City or ZIP"}
        aria-label="Where — city or ZIP"
        className="pl-9 pr-8 h-12 rounded-xl"
      />
      {(value || term) && (
        <button
          type="button"
          aria-label="Clear location — search all locations"
          onClick={() => { setTerm(""); onClear(); setOpen(false); }}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-xl border border-border bg-popover shadow-elevated overflow-hidden">
          <button
            type="button"
            onClick={() => { setOpen(false); setTerm(""); onNearMe(); }}
            className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted flex items-center gap-2 font-medium"
          >
            {nearMeBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-primary" />}
            Use my current location
          </button>
          {term.trim().length >= 2 && (
            <div className="border-t border-border">
              {busy && (
                <div className="px-3 py-2 text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Searching…
                </div>
              )}
              {!busy && items.length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  No events found in that location yet.
                </div>
              )}
              {items.map((s, i) => (
                <button
                  key={`${s.kind}-${s.label}-${i}`}
                  type="button"
                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center justify-between gap-2"
                  onClick={() => {
                    onPick({
                      city: s.city ?? undefined,
                      state: s.state ?? undefined,
                      zip: s.kind === "zip" ? s.zip ?? undefined : undefined,
                    });
                    trackEvents({
                      type: "events_location_selected",
                      city: s.city, state: s.state,
                      metadata: { kind: s.kind },
                    });
                    setTerm("");
                    setOpen(false);
                  }}
                >
                  <span>{s.label}</span>
                  <span className="text-[11px] text-muted-foreground">{s.event_count} events</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Lightweight keyword hints — taxonomy + trending, no extra network calls. */
function useKeywordHints(term: string) {
  return useMemo(() => {
    const t = term.trim().toLowerCase();
    if (t.length < 2) return [];
    const pool = [...EVENT_CATEGORIES.map((c) => `${c.label} events`), ...TRENDING];
    return pool.filter((p) => p.toLowerCase().includes(t)).slice(0, 5);
  }, [term]);
}

export interface EventsSearchBarProps {
  params: EventsSearchParams;
  apply: (patch: Partial<EventsSearchParams>) => void;
  /** `hero` renders the tall landing treatment, `results` the compact bar. */
  mode?: "hero" | "results";
  className?: string;
}

/**
 * The one and only Events search surface (E3).
 *
 * Primary intent is WHAT + CATEGORY + WHERE + WHEN. Everything else lives
 * behind Filters so the hero and results page can never diverge.
 */
export default function EventsSearchBar({ params, apply, mode = "results", className }: EventsSearchBarProps) {
  const [text, setText] = useState(params.q ?? "");
  const [hintsOpen, setHintsOpen] = useState(false);
  const hints = useKeywordHints(text);
  const { state: nearMeState, request: requestNearMe } = useEventsNearMe(apply);
  const filterCount = eventsActiveFilterCount(params);

  useEffect(() => { setText(params.q ?? ""); }, [params.q]);

  const submit = (q?: string) => {
    setHintsOpen(false);
    apply({ q: (q ?? text).trim() });
  };

  const where = locationLabel(params);

  return (
    <div className={cn("w-full", className)}>
      <form
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className={cn(
          "bg-card rounded-2xl p-3 md:p-4",
          mode === "hero" ? "shadow-xl" : "border border-border/60",
        )}
      >
        <div className="grid gap-2 md:grid-cols-[1.4fr_0.9fr_1fr_auto]">
          {/* WHAT */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={text}
              onChange={(e) => { setText(e.target.value); setHintsOpen(true); }}
              onBlur={() => setTimeout(() => setHintsOpen(false), 120)}
              placeholder="Search events, e.g. Garba Night"
              aria-label="What — event name or keyword"
              className="pl-9 h-12 rounded-xl"
            />
            {hintsOpen && hints.length > 0 && (
              <div className="absolute z-40 mt-1 w-full rounded-xl border border-border bg-popover shadow-elevated overflow-hidden">
                {hints.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { setText(h); submit(h); }}
                  >
                    {h}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CATEGORY */}
          <Select
            value={params.category || ANY}
            onValueChange={(v) => {
              apply({ category: v === ANY ? "" : v });
              if (v !== ANY) trackEvents({ type: "events_category_viewed", category: v });
            }}
          >
            <SelectTrigger className="h-12 rounded-xl" aria-label="Category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50">
              <SelectItem value={ANY}>All categories</SelectItem>
              {EVENT_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* WHERE */}
          <EventsLocationField
            value={where}
            onPick={({ city, state, zip }) =>
              apply({ city: city ?? "", state: state ?? "", zip: zip ?? "", lat: null, lng: null })
            }
            onClear={() => apply({ city: "", state: "", zip: "", lat: null, lng: null, sort: "date" })}
            onNearMe={requestNearMe}
            nearMeBusy={nearMeState === "requesting"}
          />

          <div className="flex gap-2">
            <Button type="submit" variant="hero" size="lg" className="h-12 px-6 rounded-xl flex-1 md:flex-none">
              <Search className="h-4 w-4" /> Search
            </Button>
            <EventsFilterSheet params={params} apply={apply} count={filterCount} />
          </div>
        </div>

        {/* WHEN — always visible, it is primary intent for events */}
        <div className="flex flex-wrap items-center gap-2 px-1 pt-3">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          {DATE_WINDOWS.map((w) => (
            <button
              key={w.value}
              type="button"
              onClick={() => {
                apply({ when: w.value as EventsDateWindow });
                trackEvents({ type: "events_date_window_applied", date_window: w.value });
              }}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-semibold transition-smooth",
                (params.when ?? "upcoming") === w.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-primary/10 hover:text-primary",
              )}
            >
              {w.label}
            </button>
          ))}
        </div>

        {mode === "hero" && (
          <div className="px-1 pt-3 pb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold">Trending:</span>
            {TRENDING.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { setText(s); submit(s); }}
                className="px-2.5 py-1 rounded-full bg-muted hover:bg-primary/10 hover:text-primary transition-smooth"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </form>

      {nearMeState === "denied" && (
        <p className="mt-2 text-xs text-muted-foreground">
          Location access was blocked. Type a city or ZIP instead — results below cover all locations.
        </p>
      )}
      {nearMeState === "unsupported" && (
        <p className="mt-2 text-xs text-muted-foreground">
          This browser can't share your location. Type a city or ZIP instead.
        </p>
      )}
    </div>
  );
}

function EventsFilterSheet({
  params, apply, count,
}: { params: EventsSearchParams; apply: (p: Partial<EventsSearchParams>) => void; count: number }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="lg" className="h-12 rounded-xl relative">
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">Filters</span>
          {count > 0 && (
            <span className="absolute -top-1.5 -right-1.5 h-5 min-w-5 px-1 grid place-items-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
              {count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader><SheetTitle>Filter events</SheetTitle></SheetHeader>
        <div className="space-y-6 py-6">
          <div className="flex items-center justify-between">
            <Label htmlFor="f-free">Free events only</Label>
            <Switch
              id="f-free"
              checked={!!params.freeOnly}
              onCheckedChange={(v) => { apply({ freeOnly: v }); trackEvents({ type: "events_filter_applied", metadata: { free: v } }); }}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="f-virtual">Virtual & hybrid only</Label>
            <Switch
              id="f-virtual"
              checked={!!params.virtualOnly}
              onCheckedChange={(v) => { apply({ virtualOnly: v }); trackEvents({ type: "events_filter_applied", metadata: { virtual: v } }); }}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="f-inperson">In-person only</Label>
            <Switch
              id="f-inperson"
              checked={params.includeVirtual === false}
              onCheckedChange={(v) => apply({ includeVirtual: !v, virtualOnly: v ? false : params.virtualOnly })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="f-featured">Featured & sponsored</Label>
            <Switch
              id="f-featured"
              checked={!!params.featuredOnly}
              onCheckedChange={(v) => apply({ featuredOnly: v })}
            />
          </div>
          <div className="space-y-2">
            <Label>Sort results</Label>
            <Select value={params.sort ?? "date"} onValueChange={(v) => apply({ sort: v as EventsSort })}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover z-50">
                <SelectItem value="date">Soonest first</SelectItem>
                <SelectItem value="relevance">Best match</SelectItem>
                <SelectItem value="distance" disabled={params.lat == null}>Nearest first</SelectItem>
                <SelectItem value="newest">Recently added</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {params.lat != null && (
            <div className="space-y-2">
              <Label>Search radius</Label>
              <Select
                value={String(params.radiusKm ?? 50)}
                onValueChange={(v) => apply({ radiusKm: Number(v) })}
              >
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  {[10, 25, 50, 100, 200].map((r) => (
                    <SelectItem key={r} value={String(r)}>{Math.round(r * 0.621)} miles</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <SheetFooter>
          <Button
            variant="outline"
            className="w-full rounded-xl"
            onClick={() =>
              apply({
                freeOnly: false, virtualOnly: false, featuredOnly: false,
                includeVirtual: true, when: "upcoming", sort: "date",
              })
            }
          >
            Clear filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
