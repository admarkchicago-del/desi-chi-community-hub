import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import WhereField from "@/components/directory/WhereField";
import { useUserLocation, type UserLocation } from "@/hooks/useUserLocation";
import type { DirectorySurface } from "@/lib/analytics/events";

export type DirectorySearchValue = {
  keyword: string;
  state: string;         // "all" or state code
  city: string;          // "all" or city name
  neighborhood: string;  // "all" or neighborhood name
  lat: number | null;
  lng: number | null;
};

type Props = {
  initialKeyword?: string;
  onSubmit: (value: DirectorySearchValue) => void;
  placeholder?: string;
  className?: string;
  surface?: DirectorySurface;
};

const toValue = (keyword: string, loc: UserLocation): DirectorySearchValue => ({
  keyword: keyword.trim(),
  state: loc.state || "all",
  city: loc.city || "all",
  neighborhood: loc.neighborhood || "all",
  lat: loc.latitude ?? null,
  lng: loc.longitude ?? null,
});

/**
 * Directory hero search — What + Where + Search.
 *
 * State / City / Neighborhood are no longer separate hero inputs: they are
 * resolved internally from the unified Where field and the shared Active
 * Location context. Results-page facets are unchanged.
 */
const DirectorySearchBar = ({
  initialKeyword = "",
  onSubmit,
  placeholder = "Restaurants, dentists, attorneys, biryani…",
  className,
  surface = "directory_hub",
}: Props) => {
  const { location } = useUserLocation();
  const [keyword, setKeyword] = useState(initialKeyword);

  useEffect(() => setKeyword(initialKeyword), [initialKeyword]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    onSubmit(toValue(keyword, location));
  };

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Search the business directory"
      className={`bg-card rounded-2xl shadow-elevated p-2 grid gap-2 grid-cols-1 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] md:items-stretch ${className ?? ""}`}
    >
      <label
        htmlFor="directory-what"
        className="flex items-center gap-2 h-12 px-3 rounded-xl bg-background border border-border/60 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-smooth min-w-0"
      >
        <Search className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
            What are you looking for?
          </span>
          <SearchAutocomplete
            value={keyword}
            onChange={setKeyword}
            scope="directory"
            onSubmit={() => submit()}
            renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
              <Input
                id="directory-what"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onFocus={onFocus}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                className="border-0 focus-visible:ring-0 shadow-none px-0 h-7 text-sm text-foreground placeholder:text-muted-foreground/70"
                {...aria}
              />
            )}
          />
        </div>
      </label>

      <WhereField surface={surface} />

      <Button type="submit" variant="hero" size="lg" className="h-12 px-6 md:px-8 gap-2">
        <Search className="h-4 w-4" aria-hidden="true" /> Search
      </Button>
    </form>
  );
};

export default DirectorySearchBar;
