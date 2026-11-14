import { useMemo, useState } from "react";
import { Search, MapPin, Building2, Map as MapIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStates, useCities, useNeighborhoods } from "@/hooks/useGeo";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";

export type GeoSearchValue = {
  keyword: string;
  state: string;        // "all" or state code
  city: string;         // "all" or city name
  neighborhood: string; // "all" or neighborhood name
};

type Props = {
  initial?: Partial<GeoSearchValue>;
  onSubmit: (value: GeoSearchValue) => void;
  variant?: "light" | "dark";
  placeholder?: string;
  className?: string;
  compact?: boolean;
};

const empty: GeoSearchValue = { keyword: "", state: "all", city: "all", neighborhood: "all" };

const GeoSearchBar = ({
  initial, onSubmit, placeholder = "Search businesses, services, dishes…", className,
}: Props) => {
  const [value, setValue] = useState<GeoSearchValue>({ ...empty, ...initial });

  const { data: states = [] } = useStates();
  const { data: cities = [] } = useCities(value.state !== "all" ? value.state : undefined);
  const currentCityId = useMemo(
    () => cities.find((c) => c.name === value.city)?.id,
    [cities, value.city]
  );
  const { data: neighborhoods = [] } = useNeighborhoods(currentCityId);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    onSubmit(value);
  };

  // Each field is a self-contained "pill" with icon + label + control, so users
  // can clearly see what's a keyword search vs. a geo filter at a glance.
  const fieldCls =
    "flex items-center gap-2 rounded-xl bg-background border border-border/60 px-3 h-12 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-smooth";
  const labelCls = "text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none";
  const selectTriggerCls =
    "h-7 border-0 bg-transparent shadow-none px-0 text-sm font-medium text-foreground focus:ring-0 focus:ring-offset-0";

  return (
    <form
      onSubmit={submit}
      className={`bg-card rounded-2xl shadow-elevated p-2 md:p-2 grid gap-2 grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_1fr_auto] md:items-stretch ${className ?? ""}`}
    >
      {/* Keyword */}
      <label className={fieldCls}>
        <Search className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <span className={labelCls}>What</span>
          <SearchAutocomplete
            value={value.keyword}
            onChange={(v) => setValue({ ...value, keyword: v })}
            scope="directory"
            onSubmit={() => submit()}
            renderInput={({ value: v, onChange, onFocus, onKeyDown, ...aria }) => (
              <Input
                placeholder={placeholder}
                value={v}
                onChange={(e) => onChange(e.target.value)}
                onFocus={onFocus}
                onKeyDown={onKeyDown}
                className="border-0 focus-visible:ring-0 shadow-none px-0 h-7 text-sm text-foreground placeholder:text-muted-foreground/70"
                {...aria}
              />
            )}
          />
        </div>
      </label>

      {/* State */}
      <div className={fieldCls}>
        <MapPin className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <span className={labelCls}>State</span>
          <Select
            value={value.state}
            onValueChange={(v) => setValue({ ...value, state: v, city: "all", neighborhood: "all" })}
          >
            <SelectTrigger className={selectTriggerCls}>
              <SelectValue placeholder="All states" />
            </SelectTrigger>
            <SelectContent className="max-h-72 bg-popover">
              <SelectItem value="all">All states</SelectItem>
              {states.map((s) => <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* City */}
      <div className={`${fieldCls} ${value.state === "all" ? "opacity-60" : ""}`}>
        <Building2 className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <span className={labelCls}>City</span>
          <Select
            value={value.city}
            onValueChange={(v) => setValue({ ...value, city: v, neighborhood: "all" })}
            disabled={value.state === "all"}
          >
            <SelectTrigger className={selectTriggerCls}>
              <SelectValue placeholder={value.state === "all" ? "Pick a state first" : "All cities"} />
            </SelectTrigger>
            <SelectContent className="max-h-72 bg-popover">
              <SelectItem value="all">All cities</SelectItem>
              {cities.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Neighborhood */}
      <div className={`${fieldCls} ${value.city === "all" || neighborhoods.length === 0 ? "opacity-60" : ""}`}>
        <MapIcon className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <span className={labelCls}>Neighborhood</span>
          <Select
            value={value.neighborhood}
            onValueChange={(v) => setValue({ ...value, neighborhood: v })}
            disabled={value.city === "all" || neighborhoods.length === 0}
          >
            <SelectTrigger className={selectTriggerCls}>
              <SelectValue
                placeholder={
                  value.city === "all"
                    ? "Pick a city first"
                    : neighborhoods.length === 0
                    ? "None available"
                    : "All neighborhoods"
                }
              />
            </SelectTrigger>
            <SelectContent className="max-h-72 bg-popover">
              <SelectItem value="all">All neighborhoods</SelectItem>
              {neighborhoods.map((n) => <SelectItem key={n.id} value={n.name}>{n.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button type="submit" variant="hero" size="lg" className="h-12 px-6 md:px-8 gap-2">
        <Search className="h-4 w-4" /> Search
      </Button>
    </form>
  );
};

export default GeoSearchBar;
