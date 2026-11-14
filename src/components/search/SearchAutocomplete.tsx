import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useUserLocation } from "@/hooks/useUserLocation";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { buildSearchParams, EMPTY_QUERY, type SearchQuery, type SectionValue } from "@/lib/search/grammar";
import { suggest, type Suggestion } from "@/lib/search/suggest";
import { Button } from "@/components/ui/button";
import { trackClick } from "@/lib/search/analytics";

type Props = {
  value: string;
  onChange: (v: string) => void;
  /** Restrict suggestions to a single section, or "all" for ecosystem-wide. */
  scope?: SectionValue;
  placeholder?: string;
  /** Called when the user submits the typed term (Enter without picking). */
  onSubmit?: (term: string) => void;
  /** Optional override for navigation when a suggestion is picked. */
  onPickSuggestion?: (s: Suggestion) => void;
  /** Render-prop for the input itself — keeps existing styling intact. */
  renderInput: (api: {
    value: string;
    onChange: (v: string) => void;
    onFocus: () => void;
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
    "aria-autocomplete": "list";
    "aria-expanded": boolean;
  }) => ReactNode;
  /** Extra menu width / positioning classes for the dropdown. */
  menuClassName?: string;
  className?: string;
  limit?: number;
  /** Show recent searches when the input is empty + focused. */
  showRecents?: boolean;
};

/**
 * Headless-ish autocomplete shared by every search bar in the ecosystem.
 * Powers ranking with the user's saved geo (state/city) so suggestions
 * stay consistent across header, hero, directory, jobs, deals, etc.
 */
const SearchAutocomplete = ({
  value,
  onChange,
  scope = "all",
  placeholder,
  onSubmit,
  onPickSuggestion,
  renderInput,
  menuClassName,
  className,
  limit = 8,
  showRecents = true,
}: Props) => {
  const navigate = useNavigate();
  const { location } = useUserLocation();
  const { recents, push } = useRecentSearches();

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const query: SearchQuery = useMemo(
    () => ({
      ...EMPTY_QUERY,
      q: value,
      state: location.state === "all" ? "" : location.state,
      city: location.city === "all" ? "" : location.city,
    }),
    [value, location.state, location.city],
  );

  const [response, setResponse] = useState<{ key: string; items: Suggestion[]; failed: boolean } | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const suggestionKey = JSON.stringify([value,scope,location.city,location.state,location.citySlug,limit]);
  const suggestions = response?.key === suggestionKey ? response.items : [];
  const loading = value.trim().length >= 2 && response?.key !== suggestionKey;
  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const controller = new AbortController();
    setLoadingKey(suggestionKey);
    const timer = setTimeout(() => {
      void suggest(query, scope, limit, location, controller.signal).then(items => {
        if (!controller.signal.aborted) setResponse({ key: suggestionKey, items, failed: false });
      }).catch(() => {
        if (!controller.signal.aborted) setResponse({ key: suggestionKey, items: [], failed: true });
      });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, suggestionKey, value, query, scope, limit, location]);

  useEffect(() => setActive(0), [value, scope]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const submit = (term = value) => {
    const t = term.trim();
    if (t) push(t);
    setOpen(false);
    if (onSubmit) {
      onSubmit(t);
    } else {
      const params = buildSearchParams({ ...query, q: t });
      const qs = params.toString();
      navigate(qs ? `/search?${qs}` : "/search");
    }
  };

  const pick = (s: Suggestion) => {
    trackClick({surface:"header_suggest",section:s.section,itemId:s.id.split(":").slice(1).join(":") || s.id,position:suggestions.indexOf(s),query:"",requestId:s.requestId,policyVersion:s.policyVersion});
    if (value.trim()) push(value.trim());
    setOpen(false);
    if (onPickSuggestion) onPickSuggestion(s);
    else navigate(s.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(suggestions.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && suggestions[active]) {
        e.preventDefault();
        pick(suggestions[active]);
      } else if (onSubmit) {
        // let parent form handle it OR submit explicitly
        e.preventDefault();
        submit();
      }
      // else: allow form's native submit to fire
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const showRecentList = open && showRecents && !value.trim() && recents.length > 0;
  const showSuggestionList = open && value.trim().length >= 2 && suggestions.length > 0;
  const showEmpty = open && value.trim().length >= 2 && suggestions.length === 0;

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      {renderInput({
        value,
        onChange,
        onFocus: () => setOpen(true),
        onKeyDown,
        "aria-autocomplete": "list",
        "aria-expanded": open,
      })}
      {placeholder ? null : null /* placeholder forwarded by parent renderer */}

      {(showRecentList || showSuggestionList || showEmpty) && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 top-full mt-1 z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-md overflow-hidden ${menuClassName ?? ""}`}
        >
          {showRecentList && (
            <div className="py-1">
              <div className="px-3 py-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                Recent
              </div>
              {recents.map((r) => (
                <Button variant="ghost"
                  key={r}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(r);
                    submit(r);
                  }}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground flex items-center gap-2"
                >
                  <Search className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="truncate">{r}</span>
                </Button>
              ))}
            </div>
          )}

          {showSuggestionList && (
            <div className="py-1 max-h-80 overflow-y-auto">
              {suggestions.map((s, i) => (
                <Button variant="ghost"
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(s)}
                  className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between gap-3 ${
                    i === active
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.title}</div>
                    {s.subtitle && (
                      <div className="truncate text-xs text-muted-foreground">{s.subtitle}</div>
                    )}
                  </div>
                  <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {s.section}
                  </span>
                </Button>
              ))}
            </div>
          )}

          {showEmpty && (
            <div className="px-3 py-3 text-sm text-muted-foreground">
              <span role="status">{loading || loadingKey !== suggestionKey ? "Searching…" : response?.failed ? "Suggestions are unavailable. Submit your search to retry." : "No matches."}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchAutocomplete;
