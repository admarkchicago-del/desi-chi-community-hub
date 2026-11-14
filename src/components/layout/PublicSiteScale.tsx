import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

// Keep public discovery scale out of account, editorial and submission tools.
const toolSegments = new Set([
  "new", "submit", "post", "dashboard", "preferences", "confirm", "unsubscribe",
  "invite", "profile", "applications", "alerts", "packages", "promote", "tickets", "confirmation",
]);

export default function PublicSiteScale({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);
  const publicModule = ["directory", "marketplace", "news", "reels", "videos", "events", "jobs", "deals", "search"].includes(segments[0] ?? "");
  const isPublic = pathname === "/" || (publicModule && !segments.some((segment) => toolSegments.has(segment)));
  return <div className={isPublic ? "public-site contents" : "contents"}>{children}</div>;
}