import { useState } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import LocationPicker from "@/components/directory/LocationPicker";
import { useUserLocation } from "@/hooks/useUserLocation";
import { SEARCH_SECTIONS, buildSectionHref, type SectionValue } from "@/lib/search/grammar";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import { homeBrowseHref, type HomeModule } from "@/lib/home/discovery";
import { resolveHomeNewsLocation } from "@/lib/home/newsLocation";

type Props = {
  placeholder?: string;
  className?: string;
};

/**
 * Sulekha-style hero search: [Location ▾] | [What] | [Section ▾] | [Search]
 * "All sections" routes to /search; specific sections deep-link to their list.
 */
const HeroSearchBar = ({
  placeholder = "Search restaurants, services, deals…",
  className,
}: Props) => {
  const navigate = useNavigate();
  const { location } = useUserLocation();
  const [section, setSection] = useState<SectionValue>("all");
  const [q, setQ] = useState("");
  const [locationError, setLocationError] = useState<string | null>(null);

  const submit = async (term = q) => {
    setLocationError(null);
    if (section !== "all") {
      const module: HomeModule = section === "videos" ? "tv" : section;
      let resolved = location;
      if (module === "news") {
        try {
          const place = await resolveHomeNewsLocation(location);
          if (!place) { setLocationError("Choose your location again to search local News."); return; }
          resolved = place;
        } catch { setLocationError("We couldn’t check your News location. Please try Search again."); return; }
      }
      const url = new URL(homeBrowseHref(module, resolved), window.location.origin);
      if (term.trim()) url.searchParams.set("q", term.trim());
      navigate(`${url.pathname}${url.search}`);
      return;
    }
    navigate(
      buildSectionHref(section, {
        q: term,
        state: location.state === "all" ? "" : location.state,
        city: location.city === "all" ? "" : location.city,
      }),
    );
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void submit(); }}
      className={`bg-card rounded-2xl shadow-elevated p-2 grid gap-2 grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.7fr)_auto] md:items-stretch ${className ?? ""}`}
    >
      <LocationPicker />

      <label className="flex items-center gap-2 h-12 px-3 rounded-xl bg-background border border-border/60 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-smooth min-w-0">
        <Search className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="public-label font-semibold uppercase tracking-wider text-muted-foreground leading-none">
            What
          </span>
          <SearchAutocomplete
            value={q}
            onChange={setQ}
            scope={section}
            onSubmit={(term) => void submit(term)}
            renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
              <Input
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

      <label className="flex items-center gap-2 h-12 px-3 rounded-xl bg-background border border-border/60 min-w-0">
        <div className="flex-1 min-w-0">
          <span className="public-label font-semibold uppercase tracking-wider text-muted-foreground leading-none">
            Section
          </span>
          <Select
            value={section}
            onValueChange={(value) => setSection(value as SectionValue)}
          >
            <SelectTrigger aria-label="Section" className="h-7 border-0 px-0 text-sm text-foreground focus:ring-ring"><SelectValue /></SelectTrigger>
            <SelectContent>
            {SEARCH_SECTIONS.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
            </SelectContent>
          </Select>
        </div>
      </label>

      <Button type="submit" variant="hero" size="lg" className="h-12 px-6 md:px-8 gap-2">
        <Search className="h-4 w-4" /> Search
      </Button>
      {locationError && <p role="alert" className="text-sm text-destructive md:col-span-4">{locationError}</p>}
    </form>
  );
};

export default HeroSearchBar;
