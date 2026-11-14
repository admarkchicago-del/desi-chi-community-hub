import eventDiwali from "@/assets/event-diwali.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import newsCommunity from "@/assets/news-community.jpg";

export type EventCategory =
  | "community"
  | "religious"
  | "cultural"
  | "food"
  | "business"
  | "networking"
  | "concerts"
  | "festivals"
  | "family"
  | "classes"
  | "fundraisers";

export interface MockEvent {
  id: string;
  slug: string;
  title: string;
  description: string;
  description_long: string;
  starts_at: string; // ISO
  ends_at?: string;
  timezone: string;
  cover_image: string;
  gallery: string[];
  category: EventCategory;
  tags: string[];
  city: string;
  state: string;
  location: string; // venue name
  address?: string;
  latitude?: number;
  longitude?: number;
  is_virtual: boolean;
  is_hybrid: boolean;
  virtual_url?: string;
  is_featured: boolean;
  is_sponsored: boolean;
  sponsor_label?: string;
  is_free: boolean;
  price_from_cents?: number;
  price_to_cents?: number;
  organizer: { name: string; email?: string; website?: string; avatar_url?: string };
  view_count: number;
  waiver_text?: string;
  capacity?: number;
  custom_questions?: any[];
  business_slug?: string;
  venue_slug?: string;
  deal_slug?: string;
  reel_slug?: string;
}


