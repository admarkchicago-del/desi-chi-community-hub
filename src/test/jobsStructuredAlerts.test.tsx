import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import JobsSearch from "@/pages/JobsSearch";

const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/components/layout/Header", () => ({ default: () => null }));
vi.mock("@/components/layout/Footer", () => ({ default: () => null }));
vi.mock("@/components/layout/MobileNav", () => ({ default: () => null }));
vi.mock("@/components/search/SearchAutocomplete", () => ({ default: () => null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "fixture-user" } }) }));
vi.mock("@/hooks/useJobs", () => ({ useJobsSearch: () => ({ jobs: [], total: 0, loading: false, error: null }), useSavedJobs: () => ({ isSaved: () => false, toggle: vi.fn(), synced: true }) }));
vi.mock("@/lib/jobs/api", () => ({ saveJobAlert: mocks.save }));
vi.mock("@/lib/jobs/analytics", () => ({ trackJob: vi.fn(), trackJobImpression: vi.fn(), trackJobSearch: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); });
it.each(["city=Chicago&state=IL&discovery=1", "state=CA&discovery=1"])("does not save a broader alert for structured filters %s", (query) => {
  render(<MemoryRouter initialEntries={[`/jobs/search?${query}`]}><JobsSearch /></MemoryRouter>);
  const actions = [screen.getByRole("button", { name: "Save as alert" }), screen.getByRole("button", { name: "Create an alert for this search" })];
  for (const action of actions) { expect(action).toBeDisabled(); fireEvent.click(action); }
  expect(mocks.save).not.toHaveBeenCalled();
});
it("existing supported free-text alert retains its original payload", async () => {
  mocks.save.mockResolvedValue("fixture-alert");
  render(<MemoryRouter initialEntries={["/jobs/search?location=Chicago&q=Chef&category=food"]}><JobsSearch /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Save as alert" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ keyword: "Chef", category_slug: "food", city: "Chicago", frequency: "weekly" }));
});