import { useLocation } from "react-router-dom";
import { syncPageView } from "@/lib/discovery/measurement";

/**
 * Rotates the client-only discovery page-view id once per pathname/search
 * change. Runs during render (idempotent per location) so every card on the
 * new page shares the same id before any impression timer can fire. The
 * location string never leaves the browser.
 */
export function useDiscoveryPageView(): string {
  const { pathname, search } = useLocation();
  return syncPageView(`${pathname}${search}`);
}

export function DiscoveryPageView() {
  useDiscoveryPageView();
  return null;
}