const future = (days: number, hour = 18) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const MOCK_EVENTS: MockEvent[] = [
  {
    id: "e1",
    slug: "schaumburg-diwali-mela-2026",
    title: "Schaumburg Diwali Mela 2026 — Lights & Food Festival",
    description: "The largest Diwali celebration in the suburbs — food, dance, fireworks.",
    description_long:
      "Join us for the biggest Diwali Mela in the Chicago suburbs. Over 80 food vendors, live music, dance performances, kids zone, fireworks finale at 9 PM, and a curated marketplace with 100+ Desi brands. Free entry for kids under 6.",
    starts_at: future(3, 17),
    ends_at: future(3, 23),
    timezone: "America/Chicago",
    cover_image: eventDiwali,
    gallery: [eventDiwali, eventBollywood, newsCommunity],
    category: "festivals",
    tags: ["diwali", "mela", "family", "fireworks"],
    city: "Schaumburg",
    state: "IL",
    location: "Schaumburg Convention Center",
    address: "1551 N Thoreau Dr, Schaumburg, IL 60173",
    latitude: 42.0334,
    longitude: -88.0834,
    is_virtual: false,
    is_hybrid: false,
    is_featured: true,
    is_sponsored: true,
    sponsor_label: "Patel Brothers",
    is_free: false,
    price_from_cents: 1500,
    price_to_cents: 4500,
    organizer: { name: "Desi Cultural Society of Chicago", email: "hello@dcsc.org", website: "https://dcsc.org" },
    view_count: 4280,
    business_slug: "patel-brothers",
    venue_slug: "schaumburg-convention-center",
    deal_slug: "diwali-mela-discount",

  },
  {
    id: "e2",
    slug: "bollywood-night-live-aqeel",
    title: "Bollywood Night Live — DJ Aqeel & Friends",
    description: "Iconic Bollywood DJ Aqeel returns to Chicago for one night only.",
    description_long: "An evening of nonstop Bollywood hits, retro classics, and EDM mashups. 21+ event. VIP cabanas and bottle service available.",
    starts_at: future(4, 21),
    ends_at: future(4, 26),
    timezone: "America/Chicago",
    cover_image: eventBollywood,
    gallery: [eventBollywood, eventDiwali],
    category: "concerts",
    tags: ["bollywood", "dj", "nightlife", "21+"],
    city: "Chicago",
    state: "IL",
    location: "Park West",
    address: "322 W Armitage Ave, Chicago, IL 60614",
    latitude: 41.918,
    longitude: -87.643,
    is_virtual: false,
    is_hybrid: false,
    is_featured: true,
    is_sponsored: false,
    is_free: false,
    price_from_cents: 3500,
    price_to_cents: 12500,
    organizer: { name: "South Asian Sounds Chicago" },
    view_count: 3120,
  },
  {
    id: "e3",
    slug: "grand-wedding-expo-oak-brook",
    title: "Grand Wedding Expo — Designers, Caterers & Venues",
    description: "200+ vendors. Plan your dream wedding in one weekend.",
    description_long: "The Midwest's premier South Asian wedding expo. Designer trunk shows, live mehendi demos, food tastings, and exclusive booking discounts.",
    starts_at: future(5, 11),
    ends_at: future(5, 18),
    timezone: "America/Chicago",
    cover_image: bizJewelry,
    gallery: [bizJewelry, eventDiwali],
    category: "business",
    tags: ["wedding", "expo", "fashion"],
    city: "Oak Brook",
    state: "IL",
    location: "Oak Brook Hills Resort",
    address: "3500 Midwest Rd, Oak Brook, IL 60523",
    latitude: 41.836,
    longitude: -87.928,
    is_virtual: false,
    is_hybrid: false,
    is_featured: true,
    is_sponsored: false,
    is_free: true,
    organizer: { name: "ShaadiPlus Events" },
    view_count: 2150,
  },
  {
    id: "e4",
    slug: "devon-biryani-crawl",
    title: "Devon Avenue Biryani Crawl — 10 Restaurants, One Ticket",
    description: "Hop across Devon Ave, taste signature biryanis at 10 famous spots.",
    description_long: "Guided 3-hour walking tour across Devon Avenue's legendary biryani joints. Includes tasting portions at each stop, a souvenir t-shirt, and a People's Choice voting card.",
    starts_at: future(6, 13),
    ends_at: future(6, 16),
    timezone: "America/Chicago",
    cover_image: dealBiryani,
    gallery: [dealBiryani, bizRestaurant],
    category: "food",
    tags: ["biryani", "food tour", "devon"],
    city: "Chicago",
    state: "IL",
    location: "Devon Avenue",
    address: "2500 W Devon Ave, Chicago, IL 60659",
    latitude: 42.003,
    longitude: -87.692,
    is_virtual: false,
    is_hybrid: false,
    is_featured: false,
    is_sponsored: false,
    is_free: false,
    price_from_cents: 4500,
    price_to_cents: 4500,
    organizer: { name: "Chicago Desi Foodies" },
    view_count: 1820,
  },
  {
    id: "e5",
    slug: "garba-workshop-beginners",
    title: "Garba Workshop for Beginners",
    description: "Learn the basics of Garba & Dandiya before Navratri.",
    description_long: "Hands-on 2-hour Garba workshop for absolute beginners. Comfortable clothing recommended. All ages welcome.",
    starts_at: future(10, 18),
    ends_at: future(10, 20),
    timezone: "America/Chicago",
    cover_image: eventDiwali,
    gallery: [eventDiwali],
    category: "classes",
    tags: ["garba", "navratri", "dance"],
    city: "Schaumburg",
    state: "IL",
    location: "Indo-American Center",
    is_virtual: false,
    is_hybrid: false,
    is_featured: false,
    is_sponsored: false,
    is_free: true,
    organizer: { name: "Navratri Dance Collective" },
    view_count: 612,
  },
  {
    id: "e6",
    slug: "community-iftar-aurora",
    title: "Community Iftar & Dinner Night",
    description: "Open community iftar — all welcome.",
    description_long: "Annual community iftar hosted by the Aurora Muslim Association. Free dinner, kids activities, and a brief talk after Maghrib.",
    starts_at: future(8, 19),
    ends_at: future(8, 22),
    timezone: "America/Chicago",
    cover_image: newsCommunity,
    gallery: [newsCommunity],
    category: "religious",
    tags: ["iftar", "ramadan", "community"],
    city: "Aurora",
    state: "IL",
    location: "Aurora Community Hall",
    is_virtual: false,
    is_hybrid: false,
    is_featured: false,
    is_sponsored: false,
    is_free: true,
    organizer: { name: "Aurora Muslim Association" },
    view_count: 540,
  },
  {
    id: "e7",
    slug: "south-asian-startup-mixer",
    title: "South Asian Startup Mixer — Spring Edition",
    description: "Founders, investors and operators across Chicagoland.",
    description_long: "Quarterly networking mixer for South Asian founders and operators. Lightning pitches, open bar, and curated 1:1 intros.",
    starts_at: future(12, 18),
    ends_at: future(12, 22),
    timezone: "America/Chicago",
    cover_image: bizGrocery,
    gallery: [bizGrocery],
    category: "networking",
    tags: ["startup", "founders", "vc"],
    city: "Chicago",
    state: "IL",
    location: "1871 — Merchandise Mart",
    is_virtual: false,
    is_hybrid: true,
    virtual_url: "https://zoom.us/j/example",
    is_featured: false,
    is_sponsored: true,
    sponsor_label: "Desi Founders Fund",
    is_free: false,
    price_from_cents: 2500,
    organizer: { name: "Desi Founders Chicago" },
    view_count: 980,
  },
  {
    id: "e8",
    slug: "virtual-classical-music-concert",
    title: "Virtual Carnatic Music Concert by Vidwan Sri Ramesh",
    description: "Live streamed from Chennai — global watch party.",
    description_long: "A 90-minute live Carnatic vocal concert streamed in HD. Includes live chat and Q&A.",
    starts_at: future(7, 19),
    ends_at: future(7, 21),
    timezone: "America/Chicago",
    cover_image: bizRestaurant,
    gallery: [bizRestaurant],
    category: "cultural",
    tags: ["carnatic", "classical", "virtual"],
    city: "Online",
    state: "IL",
    location: "Online — Zoom",
    is_virtual: true,
    is_hybrid: false,
    virtual_url: "https://zoom.us/j/carnatic-example",
    is_featured: false,
    is_sponsored: false,
    is_free: true,
    organizer: { name: "Chicago Carnatic Society" },
    view_count: 320,
  },
  {
    id: "e9",
    slug: "kids-bollywood-dance-camp",
    title: "Kids Bollywood Dance Summer Camp",
    description: "5-day summer dance camp for kids ages 6–12.",
    description_long: "A fun-filled week of choreography, music, and a final showcase for families on the last day.",
    starts_at: future(20, 9),
    ends_at: future(24, 13),
    timezone: "America/Chicago",
    cover_image: eventBollywood,
    gallery: [eventBollywood],
    category: "family",
    tags: ["kids", "dance", "camp"],
    city: "Naperville",
    state: "IL",
    location: "Naperville Dance Studio",
    is_virtual: false,
    is_hybrid: false,
    is_featured: false,
    is_sponsored: false,
    is_free: false,
    price_from_cents: 15000,
    organizer: { name: "Sapna Dance Academy" },
    view_count: 410,
  },
  {
    id: "e10",
    slug: "navratri-fundraiser-gala",
    title: "Navratri Fundraiser Gala for Children's Education",
    description: "Black-tie gala benefiting underprivileged children in South Asia.",
    description_long: "Cocktails, dinner, silent auction, and a live performance. All proceeds to Pratham USA.",
    starts_at: future(15, 18),
    ends_at: future(15, 23),
    timezone: "America/Chicago",
    cover_image: bizJewelry,
    gallery: [bizJewelry],
    category: "fundraisers",
    tags: ["gala", "fundraiser", "charity"],
    city: "Chicago",
    state: "IL",
    location: "The Drake Hotel",
    is_virtual: false,
    is_hybrid: false,
    is_featured: false,
    is_sponsored: false,
    is_free: false,
    price_from_cents: 25000,
    price_to_cents: 50000,
    organizer: { name: "Pratham USA Chicago Chapter" },
    view_count: 220,
  },
  {
    id: "e11",
    slug: "eid-bazaar-2026",
    title: "Eid Bazaar 2026 — Clothes, Mehendi & Sweets",
    description: "Shop the season's biggest Eid bazaar with 60+ vendors.",
    description_long: "Designer eid collections, mehendi artists, attar stalls, kids zone and live qawwali. Free entry.",
    starts_at: future(9, 12), ends_at: future(9, 21), timezone: "America/Chicago",
    cover_image: bizJewelry, gallery: [bizJewelry, eventDiwali],
    category: "festivals", tags: ["eid", "bazaar", "shopping"],
    city: "Devon", state: "IL", location: "Devon Plaza", address: "2400 W Devon Ave, Chicago, IL",
    is_virtual: false, is_hybrid: false, is_featured: true, is_sponsored: false,
    is_free: true,
    organizer: { name: "Devon Merchants Association" },
    view_count: 1980, business_slug: "devon-plaza",
  },
  {
    id: "e12",
    slug: "pakistani-food-festival",
    title: "Pakistani Food Festival — Karachi to Lahore on a Plate",
    description: "30 chefs. 50 dishes. One legendary weekend.",
    description_long: "From Karachi street food to Lahori BBQ — sample regional Pakistani cuisine from home cooks and pro chefs. Live nihari demos and a chaat throwdown.",
    starts_at: future(14, 12), ends_at: future(15, 22), timezone: "America/Chicago",
    cover_image: bizRestaurant, gallery: [bizRestaurant, dealBiryani],
    category: "food", tags: ["pakistani", "festival", "bbq"],
    city: "Naperville", state: "IL", location: "Naperville Riverwalk",
    is_virtual: false, is_hybrid: false, is_featured: true, is_sponsored: true, sponsor_label: "Shan Foods",
    is_free: false, price_from_cents: 2000, price_to_cents: 5000,
    organizer: { name: "Chicago Pakistani Cultural Center", email: "info@cpcc.org" },
    view_count: 1640,
  },
  {
    id: "e13",
    slug: "community-health-fair-2026",
    title: "Community Health Fair — Free Screenings & Wellness",
    description: "Free BP, diabetes & cholesterol screenings for the South Asian community.",
    description_long: "Partnered with local Desi physicians for free screenings, mental wellness sessions, yoga, and a kids dental booth.",
    starts_at: future(18, 10), ends_at: future(18, 16), timezone: "America/Chicago",
    cover_image: newsCommunity, gallery: [newsCommunity],
    category: "community", tags: ["health", "wellness", "screening"],
    city: "Dallas", state: "TX", location: "Irving Community Center",
    is_virtual: false, is_hybrid: false, is_featured: false, is_sponsored: false,
    is_free: true,
    organizer: { name: "South Asian Health Alliance" },
    view_count: 410,
  },
];

