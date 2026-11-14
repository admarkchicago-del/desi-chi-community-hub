import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, setViewport, VIEWPORTS } from "@/test/renderApp";
import DirectorySearchBar, { type DirectorySearchValue } from "@/components/directory/DirectorySearchBar";

// --- Backend doubles -------------------------------------------------------
const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
  },
}));
vi.mock("@/lib/analytics/track", () => ({ track: vi.fn() }));

const SUGGESTION = {
  kind: "city",
  label: "Houston, TX",
  city: "Houston",
  state: "TX",
  zip: null,
  neighborhood: null,
  city_slug: "houston-tx",
  latitude: 29.76,
  longitude: -95.37,
};

const ZIP_SUGGESTION = {
  ...SUGGESTION,
  kind: "zip",
  label: "77036 — Houston, TX",
  zip: "77036",
};

const NEAREST_CITY = { city: "Houston", state: "TX", city_slug: "houston-tx", distance_mi: 2.1 };

const mockRpcs = () => {
  rpc.mockImplementation((name: string) => {
    if (name === "directory_location_suggest") {
      return Promise.resolve({ data: [SUGGESTION, ZIP_SUGGESTION], error: null });
    }
    if (name === "directory_nearest_city") {
      return Promise.resolve({ data: [NEAREST_CITY], error: null });
    }
    return Promise.resolve({ data: null, error: null });
  });
};

const mockGeolocation = (impl: Partial<Geolocation>) => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    writable: true,
    value: { getCurrentPosition: vi.fn(), watchPosition: vi.fn(), clearWatch: vi.fn(), ...impl },
  });
};

const removeGeolocation = () => {
  // @ts-expect-error – intentionally removing the API to test the fallback
  delete navigator.geolocation;
};

describe.each(Object.entries(VIEWPORTS))("Directory search — %s viewport", (_name, width) => {
  let onSubmit: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    rpc.mockReset();
    mockRpcs();
    setViewport(width);
    onSubmit = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const openWhere = async (user: ReturnType<typeof userEvent.setup>) => {
    const where = screen.getByRole("combobox", { name: /where/i });
    await user.click(where);
    return where;
  };

  it("submits What + Where together after picking a location", async () => {
    const user = userEvent.setup();
    renderApp(<DirectorySearchBar onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/what are you looking for/i), "biryani");

    const where = await openWhere(user);
    await user.type(where, "hous");

    const option = await screen.findByRole("option", { name: /^Houston, TX/i });
    await user.click(option);

    await user.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const value = onSubmit.mock.calls[0][0] as DirectorySearchValue;
    expect(value.keyword).toBe("biryani");
    expect(value.city).toBe("Houston");
    expect(value.state).toBe("TX");
  });

  it("selects a ZIP autocomplete row and shows it as the active location", async () => {
    const user = userEvent.setup();
    renderApp(<DirectorySearchBar onSubmit={onSubmit} />);

    const where = await openWhere(user);
    await user.type(where, "77036");

    const listbox = await screen.findByRole("listbox");
    const zipRow = await within(listbox).findByRole("option", { name: /^77036/i });
    expect(within(zipRow).getByText(/zip code/i)).toBeInTheDocument();
    await user.click(zipRow);

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /where/i })).toHaveValue("77036 — Houston, TX"),
    );

    await user.click(screen.getByRole("button", { name: /^search$/i }));
    const value = onSubmit.mock.calls[0][0] as DirectorySearchValue;
    expect(value.city).toBe("Houston");
  });

  it("Near Me: uses device coordinates and resolves the nearest city", async () => {
    mockGeolocation({
      getCurrentPosition: ((success: PositionCallback) =>
        success({ coords: { latitude: 29.7604, longitude: -95.3698 } } as GeolocationPosition)) as Geolocation["getCurrentPosition"],
    });

    const user = userEvent.setup();
    renderApp(<DirectorySearchBar onSubmit={onSubmit} />);

    await openWhere(user);
    await user.click(screen.getByRole("button", { name: /use my current location/i }));

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /where/i })).toHaveValue("Near Houston, TX"),
    );
    expect(rpc).toHaveBeenCalledWith("directory_nearest_city", { _lat: 29.7604, _lng: -95.3698 });

    await user.click(screen.getByRole("button", { name: /^search$/i }));
    const value = onSubmit.mock.calls[0][0] as DirectorySearchValue;
    expect(value.lat).toBeCloseTo(29.7604, 4);
    expect(value.lng).toBeCloseTo(-95.3698, 4);
    expect(value.city).toBe("Houston");
  });

  it("falls back gracefully when the visitor denies location access", async () => {
    mockGeolocation({
      getCurrentPosition: ((_s: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 1, message: "User denied Geolocation" } as GeolocationPositionError)) as Geolocation["getCurrentPosition"],
    });

    const user = userEvent.setup();
    renderApp(<DirectorySearchBar onSubmit={onSubmit} />);

    await openWhere(user);
    await user.click(screen.getByRole("button", { name: /use my current location/i }));

    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent(/search by city or zip instead/i);
    // The field stays usable and no location is applied.
    expect(screen.getByRole("combobox", { name: /where/i })).toHaveValue("");

    await user.click(screen.getByRole("button", { name: /^search$/i }));
    const value = onSubmit.mock.calls[0][0] as DirectorySearchValue;
    expect(value.city).toBe("all");
    expect(value.lat).toBeNull();
  });

  it("falls back when the browser has no geolocation API at all", async () => {
    removeGeolocation();
    const user = userEvent.setup();
    renderApp(<DirectorySearchBar onSubmit={onSubmit} />);

    await openWhere(user);
    await user.click(screen.getByRole("button", { name: /use my current location/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/isn't supported by your browser/i);
  });
});
