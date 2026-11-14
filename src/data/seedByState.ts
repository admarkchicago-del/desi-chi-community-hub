/**
 * Per-state deterministic seed data so every state hub (e.g.
 * /locations/state/texas) and every section page filtered by ?state=<CC>
 * has meaningful content even before real listings arrive.
 *
 * - Deterministic (seeded by state code) so output is stable across renders.
 * - Reuses existing brand assets and category catalogs.
 * - Items are appended to the existing MOCK_* arrays in each section's mock
 *   data file via the all-states aggregator (see ./allStatesSeed.ts).
 */
import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import newsCommunity from "@/assets/news-community.jpg";

import { US_STATES, type UsState } from "@/lib/usStates";
import type { MockEvent, EventCategory } from "./eventsMockData";
import type { MockJob } from "./jobsTaxonomy";
import type { NewsArticle } from "./newsArticles";
import type { Reel } from "./reelsMockData";

// ---------- deterministic RNG ----------
const hash = (s: string) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- pools ----------
const FOOD_IMGS = [dealBiryani, bizRestaurant];
const EVENT_IMGS = [eventDiwali, eventBollywood, newsCommunity];
const BIZ_IMGS = [bizRestaurant, bizGrocery, bizJewelry];

const EVENT_TEMPLATES: { cat: EventCategory; title: string; tags: string[]; img: string }[] = [
  { cat: "festivals", title: "Diwali Mela", tags: ["diwali", "family", "fireworks"], img: eventDiwali },
  { cat: "concerts",  title: "Bollywood Night", tags: ["bollywood", "dj", "nightlife"], img: eventBollywood },
  { cat: "religious", title: "Navratri Garba Nights", tags: ["garba", "dandiya", "navratri"], img: eventDiwali },
  { cat: "food",      title: "South Asian Food Festival", tags: ["food", "street-food"], img: dealBiryani },
  { cat: "cultural",  title: "Independence Day Cultural Show", tags: ["india-day", "culture"], img: newsCommunity },
  { cat: "family",    title: "Family Picnic & Cricket Day", tags: ["family", "cricket", "outdoor"], img: newsCommunity },
];

const JOB_TEMPLATES: Array<Pick<MockJob,
  "title" | "company" | "category" | "categoryLabel" | "type" | "workMode" | "experience"
> & { salaryMin: number; salaryMax: number; tags: string[] }> = [
  { title: "Restaurant Manager",   company: "Bombay Chowk",        category: "restaurant-food",     categoryLabel: "Restaurant & Food",     type: "full_time", workMode: "onsite", experience: "manager", salaryMin: 55000, salaryMax: 70000, tags: ["urgent", "halal"] },
  { title: "Grocery Cashier",      company: "Patel Brothers",      category: "retail-grocery",      categoryLabel: "Retail & Grocery",      type: "part_time", workMode: "onsite", experience: "entry",   salaryMin: 16,    salaryMax: 19,    tags: ["student-friendly"] },
  { title: "Medical Receptionist", company: "Patel Family Clinic", category: "healthcare",          categoryLabel: "Healthcare & Clinics",  type: "full_time", workMode: "onsite", experience: "entry",   salaryMin: 18,    salaryMax: 23,    tags: ["bilingual"] },
  { title: "Pharmacy Technician",  company: "Apna Pharmacy",       category: "pharmacy",            categoryLabel: "Pharmacy",              type: "full_time", workMode: "onsite", experience: "mid",     salaryMin: 21,    salaryMax: 27,    tags: [] },
  { title: "Software Engineer",    company: "Desi Tech Group",     category: "it-web",              categoryLabel: "IT & Web",              type: "full_time", workMode: "hybrid", experience: "mid",     salaryMin: 95000, salaryMax: 135000, tags: ["visa-friendly"] },
  { title: "Staff Accountant",     company: "Sharma & Associates", category: "accounting-finance",  categoryLabel: "Accounting & Finance",  type: "full_time", workMode: "hybrid", experience: "mid",     salaryMin: 60000, salaryMax: 78000, tags: ["visa-friendly"] },
  { title: "Delivery Driver",      company: "Desi Express",        category: "trucking-delivery",   categoryLabel: "Trucking & Delivery",   type: "full_time", workMode: "onsite", experience: "entry",   salaryMin: 22,    salaryMax: 28,    tags: ["urgent"] },
  { title: "K-12 Tutor",           company: "Desi Tutors",         category: "education-tutoring",  categoryLabel: "Education & Tutoring",  type: "part_time", workMode: "hybrid", experience: "mid",     salaryMin: 25,    salaryMax: 45,    tags: [] },
];

