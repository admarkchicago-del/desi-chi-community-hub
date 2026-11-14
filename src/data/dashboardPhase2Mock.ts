// Phase 2 mock data — extends dashboardMock with module-specific records.
// Shapes mirror future Supabase tables so swapping to live queries is mechanical.

import { ago } from "./dashboardTime";

// Business owner data is now loaded live from the directory (D2). No business mocks remain here.

// Marketplace seller data is now live (M2) — see src/hooks/useSellerListings.ts.

// ---------------- Events ----------------
export interface EventRecord {
  id: string;
  title: string;
  category: string;
  venue: string;
  city: string;
  starts_at: string;
  status: "draft" | "pending" | "live" | "sold_out" | "cancelled" | "completed" | "rejected";
  tickets_sold: number;
  capacity: number;
  views: number;
  role: "organizer" | "attendee";
  ticket_count?: number;
}
export const mockEvents: EventRecord[] = [
  { id: "e1", title: "Diwali Mela 2026",          category: "Festival", venue: "Schaumburg Convention Center", city: "Schaumburg", starts_at: ago(-7),  status: "pending", tickets_sold: 0,   capacity: 800, views: 0,    role: "organizer" },
  { id: "e2", title: "South Asian Film Night",    category: "Cultural", venue: "Music Box Theatre",            city: "Chicago",    starts_at: ago(-12), status: "live",    tickets_sold: 142, capacity: 300, views: 1320, role: "organizer" },
  { id: "e3", title: "Holi Festival of Colors",   category: "Festival", venue: "Schaumburg Park",              city: "Schaumburg", starts_at: ago(-30), status: "live",    tickets_sold: 0,   capacity: 0,   views: 0,    role: "attendee", ticket_count: 4 },
  { id: "e4", title: "Cricket Watch Party",       category: "Sports",   venue: "Devon Sports Bar",             city: "Chicago",    starts_at: ago(20),  status: "completed", tickets_sold: 0, capacity: 0,  views: 0,    role: "attendee", ticket_count: 2 },
];

// ---------------- Jobs ----------------
export interface JobRecord {
  id: string;
  title: string;
  company: string;
  location: string;
  type: "full_time" | "part_time" | "contract" | "internship";
  status: "draft" | "pending" | "live" | "paused" | "filled" | "expired" | "rejected";
  views: number;
  applicants: number;
  posted_at: string;
}
export const mockJobs: JobRecord[] = [
  { id: "j1", title: "Frontend Engineer", company: "DesiHerald", location: "Remote – Chicago", type: "full_time", status: "live",   views: 87, applicants: 12, posted_at: ago(10) },
  { id: "j2", title: "Restaurant Manager", company: "Spice Garden", location: "Chicago, IL",   type: "full_time", status: "paused", views: 41, applicants: 7,  posted_at: ago(20) },
  { id: "j3", title: "Travel Agent",       company: "Patel Travel", location: "Naperville, IL", type: "part_time", status: "draft", views: 0,  applicants: 0,  posted_at: ago(1) },
];

export interface JobApplication {
  id: string;
  job_title: string;
  employer: string;
  applied_at: string;
  status: "applied" | "viewed" | "shortlisted" | "rejected" | "hired";
}
export const mockApplications: JobApplication[] = [
  { id: "a1", job_title: "Senior Backend Engineer", employer: "Acme Corp",    applied_at: ago(2), status: "shortlisted" },
  { id: "a2", job_title: "Marketing Lead",          employer: "Mehta Group",  applied_at: ago(5), status: "viewed" },
  { id: "a3", job_title: "Travel Consultant",       employer: "Patel Travel", applied_at: ago(8), status: "applied" },
];

export interface Applicant {
  id: string;
  job_id: string;
  name: string;
  applied_at: string;
  status: "applied" | "viewed" | "shortlisted" | "rejected" | "hired";
  match: number;
}
export const mockApplicants: Applicant[] = [
  { id: "ap1", job_id: "j1", name: "Karan Mehta", applied_at: ago(1), status: "shortlisted", match: 92 },
  { id: "ap2", job_id: "j1", name: "Priya Shah",  applied_at: ago(2), status: "viewed",      match: 81 },
  { id: "ap3", job_id: "j1", name: "Aman Verma",  applied_at: ago(3), status: "applied",     match: 74 },
];

// ---------------- Deals ----------------
export interface DealRecord {
  id: string;
  title: string;
  merchant: string;
  category: string;
  discount: string;
  starts_at: string;
  ends_at: string;
  status: "draft" | "pending" | "live" | "paused" | "expired" | "rejected";
  views: number;
  claims: number;
  redemptions: number;
  role: "merchant" | "consumer";
  consumer_state?: "saved" | "claimed" | "redeemed" | "expired";
}

export const mockDeals: DealRecord[] = [
  { id: "d1", title: "20% off weekday lunch",  merchant: "Spice Garden",     category: "Restaurant", discount: "20% off",  starts_at: ago(14), ends_at: ago(-21), status: "live",    views: 540, claims: 86, redemptions: 23, role: "merchant" },
  { id: "d2", title: "Buy 1 Get 1 Biryani",    merchant: "Hyderabad House",  category: "Restaurant", discount: "BOGO",     starts_at: ago(20), ends_at: ago(-1),  status: "live",    views: 1320, claims: 210, redemptions: 64, role: "consumer", consumer_state: "claimed" },
  { id: "d3", title: "$10 off groceries $50+", merchant: "Patel Brothers",   category: "Grocery",    discount: "$10 off",  starts_at: ago(30), ends_at: ago(10),  status: "expired", views: 980, claims: 410, redemptions: 188, role: "consumer", consumer_state: "redeemed" },
  { id: "d4", title: "Free dessert with entree", merchant: "Spice Garden",   category: "Restaurant", discount: "Freebie",  starts_at: ago(2),  ends_at: ago(-30), status: "pending", views: 0,   claims: 0,   redemptions: 0,   role: "merchant" },
];
