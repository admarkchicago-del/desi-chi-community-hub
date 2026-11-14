import type { UserLocation } from "@/hooks/useUserLocation";
import type { HomeModule } from "@/lib/home/discovery";
export const MODULES: HomeModule[] = ["directory","marketplace","news","reels","tv","events","jobs","deals"];
export const POLICY_VERSION = "discovery-h2.1";
export interface DiscoveryItem {
  module: HomeModule; id: string; href: string; title: string; summary: string; category: string | null; tags: string[];
  city: string | null; state: string | null; scope: "local" | "remote" | "national";
  date: string | null; image: string | null; imagePath: string | null;
  sponsorship: "organic" | "sponsored" | "promoted"; sponsorLabel: string | null;
  editorial: boolean; moduleScore: number; score: number; evidence: string[]; policyVersion: string;
}
export interface DiscoveryRequest { query: string; location: UserLocation; scope?: HomeModule | "all"; page?: number; pageSize?: number }
export type DiscoveryPage = { kind: "ready"; items: DiscoveryItem[]; total: number | null; hasMore: boolean; page: number; browseHref: string; requestId: string; policyVersion: string } | { kind: "gated" | "location"; message: string; total: 0; items: []; hasMore: false; browseHref: string; requestId: string; policyVersion: string };
