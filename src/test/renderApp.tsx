import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { UserLocationProvider } from "@/hooks/useUserLocation";

/** Set a jsdom viewport width and fire the resize listeners. */
export const setViewport = (width: number, height = 900) => {
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event("resize"));
};

export const VIEWPORTS = { desktop: 1440, mobile: 390 } as const;

const Providers = ({ children }: { children: ReactNode }) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <UserLocationProvider>{children}</UserLocationProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

export const renderApp = (ui: ReactElement) => render(ui, { wrapper: Providers });