// A handful of real, embeddable YouTube IDs (reused across states).


const NEWS_TEMPLATES = [
  { title: "Community Spotlight", category: "community",  categoryLabel: "Community" },
  { title: "Small Business Wins", category: "business",   categoryLabel: "Business" },
  { title: "Cultural Calendar Heats Up", category: "culture", categoryLabel: "Culture" },
];

const REEL_TEMPLATES: { title: string; caption: string; category: Reel["category"]; tag: string }[] = [
  { title: "Biryani crawl",       caption: "POV: chasing dum biryani all weekend 🍛", category: "Food",      tag: "Biryani" },
  { title: "Garba night recap",   caption: "Last night was unreal ✨",                category: "Events",    tag: "Garba" },
  { title: "Best grocery aisles", caption: "Stocking the pantry, desi style 🛒",      category: "Business",  tag: "Grocery" },
];

const SAMPLE_MP4 = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

// ---------- helpers ----------
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const future = (days: number, hour = 18) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const dayAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

const inDays = (n: number) => new Date(Date.now() + n * 86400_000).toISOString();

const hubsFor = (state: UsState): string[] =>
  state.hubs.length > 0 ? state.hubs : [`${state.name} Metro`];

// ---------- per-state generator ----------
export interface StateSeed {
  events: MockEvent[];
  jobs: MockJob[];
  news: NewsArticle[];
  reels: Reel[];
}

