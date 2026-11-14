import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import newsCommunity from "@/assets/news-community.jpg";

export type ReelCategory = "Food" | "Events" | "Deals" | "Business" | "Community";
export type ReelStatus = "approved" | "pending" | "rejected";

export interface Business {
  id: string;
  name: string;
  category: string;
  image: string;
  address: string;
  phone: string;
  website: string;
  rating: number;
  hours: string;
  description: string;
}

export interface Deal {
  id: string;
  businessId: string;
  title: string;
  description: string;
  image: string;
  couponCode: string;
  expirationDate: string;
  terms: string;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  location: string;
  ticketPrice: string;
  image: string;
  description: string;
}

export interface User {
  id: string;
  handle: string;
  name: string;
  avatar: string;
}

export type ReelSource = "upload" | "youtube";

export interface Reel {
  id: string;
  videoUrl: string;
  thumbnail: string;
  title: string;
  caption: string;
  category: ReelCategory;
  hashtags: string[];
  location: string;
  businessId?: string;
  dealId?: string;
  eventId?: string;
  isSponsored: boolean;
  likes: number;
  comments: number;
  shares: number;
  status: ReelStatus;
  userId: string;
  featured?: boolean;
  // Source metadata — defaults to "upload" for existing mock rows.
  sourceType?: ReelSource;
  youtubeId?: string;
  embedUrl?: string;
  originalUrl?: string;
}

// Public sample mp4s (Google's gtv-videos) — vertical-friendly placeholders.
const sampleVideos = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
];

export const businesses: Business[] = [
  {
    id: "b1",
    name: "Saffron Indian Kitchen",
    category: "Restaurant · Modern Indian",
    image: bizRestaurant,
    address: "812 W Randolph St, Chicago, IL 60607",
    phone: "(312) 555-0142",
    website: "https://saffronchicago.com",
    rating: 4.8,
    hours: "Mon–Sun · 11:30 AM – 10:30 PM",
    description: "Chef-driven modern Indian cuisine in the heart of West Loop. Known for tandoori scallops and house-made naan.",
  },
  {
    id: "b2",
    name: "Paradise Biryani Pointe",
    category: "Restaurant · Hyderabadi",
    image: dealBiryani,
    address: "2526 W Devon Ave, Chicago, IL 60659",
    phone: "(773) 555-0188",
    website: "https://paradisebiryani.com",
    rating: 4.6,
    hours: "Daily · 11 AM – 11 PM",
    description: "Authentic dum biryani served on banana leaves. A Devon Ave staple for over 15 years.",
  },
  {
    id: "b3",
    name: "Patel Brothers",
    category: "Grocery · South Asian",
    image: bizGrocery,
    address: "1109 E Schaumburg Rd, Schaumburg, IL",
    phone: "(847) 555-0120",
    website: "https://patelbros.com",
    rating: 4.5,
    hours: "Daily · 9 AM – 9 PM",
    description: "Largest South Asian grocery chain — spices, fresh produce, frozen meals, and household essentials.",
  },
  {
    id: "b4",
    name: "Tanishq Naperville",
    category: "Jewelry · Bridal",
    image: bizJewelry,
    address: "504 S Route 59, Naperville, IL",
    phone: "(630) 555-0173",
    website: "https://tanishq.com",
    rating: 4.9,
    hours: "Mon–Sat · 11 AM – 8 PM",
    description: "BIS-hallmarked 22K gold and diamond bridal collections.",
  },
];

export const deals: Deal[] = [
  {
    id: "d1",
    businessId: "b2",
    title: "Buy 1 Get 1 Free Biryani — Tuesdays Only",
    description: "Order any signature dum biryani and get a second one free, every Tuesday.",
    image: dealBiryani,
    couponCode: "DHBOGO",
    expirationDate: "Dec 31, 2026",
    terms: "Dine-in only. Cannot be combined with other offers. One coupon per table.",
  },
  {
    id: "d2",
    businessId: "b1",
    title: "20% Off Entire Bill on Wednesdays",
    description: "Bring the family — 20% off your entire bill every Wednesday night.",
    image: bizRestaurant,
    couponCode: "SAFFRON20",
    expirationDate: "Jan 31, 2027",
    terms: "Excludes alcohol and gratuity. Max discount $50.",
  },
  {
    id: "d3",
    businessId: "b4",
    title: "Diwali Sale — Up to 30% Off Gold Jewelry",
    description: "Celebrate Diwali with our biggest bridal sale of the year.",
    image: bizJewelry,
    couponCode: "DIWALI30",
    expirationDate: "Nov 15, 2026",
    terms: "In-store only. Excludes solitaires and custom orders.",
  },
];

export const events: EventItem[] = [
  {
    id: "e1",
    title: "Chicago Diwali Mela 2026",
    date: "Nov 8, 2026",
    time: "4:00 PM – 11:00 PM",
    venue: "Navy Pier Aon Grand Ballroom",
    location: "600 E Grand Ave, Chicago",
    ticketPrice: "$25",
    image: eventDiwali,
    description: "The largest Diwali celebration in the Midwest — live music, dance, food stalls, and fireworks.",
  },
  {
    id: "e2",
    title: "Bollywood Night: Halloween Edition",
    date: "Oct 31, 2026",
    time: "9:00 PM – 2:00 AM",
    venue: "The Underground",
    location: "56 W Illinois St, River North",
    ticketPrice: "$30",
    image: eventBollywood,
    description: "DJ Rink spinning the biggest Bollywood, Punjabi, and Afrobeat hits. 21+ event.",
  },
];

