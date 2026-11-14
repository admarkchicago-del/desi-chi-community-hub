/**
 * Reusable demo seeder for `classifieds_listings`.
 *
 * Usage (from project root):
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun run scripts/seed-classifieds.ts
 *
 * Optional CLI flags:
 *   --count=30                 total listings to generate (default 24)
 *   --categories=Jobs,Vehicles only seed these categories
 *   --cities=Chicago,Naperville only seed these cities
 *   --min=500 --max=300000     price range in cents (default uses per-category presets)
 *   --wipe                     delete previously seeded demo rows before inserting
 *   --seller=<uuid>            seller_id to attach (default: 00000000-0000-0000-0000-000000000001)
 *
 * The script is idempotent when used with --wipe: it removes any rows that
 * belong to the demo seller before inserting the fresh batch.
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars.");
  process.exit(1);
}

const argv = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const DEMO_SELLER =
  (argv.seller as string) || "00000000-0000-0000-0000-000000000001";
const TOTAL = Number(argv.count ?? 24);
const WIPE = argv.wipe === "true";

type ListingType = "sale" | "rental" | "job" | "service" | "wanted" | "free";
type Condition = "new" | "like_new" | "good" | "fair" | "used" | "for_parts";

interface CategoryDef {
  category: string;
  type: ListingType;
  conditions: (Condition | null)[];
  priceRange: [number, number]; // cents
  subcategories: string[];
  titles: string[];
  /** Pool of placeholder images used to build a consistent gallery per listing. */
  images: string[];
}

const IMG = (id: string) => `https://images.unsplash.com/${id}?w=1200`;

const CATALOG: CategoryDef[] = [
  {
    category: "Furniture", type: "sale",
    conditions: ["new", "like_new", "good", "used"],
    priceRange: [5_000, 120_000],
    subcategories: ["Sofa", "Dining", "Beds", "Storage"],
    titles: ["IKEA sofa set", "Solid wood dining table", "Queen bed with storage", "Bookshelf — oak"],
    images: [
      IMG("photo-1555041469-a586c61ea9bc"),
      IMG("photo-1505693416388-ac5ce068fe85"),
      IMG("photo-1567538096630-e0c55bd6374c"),
      IMG("photo-1493663284031-b7e3aefcae8e"),
    ],
  },
  {
    category: "Vehicles", type: "sale",
    conditions: ["like_new", "good", "fair"],
    priceRange: [500_000, 4_000_000],
    subcategories: ["Sedan", "SUV", "Minivan", "Truck"],
    titles: ["Toyota Camry SE", "Honda Odyssey", "Ford F-150", "Hyundai Tucson"],
    images: [
      IMG("photo-1552519507-da3b142c6e3d"),
      IMG("photo-1503376780353-7e6692767b70"),
      IMG("photo-1492144534655-ae79c964c9d7"),
      IMG("photo-1494976388531-d1058494cdd8"),
    ],
  },
  {
    category: "Rentals", type: "rental",
    conditions: ["new", "good"],
    priceRange: [100_000, 400_000],
    subcategories: ["Apartment", "Commercial", "Office", "House"],
    titles: ["2BR apartment near train", "Restaurant for lease", "Office space 1200 sqft", "3BR townhouse"],
    images: [
      IMG("photo-1502672260266-1c1ef2d93688"),
      IMG("photo-1560448204-e02f11c3d0e2"),
      IMG("photo-1522708323590-d24dbb6b0267"),
      IMG("photo-1493809842364-78817add7ffb"),
    ],
  },
  {
    category: "Jobs", type: "job",
    conditions: [null],
    priceRange: [1500, 4500],
    subcategories: ["Hospitality", "Healthcare", "Driving", "Retail"],
    titles: ["Line cook needed", "Dental receptionist", "Delivery driver", "Cashier — grocery"],
    images: [
      IMG("photo-1556909114-f6e7ad7d3136"),
      IMG("photo-1521737711867-e3b97375f902"),
      IMG("photo-1497032628192-86f99bcd76bc"),
      IMG("photo-1573496359142-b8d87734a5a2"),
    ],
  },
  {
    category: "Electronics", type: "sale",
    conditions: ["new", "like_new", "good"],
    priceRange: [10_000, 150_000],
    subcategories: ["Phones", "TVs", "Computers", "Audio"],
    titles: ["iPhone 14 Pro 256GB", "Samsung 55\" 4K TV", "Gaming PC RTX 3070", "Sony headphones"],
    images: [
      IMG("photo-1592286927505-1def25115481"),
      IMG("photo-1593642632559-0c6d3fc62b89"),
      IMG("photo-1505740420928-5e560c06d30e"),
      IMG("photo-1546054454-aa26e2b734c7"),
    ],
  },
  {
    category: "Services", type: "service",
    conditions: [null],
    priceRange: [800, 25_000],
    subcategories: ["Food", "Finance", "Events", "Home"],
    titles: ["Tiffin service", "CPA tax prep", "Henna for events", "House cleaning"],
    images: [
      IMG("photo-1567337710282-00832b415979"),
      IMG("photo-1528740561666-dc2479dc08ab"),
      IMG("photo-1581578731548-c64695cc6952"),
      IMG("photo-1556909190-eccf4a8bf97a"),
    ],
  },
  {
    category: "Tuition / Classes", type: "service",
    conditions: [null],
    priceRange: [3_000, 15_000],
    subcategories: ["Academic", "Arts", "Music", "Test Prep"],
    titles: ["Math tutoring grades 6-12", "Bharatanatyam classes", "Tabla lessons", "SAT prep"],
    images: [
      IMG("photo-1503676260728-1c00da094a0b"),
      IMG("photo-1427504494785-3a9ca7044f45"),
      IMG("photo-1509062522246-3755977927d7"),
      IMG("photo-1497633762265-9d179a990aa6"),
    ],
  },
];

