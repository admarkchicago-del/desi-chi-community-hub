import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import HeroSearchBar from "@/components/home/HeroSearchBar";
import { UserLocationProvider } from "@/hooks/useUserLocation";

vi.mock("@/components/directory/LocationPicker", () => ({ default: () => null }));
vi.mock("@/lib/search/suggest", () => ({ suggest: vi.fn().mockResolvedValue([]) }));
function Destination() { const location = useLocation(); return <output data-testid="destination">{location.pathname}{location.search}</output>; }
beforeEach(() => { localStorage.clear(); });
it("selected recent term replaces previous React query state in navigation", async () => {
  localStorage.setItem("desiherald.recentSearches.v1", JSON.stringify(["Restaurant Manager"]));
  render(<MemoryRouter><UserLocationProvider><HeroSearchBar /><Destination /></UserLocationProvider></MemoryRouter>);
  fireEvent.focus(screen.getByPlaceholderText("Search restaurants, services, deals…"));
  fireEvent.click(await screen.findByRole("button", { name: "Restaurant Manager" }));
  await waitFor(() => expect(screen.getByTestId("destination").textContent).toBe("/search?q=Restaurant+Manager"));
});