export const EVENT_CATEGORIES: { value: EventCategory; label: string }[] = [
  { value: "community", label: "Community" },

  { value: "religious", label: "Religious" },
  { value: "cultural", label: "Cultural" },
  { value: "food", label: "Food" },
  { value: "business", label: "Business" },
  { value: "networking", label: "Networking" },
  { value: "concerts", label: "Concerts" },
  { value: "festivals", label: "Festivals" },
  { value: "family", label: "Family" },
  { value: "classes", label: "Classes" },
  { value: "fundraisers", label: "Fundraisers" },
];

export const EVENT_LOCATIONS = ["All Locations", "Chicago", "Devon", "Naperville", "Schaumburg", "Dallas"];

export const getMockEvent = (slug: string) => MOCK_EVENTS.find((e) => e.slug === slug);

export const isThisWeekend = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const day = now.getDay();
  const friday = new Date(now);
  friday.setDate(now.getDate() + ((5 - day + 7) % 7));
  friday.setHours(0, 0, 0, 0);
  const sundayEnd = new Date(friday);
  sundayEnd.setDate(friday.getDate() + 3);
  return d >= friday && d < sundayEnd;
};

// Append per-state seed events so every state hub has meaningful content.
import { seedEvents } from "./seedByState";
MOCK_EVENTS.push(...seedEvents);