const CITIES: { city: string; neighborhood: string }[] = [
  { city: "Chicago", neighborhood: "Devon Ave" },
  { city: "Chicago", neighborhood: "West Loop" },
  { city: "Schaumburg", neighborhood: "Woodfield" },
  { city: "Schaumburg", neighborhood: "Meacham" },
  { city: "Naperville", neighborhood: "Downtown" },
  { city: "Naperville", neighborhood: "Route 59" },
  { city: "Lombard", neighborhood: "Yorktown" },
  { city: "Bolingbrook", neighborhood: "Boughton" },
  { city: "Wheeling", neighborhood: "Dundee Rd" },
  { city: "Edison Park", neighborhood: "Northwest Hwy" },
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min: number, max: number) =>
  Math.round(min + Math.random() * (max - min));

const categoryFilter = (argv.categories as string | undefined)?.split(",");
const cityFilter = (argv.cities as string | undefined)?.split(",");
const minOverride = argv.min ? Number(argv.min) : undefined;
const maxOverride = argv.max ? Number(argv.max) : undefined;

const cats = CATALOG.filter((c) => !categoryFilter || categoryFilter.includes(c.category));
const cities = CITIES.filter((c) => !cityFilter || cityFilter.includes(c.city));
if (!cats.length || !cities.length) {
  console.error("No categories/cities matched the filter.");
  process.exit(1);
}

function buildRow(i: number) {
  const cat = cats[i % cats.length];
  const loc = pick(cities);
  const [lo, hi] = [
    minOverride ?? cat.priceRange[0],
    maxOverride ?? cat.priceRange[1],
  ];
  return {
    seller_id: DEMO_SELLER,
    title: pick(cat.titles) + ` — ${loc.neighborhood}`,
    description: `Demo listing in ${loc.city}. Generated by seed script.`,
    price_cents: rand(lo, hi),
    currency: "USD",
    category: cat.category,
    subcategory: pick(cat.subcategories),
    condition: pick(cat.conditions),
    listing_type: cat.type,
    state: "Illinois",
    city: loc.city,
    neighborhood: loc.neighborhood,
    images: (() => {
      const start = i % cat.images.length;
      const count = 3;
      return Array.from({ length: count }, (_, k) => ({ url: cat.images[(start + k) % cat.images.length] }));
    })(),
    tags: [cat.category.toLowerCase(), loc.city.toLowerCase()],
    is_featured: Math.random() < 0.2,
    is_urgent: Math.random() < 0.15,
    is_negotiable: Math.random() < 0.6,
    status: "active",
    contact_phone: "(312) 555-0" + String(100 + i).padStart(3, "0"),
    contact_email: "demo@desiherald.local",
  };
}

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

async function main() {
  if (WIPE) {
    const { error, count } = await sb
      .from("classifieds_listings")
      .delete({ count: "exact" })
      .eq("seller_id", DEMO_SELLER);
    if (error) throw error;
    console.log(`🧹 Removed ${count ?? 0} previous demo rows.`);
  }

  const rows = Array.from({ length: TOTAL }, (_, i) => buildRow(i));
  const { error, data } = await sb.from("classifieds_listings").insert(rows).select("id");
  if (error) throw error;
  console.log(`✅ Inserted ${data?.length ?? 0} demo classifieds across ${cats.length} categories and ${cities.length} cities.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
