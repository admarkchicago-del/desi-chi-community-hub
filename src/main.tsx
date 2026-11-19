// STAGING-ONLY: must stay the first import (strip from portable patch).
import "@/lib/staging/transportGuard";
// Must load before routes: captures the SDK recovery-link event (identity/session ids only).
import "@/lib/account/recoveryIntentBoot";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { startDirectoryAnalytics } from "@/lib/analytics/track";
import { startMarketplaceAnalytics } from "@/lib/analytics/marketplaceTrack";
import { startJobsAnalytics } from "@/lib/jobs/analytics";
import { startDealsAnalytics } from "@/lib/analytics/dealsTrack";
import { startNewsAnalytics } from "@/lib/analytics/newsTrack";

// Directory + Marketplace + Jobs + Deals + News analytics: fail-safe,
// session-scoped, environment-tagged.
startDirectoryAnalytics();
startMarketplaceAnalytics();
startJobsAnalytics();
startDealsAnalytics();
startNewsAnalytics();



createRoot(document.getElementById("root")!).render(<App />);
