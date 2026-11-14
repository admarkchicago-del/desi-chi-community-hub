import { useEffect, useMemo, useRef, useState } from "react";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { Search, SlidersHorizontal, MapPin, X, Loader2, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocationSuggest } from "@/hooks/useLocationSuggest";
import { useMarketplaceTaxonomy } from "@/hooks/useMarketplaceTaxonomy";
import type { MarketplaceSearchParams } from "@/lib/marketplace/search";
import { cn } from "@/lib/utils";

const ANY = "__any__";

const TYPES = [
  { v: "sale", l: "For sale" }, { v: "wanted", l: "Wanted" }, { v: "job", l: "Job" },
  { v: "rental", l: "Rental" }, { v: "service", l: "Service" }, { v: "free", l: "Free" },
];

const CONDITIONS = ["new", "like_new", "good", "fair", "used", "for_parts"];

/** Location picker reusing the shared Desi Herald suggestion RPC. */
export function LocationField({
  value, onPick, onClear, className,
}: {
  value: string;
  onPick: (v: { city?: string; state?: string; zip?: string; neighborhood?: string; label: string }) => void;
  onClear: () => void;
  className?: string;
}) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const { data: suggestions = [], isFetching } = useLocationSuggest(term);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="relative" ref={boxRef}>
      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={open ? term : value || term}
        onChange={(e) => { setTerm(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={value ? value : "Choose location"}
        aria-label="Location — city, ZIP or neighborhood"
        className={cn("pl-9 pr-8", className)}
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
      {open && term.trim().length >= 2 && (
        <div className="absolute z-40 mt-1 w-full rounded-xl border border-border bg-popover shadow-elevated overflow-hidden">
          {isFetching && <div className="px-3 py-2 text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-3 w-3 animate-spin" /> Searching…</div>}
          {!isFetching && suggestions.length === 0 && (
            <div className="px-3 py-2 text-sm text-muted-foreground">No matching location found.</div>
          )}
          {suggestions.map((s, i) => (
            <button
              key={`${s.kind}-${s.label}-${i}`}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center justify-between gap-2"
              onClick={() => {
                onPick({
                  city: s.city ?? undefined,
                  state: s.state ?? undefined,
                  zip: s.kind === "zip" ? s.zip ?? undefined : undefined,
                  neighborhood: s.kind === "neighborhood" ? s.neighborhood ?? undefined : undefined,
                  label: s.label,
                });
                setTerm("");
                setOpen(false);
              }}
            >
              <span>{s.label}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.kind}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function MarketplaceFiltersSheet({
  params, update, clearAll, filterCount, lockedSubcategory, fullWidth,
}: {
  params: MarketplaceSearchParams;
  update: (patch: Partial<MarketplaceSearchParams>) => void;
  clearAll: () => void;
  filterCount: number;
  lockedSubcategory?: string;
  fullWidth?: boolean;
}) {
  const { childrenOf } = useMarketplaceTaxonomy();
  const subOptions = childrenOf(params.category);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className={fullWidth ? "w-full" : undefined} aria-label="Open filters">
          <SlidersHorizontal className="h-4 w-4" />
          <span className="ml-1">{filterCount ? `Filters (${filterCount})` : "Filters"}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader><SheetTitle>Filters</SheetTitle></SheetHeader>
        <div className="space-y-4 py-4">
          {!lockedSubcategory && subOptions.length > 0 && (
            <div>
              <Label>Subcategory</Label>
              <Select value={params.subcategory || ANY} onValueChange={(v) => update({ subcategory: v === ANY ? "" : v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Any" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any subcategory</SelectItem>
                  {subOptions.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Listing type</Label>
            <Select value={params.listingType || ANY} onValueChange={(v) => update({ listingType: v === ANY ? "" : v })}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Any type</SelectItem>
                {TYPES.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Condition</Label>
            <Select value={params.condition || ANY} onValueChange={(v) => update({ condition: v === ANY ? "" : v })}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Any condition</SelectItem>
                {CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Seller</Label>
            <Select value={params.sellerType || ANY} onValueChange={(v) => update({ sellerType: (v === ANY ? "" : v) as any })}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Anyone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Anyone</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="business">Business</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="minp">Min $</Label>
              <Input id="minp" type="number" min={0} defaultValue={params.minPrice != null ? params.minPrice / 100 : ""}
                onBlur={(e) => update({ minPrice: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="maxp">Max $</Label>
              <Input id="maxp" type="number" min={0} defaultValue={params.maxPrice != null ? params.maxPrice / 100 : ""}
                onBlur={(e) => update({ maxPrice: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} className="mt-1" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="freeonly" checked={!!params.freeOnly} onCheckedChange={(v) => update({ freeOnly: v })} />
            <Label htmlFor="freeonly">Free items only</Label>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="remoteonly" checked={!!params.remoteOnly} onCheckedChange={(v) => update({ remoteOnly: v })} />
            <Label htmlFor="remoteonly" className="flex items-center gap-1"><Wifi className="h-3.5 w-3.5" /> Remote / online only</Label>
          </div>
        </div>
        <SheetFooter>
          <Button variant="ghost" onClick={clearAll}><X className="h-4 w-4" /> Clear all</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

type KeywordSuggestion =
  | { kind: "recent"; label: string }
  | { kind: "category"; label: string; slug: string; isChild: boolean; parentName?: string };

/**
 * Lightweight, client-only keyword suggestions.
 * Sources: already-cached Marketplace taxonomy + the shared recent-search list.
 * No extra network calls, and `marketplace_search` is untouched.
 */
function KeywordField({
  value, onChange, onSubmitTerm, onPickCategory, className,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmitTerm: (term: string) => void;
  onPickCategory: (slug: string, isChild: boolean) => void;
  className?: string;
}) {
  const { tree } = useMarketplaceTaxonomy();
  const { recents, push } = useRecentSearches();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const term = value.trim().toLowerCase();

  const suggestions: KeywordSuggestion[] = useMemo(() => {
    if (term.length < 2) {
      return recents.slice(0, 5).map((r) => ({ kind: "recent" as const, label: r }));
    }
    const out: KeywordSuggestion[] = [];
    for (const r of recents) {
      if (r.toLowerCase().includes(term)) out.push({ kind: "recent", label: r });
    }
    for (const c of tree) {
      if (c.name.toLowerCase().includes(term)) {
        out.push({ kind: "category", label: c.name, slug: c.slug, isChild: false });
      }
      for (const s of c.children) {
        if (s.name.toLowerCase().includes(term)) {
          out.push({ kind: "category", label: s.name, slug: s.slug, isChild: true, parentName: c.name });
        }
      }
    }
    return out.slice(0, 8);
  }, [term, tree, recents]);

  useEffect(() => setActive(0), [value]);

  const pick = (s: KeywordSuggestion) => {
    setOpen(false);
    if (s.kind === "recent") { push(s.label); onSubmitTerm(s.label); }
    else onPickCategory(s.slug, s.isChild);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) {
      if (e.key === "Enter" && value.trim()) push(value.trim());
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(suggestions[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative" ref={boxRef}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search items & services"
        aria-label="Search Marketplace items and services"
        aria-autocomplete="list"
        aria-expanded={open}
        className={cn("pl-9", className)}
      />
      {open && suggestions.length > 0 && (
        <div role="listbox" className="absolute z-40 mt-1 w-full rounded-xl border border-border bg-popover shadow-elevated overflow-hidden">
          {suggestions.map((s, i) => (
            <button
              key={`${s.kind}-${s.label}-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(s)}
              className={cn(
                "w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-2",
                i === active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
              )}
            >
              <span className="truncate">
                {s.label}
                {s.kind === "category" && s.parentName && (
                  <span className="text-muted-foreground"> · {s.parentName}</span>
                )}
              </span>
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">
                {s.kind === "recent" ? "recent" : s.isChild ? "subcategory" : "category"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


/**
 * One Marketplace search intent — WHAT + CATEGORY + WHERE (+ Filters) —
 * rendered in two modes:
 *   hero    → discovery, on landing
 *   results → compact refinement above results
 * Both write the same canonical URL state; neither performs its own query.
 */
export default function MarketplaceSearchBar({
  mode,
  params,
  update,
  clearAll,
  locationLabel,
  filterCount,
  lockedCategory,
  lockedSubcategory,
  onSubmitted,
}: {
  mode: "hero" | "results";
  params: MarketplaceSearchParams;
  update: (patch: Partial<MarketplaceSearchParams>, resetPage?: boolean) => void;
  clearAll: () => void;
  locationLabel: string;
  filterCount: number;
  lockedCategory?: string;
  lockedSubcategory?: string;
  onSubmitted?: () => void;
}) {
  const { tree } = useMarketplaceTaxonomy();
  const [keyword, setKeyword] = useState(params.q ?? "");
  useEffect(() => { setKeyword(params.q ?? ""); }, [params.q]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    update({ q: keyword.trim() });
    onSubmitted?.();
  };

  const hero = mode === "hero";

  const categorySelect = !lockedCategory ? (
    <Select
      value={params.category || ANY}
      onValueChange={(v) => update({ category: v === ANY ? "" : v, subcategory: "" })}
    >
      <SelectTrigger aria-label="Category" className={hero ? "h-11" : undefined}>
        <SelectValue placeholder="All Categories" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>All Categories</SelectItem>
        {tree.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
      </SelectContent>
    </Select>
  ) : null;

  const locationField = (
    <LocationField
      className={hero ? "h-11" : undefined}
      value={locationLabel}
      onPick={(loc) => update({ city: loc.city || "", state: loc.state || "", zip: loc.zip || "", neighborhood: loc.neighborhood || "" })}
      onClear={() => update({ city: "", state: "", zip: "", neighborhood: "" })}
    />
  );

  const keywordField = (
    <KeywordField
      value={keyword}
      onChange={setKeyword}
      className={hero ? "h-11" : undefined}
      onSubmitTerm={(term) => { setKeyword(term); update({ q: term }); onSubmitted?.(); }}
      onPickCategory={(slug, isChild) => {
        setKeyword("");
        update(isChild ? { subcategory: slug, q: "" } : { category: slug, subcategory: "", q: "" });
        onSubmitted?.();
      }}
    />
  );

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Marketplace search"
      className={cn(
        "bg-card text-foreground rounded-2xl border border-border/60",
        hero ? "shadow-elevated p-3 md:p-4" : "shadow-soft p-3",
      )}
    >
      {hero ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3">
          <div className="md:col-span-4">{keywordField}</div>
          <div className="md:col-span-3">{categorySelect}</div>
          <div className="md:col-span-3">{locationField}</div>
          <Button type="submit" variant="hero" className="md:col-span-2 h-11">
            <Search className="h-4 w-4" /> Search
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-12 gap-2 md:gap-3">
          <div className="col-span-2 md:col-span-4">{keywordField}</div>
          <div className="col-span-1 md:col-span-3">{locationField}</div>
          {categorySelect && <div className="col-span-1 md:col-span-2">{categorySelect}</div>}
          <div className={cn("col-span-2 flex gap-2", categorySelect ? "md:col-span-3" : "md:col-span-5")}>
            <MarketplaceFiltersSheet
              params={params} update={update} clearAll={clearAll}
              filterCount={filterCount} lockedSubcategory={lockedSubcategory} fullWidth
            />
            <Button type="submit" className="shrink-0">Search</Button>
          </div>
        </div>
      )}
    </form>
  );
}