export function generateStateSeed(state: UsState): StateSeed {
  const rnd = mulberry32(hash(state.code));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const hubs = hubsFor(state);
  const primaryHub = hubs[0];

  // ---- Events (4) ----
  const events: MockEvent[] = EVENT_TEMPLATES.slice(0, 4).map((t, i) => {
    const city = hubs[i % hubs.length];
    const offset = 5 + i * 4 + Math.floor(rnd() * 5);
    return {
      id: `seed-evt-${state.code}-${i}`,
      slug: `${slugify(t.title)}-${state.slug}-${i}`,
      title: `${t.title} — ${city}`,
      description: `${t.title} bringing the South Asian community together in ${city}.`,
      description_long: `Join us for ${t.title} in ${city}, ${state.name}. Food vendors, live performances, kids zone and community stalls. Family-friendly.`,
      starts_at: future(offset, 17),
      ends_at: future(offset, 23),
      timezone: "America/Chicago",
      cover_image: t.img,
      gallery: EVENT_IMGS,
      category: t.cat,
      tags: [...t.tags, state.code.toLowerCase()],
      city,
      state: state.code,
      location: `${city} Community Center`,
      address: `${city}, ${state.name}`,
      is_virtual: false,
      is_hybrid: false,
      is_featured: i === 0,
      is_sponsored: false,
      is_free: t.cat !== "concerts",
      price_from_cents: t.cat === "concerts" ? 2500 : undefined,
      price_to_cents: t.cat === "concerts" ? 9500 : undefined,
      organizer: { name: `DesiHerald ${state.name}` },
      view_count: Math.floor(rnd() * 4000) + 200,
    };
  });

  // ---- Jobs (5) ----
  const jobs: MockJob[] = JOB_TEMPLATES.slice(0, 5).map((t, i) => {
    const city = hubs[i % hubs.length];
    return {
      id: `seed-job-${state.code}-${i}`,
      slug: `${slugify(t.title)}-${state.slug}-${i}`,
      title: t.title,
      company: t.company,
      category: t.category,
      categoryLabel: t.categoryLabel,
      type: t.type,
      workMode: t.workMode,
      experience: t.experience,
      salaryMin: t.salaryMin,
      salaryMax: t.salaryMax,
      salaryPeriod: t.salaryMin < 1000 ? "hour" : "year",
      city,
      state: state.code,
      location: `${city}, ${state.code}`,
      languages: ["English", "Hindi"],
      isFeatured: i === 0,
      description: `${t.title} role with ${t.company} in ${city}, ${state.name}. Community-friendly workplace.`,
      responsibilities: ["Deliver excellent service", "Work with a diverse team", "Maintain quality standards"],
      qualifications: ["Reliable", "Customer-focused", "Communication skills"],
      benefits: ["Competitive pay", "Flexible scheduling"],
      applicationMethod: "easy_apply",
      postedAt: dayAgo(i + 1),
      tags: [...t.tags, state.code.toLowerCase()],
    };
  });

  // ---- News (3) ----
  const news: NewsArticle[] = NEWS_TEMPLATES.map((t, i) => ({
    slug: `${slugify(t.title)}-${state.slug}-${i}`,
    category: t.category,
    categoryLabel: t.categoryLabel,
    title: `${t.title}: ${primaryHub}, ${state.name}`,
    subheadline: `A look at how the South Asian community is shaping ${primaryHub}.`,
    excerpt: `Stories, voices and milestones from ${primaryHub}, ${state.name}.`,
    author: "DesiHerald Staff",
    authorBio: "DesiHerald's editorial desk covers community, business, and culture.",
    publishedAt: dayAgo(i * 3 + 1),
    updatedAt: dayAgo(i * 3),
    readingMinutes: 4,
    city: primaryHub,
    state: state.name,
    country: "USA",
    hero: { src: i === 0 ? newsCommunity : pick(BIZ_IMGS), caption: `${primaryHub}, ${state.name}.` },
    tags: [primaryHub, state.name, t.categoryLabel],
    related: {},
    body: [
      { type: "p", text: `In ${primaryHub}, ${state.name}, the South Asian community continues to grow — bringing new restaurants, festivals, and small businesses to the area.` },
      { type: "p", text: `DesiHerald is tracking the trends and the people driving them. Have a tip from ${state.name}? Send it to our newsroom.` },
    ],
  }));

  // ---- Reels (3) ----
  const reels: Reel[] = REEL_TEMPLATES.map((t, i) => ({
    id: `seed-reel-${state.code}-${i}`,
    videoUrl: SAMPLE_MP4,
    thumbnail: i === 0 ? dealBiryani : i === 1 ? eventBollywood : bizGrocery,
    title: `${t.title} — ${primaryHub}`,
    caption: t.caption,
    category: t.category,
    hashtags: [`#${state.code}`, `#${t.tag}`, `#DesiHerald`],
    location: `${primaryHub}, ${state.code}`,
    isSponsored: false,
    likes: Math.floor(rnd() * 8000) + 100,
    comments: Math.floor(rnd() * 200),
    shares: Math.floor(rnd() * 100),
    status: "approved",
    userId: "u1",
  }));

  return { events, jobs, news, reels };
}

// ---------- aggregator ----------
const all: StateSeed = US_STATES.reduce<StateSeed>(
  (acc, s) => {
    const seed = generateStateSeed(s);
    acc.events.push(...seed.events);
    acc.jobs.push(...seed.jobs);
    acc.news.push(...seed.news);
    acc.reels.push(...seed.reels);
    return acc;
  },
  { events: [], jobs: [], news: [], reels: [] },
);

export const seedEvents = all.events;
export const seedJobs = all.jobs;
export const seedNews = all.news;
export const seedReels = all.reels;
