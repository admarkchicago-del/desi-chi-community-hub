import { useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import LocationPicker from "@/components/directory/LocationPicker";
import { useUserLocation } from "@/hooks/useUserLocation";
import { buildSearchParams } from "@/lib/search/grammar";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";

const HeaderSearchBar = ({ className }: { className?: string }) => {
  const navigate = useNavigate();
  const { location } = useUserLocation();
  const [term, setTerm] = useState("");

  const go = (q: string) => {
    const params = buildSearchParams({
      q,
      state: location.state === "all" ? "" : location.state,
      city: location.city === "all" ? "" : location.city,
    });
    const qs = params.toString();
    navigate(qs ? `/search?${qs}` : "/search");
  };

  return (
    <div className={`hidden md:flex items-center gap-1.5 ${className ?? ""}`}>
      <LocationPicker compact />
      <SearchAutocomplete
        value={term}
        onChange={setTerm}
        scope="all"
        onSubmit={go}
        className="w-56 lg:w-72"
        renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
          <div className="relative">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="search"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onFocus={onFocus}
              onKeyDown={onKeyDown}
              placeholder={`Search${location.city !== "all" ? ` in ${location.city}` : ""}…`}
              className="h-9 w-full pl-7 pr-3 rounded-lg border border-border bg-background text-sm outline-none focus:ring-2 focus:ring-ring transition-smooth"
              {...aria}
            />
          </div>
        )}
      />
      <button
        type="button"
        onClick={() => go(term)}
        className="h-9 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-smooth inline-flex items-center gap-1.5"
      >
        <Search className="h-3.5 w-3.5" /> Search
      </button>
    </div>
  );
};

export default HeaderSearchBar;