export const users: User[] = [
  { id: "u1", handle: "@desiherald", name: "DesiHerald", avatar: newsCommunity },
  { id: "u2", handle: "@foodiefiles", name: "Foodie Files", avatar: dealBiryani },
  { id: "u3", handle: "@chefanita", name: "Chef Anita Patel", avatar: bizRestaurant },
  { id: "u4", handle: "@priyareels", name: "Priya Sharma", avatar: newsCommunity },
];

export const reels: Reel[] = [
  {
    id: "r1",
    videoUrl: sampleVideos[0],
    thumbnail: dealBiryani,
    title: "We tried every biryani on Devon Ave",
    caption: "Day 3: Paradise dum biryani — the GOAT 🐐",
    category: "Food",
    hashtags: ["#DevonAve", "#Biryani", "#ChicagoEats"],
    location: "Devon Ave, Chicago",
    businessId: "b2",
    dealId: "d1",
    isSponsored: false,
    likes: 12400,
    comments: 342,
    shares: 89,
    status: "approved",
    userId: "u2",
    featured: true,
  },
  {
    id: "r2",
    videoUrl: sampleVideos[1],
    thumbnail: eventBollywood,
    title: "Inside Chicago's biggest Bollywood night",
    caption: "POV: you walked into The Underground last Saturday 🔥",
    category: "Events",
    hashtags: ["#Bollywood", "#RiverNorth", "#NightOut"],
    location: "River North, Chicago",
    eventId: "e2",
    isSponsored: true,
    likes: 8920,
    comments: 211,
    shares: 156,
    status: "approved",
    userId: "u1",
  },
  {
    id: "r3",
    videoUrl: sampleVideos[2],
    thumbnail: bizRestaurant,
    title: "Chef Anita's secret tandoori scallops",
    caption: "Behind the scenes at Saffron Kitchen ✨",
    category: "Food",
    hashtags: ["#SaffronKitchen", "#WestLoop", "#FineDining"],
    location: "West Loop, Chicago",
    businessId: "b1",
    dealId: "d2",
    isSponsored: false,
    likes: 5430,
    comments: 98,
    shares: 41,
    status: "approved",
    userId: "u3",
  },
  {
    id: "r4",
    videoUrl: sampleVideos[3],
    thumbnail: eventDiwali,
    title: "Diwali Mela 2026 is going to be EPIC",
    caption: "Tickets selling fast — link below 🎆",
    category: "Events",
    hashtags: ["#Diwali", "#NavyPier", "#Chicago"],
    location: "Navy Pier, Chicago",
    eventId: "e1",
    isSponsored: false,
    likes: 15200,
    comments: 487,
    shares: 320,
    status: "approved",
    userId: "u1",
    featured: true,
  },
  {
    id: "r5",
    videoUrl: sampleVideos[4],
    thumbnail: bizJewelry,
    title: "30% off bridal gold this Diwali",
    caption: "My wedding set haul from Tanishq Naperville 💍",
    category: "Deals",
    hashtags: ["#Diwali", "#Bridal", "#Naperville"],
    location: "Naperville, IL",
    businessId: "b4",
    dealId: "d3",
    isSponsored: true,
    likes: 3210,
    comments: 76,
    shares: 22,
    status: "approved",
    userId: "u4",
  },
  {
    id: "r6",
    videoUrl: sampleVideos[5],
    thumbnail: newsCommunity,
    title: "Meet the women rebuilding Devon Ave",
    caption: "A new generation, a new Devon 💜",
    category: "Community",
    hashtags: ["#Community", "#DevonAve", "#Women"],
    location: "Devon Ave, Chicago",
    isSponsored: false,
    likes: 2870,
    comments: 134,
    shares: 67,
    status: "approved",
    userId: "u1",
  },
];

export const pendingReels: Reel[] = [
  {
    id: "p1",
    videoUrl: sampleVideos[0],
    thumbnail: bizGrocery,
    title: "$10 off $50 at Patel Brothers",
    caption: "Stocking up for Diwali — my full shopping list 🛒",
    category: "Deals",
    hashtags: ["#PatelBrothers", "#Groceries"],
    location: "Schaumburg, IL",
    businessId: "b3",
    isSponsored: false,
    likes: 0,
    comments: 0,
    shares: 0,
    status: "pending",
    userId: "u4",
  },
  {
    id: "p2",
    videoUrl: sampleVideos[2],
    thumbnail: bizRestaurant,
    title: "New menu tasting at Saffron",
    caption: "Chef Anita's winter menu preview 🍷",
    category: "Food",
    hashtags: ["#NewMenu", "#WestLoop"],
    location: "West Loop, Chicago",
    businessId: "b1",
    isSponsored: true,
    likes: 0,
    comments: 0,
    shares: 0,
    status: "pending",
    userId: "u3",
  },
];

export const getBusiness = (id?: string) => businesses.find((b) => b.id === id);
export const getDeal = (id?: string) => deals.find((d) => d.id === id);
export const getEvent = (id?: string) => events.find((e) => e.id === id);
export const getUser = (id?: string) => users.find((u) => u.id === id);

// Append per-state seed reels so every state hub has meaningful content.
import { seedReels } from "./seedByState";
reels.push(...seedReels);
