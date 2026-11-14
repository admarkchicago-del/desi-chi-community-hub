import heroChicago from "@/assets/hero-chicago.jpg";
import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import newsCommunity from "@/assets/news-community.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";

export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "list"; items: string[] }
  | { type: "quote"; text: string; cite?: string }
  | { type: "image"; src: string; caption?: string; credit?: string };

export type NewsArticle = {
  slug: string;
  category: string; // url-safe slug
  categoryLabel: string;
  title: string;
  subheadline: string;
  excerpt: string;
  author: string;
  authorBio: string;
  authorAvatar?: string;
  publishedAt: string; // ISO
  updatedAt: string;
  readingMinutes: number;
  city: string;
  state: string;
  country: string;
  hero: { src: string; caption?: string; credit?: string };
  tags: string[];
  related: {
    directoryCategories?: string[];
    eventTags?: string[];
    jobTags?: string[];
    marketplaceTags?: string[];
    classifiedTags?: string[];
    videoTags?: string[];
  };
  body: ArticleBlock[];
};

export const articles: NewsArticle[] = [
  {
    slug: "devon-avenue-isnt-what-it-used-to-be",
    category: "community",
    categoryLabel: "Community",
    title: "Devon Avenue Isn't What It Used to Be—And That's the Point",
    subheadline:
      "Chicago's iconic South Asian strip isn't declining. It's transitioning—and the businesses that adapt will define what comes next.",
    excerpt:
      "For years, Devon Avenue has been wrapped in nostalgia. The truth is simpler—and harder to accept: Devon isn't declining. It's transitioning.",
    author: "DesiHerald Staff",
    authorBio:
      "DesiHerald's editorial desk covers community, business, and culture across Chicagoland's South Asian neighborhoods.",
    publishedAt: "2026-04-21T13:30:00Z",
    updatedAt: "2026-04-22T09:15:00Z",
    readingMinutes: 6,
    city: "Chicago",
    state: "Illinois",
    country: "USA",
    hero: {
      src: heroChicago,
      caption: "Devon Avenue's storefronts on a Saturday afternoon.",
      credit: "Photo: DesiHerald",
    },
    tags: ["Devon Avenue", "Chicago", "Small Business", "Community"],
    related: {
      directoryCategories: ["Restaurants", "Grocery", "Jewelry"],
      eventTags: ["Devon", "Community"],
      jobTags: ["Retail", "Hospitality"],
      marketplaceTags: ["Local", "Chicago"],
      classifiedTags: ["Chicago"],
      videoTags: ["Devon"],
    },
    body: [
      { type: "p", text: "For years, Devon Avenue has been wrapped in nostalgia. Ask anyone and you'll hear the same line: \"It's not what it used to be.\"" },
      { type: "p", text: "That's not an observation. That's resistance to change. The truth is simpler—and harder to accept: Devon isn't declining. It's transitioning. And a lot of people aren't keeping up." },
      { type: "h2", text: "The Comfort of the Past Is Killing the Present" },
      { type: "p", text: "There's a certain pride in legacy. Shops that have been around for 20, 30, even 40 years. Families who built something from nothing. But pride has quietly turned into complacency." },
      { type: "list", items: [
        "Faded signage that hasn't been updated in decades",
        "Storefronts that don't communicate anything beyond \"we exist\"",
        "Businesses that rely entirely on memory—\"people know us\"",
      ]},
      { type: "quote", text: "Memory doesn't bring in new customers. Visibility does." },
      { type: "h2", text: "The New Customer Doesn't Think Like You" },
      { type: "p", text: "The younger audience walking Devon isn't comparing it to 1998. They're comparing it to everything else they see daily—SoHo cafés, TikTok food spots, clean Shopify stores, seamless ordering experiences." },
      { type: "list", items: [
        "How a place looks before they even step inside",
        "Whether it shows up on Google, Instagram, or maps",
        "If ordering is easy, fast, and frictionless",
        "Whether it feels worth sharing",
      ]},
      { type: "h2", text: "What's Actually Working Right Now" },
      { type: "p", text: "Not everything on Devon is stuck. The businesses gaining attention are doing a few things differently: clean intentional branding, consistent presence on Instagram and Google, and visual storytelling that makes people want to visit." },
      { type: "image", src: bizRestaurant, caption: "A modernized Devon restaurant blends heritage cooking with a refreshed dining room.", credit: "Photo: DesiHerald" },
      { type: "h2", text: "This Isn't About Losing Culture" },
      { type: "p", text: "Culture isn't in outdated fonts or dusty displays. It's in the food, the people, the stories, the experience. You don't preserve culture by freezing it—you preserve it by making sure it survives in the present." },
      { type: "h2", text: "The Question No One Wants to Answer" },
      { type: "p", text: "Are Devon's legacy businesses evolving—or slowly becoming irrelevant? Devon Avenue doesn't need to go back to what it was. It needs to decide what it's becoming." },
    ],
  },
  {
    slug: "mayor-zohran-mamdani-meets-barack-obama",
    category: "politics",
    categoryLabel: "Politics",
    title:
      "From the Bronx to the National Stage: Mayor Zohran Mamdani Meets Barack Obama at Childcare Center",
    subheadline:
      "The first face-to-face between the 44th president and New York's 34-year-old mayor mixed preschool storytime with serious questions about the future of the Democratic Party.",
    excerpt:
      "In a meeting that blended high-stakes politics with 'The Wheels on the Bus,' Mayor Mamdani joined Barack Obama at a Pre-K center in the Bronx.",
    author: "National Political Desk",
    authorBio: "DesiHerald's National Political Desk reports on South Asian leaders shaping policy in the US.",
    publishedAt: "2026-04-18T21:45:00Z",
    updatedAt: "2026-04-21T13:30:00Z",
    readingMinutes: 5,
    city: "New York City",
    state: "New York",
    country: "USA",
    hero: {
      src: newsCommunity,
      caption: "Mayor Mamdani and former President Obama at Learning Through Play Pre-K.",
      credit: "Photo: Mayor's Office",
    },
    tags: ["Politics", "Mamdani", "Obama", "Democratic Party", "NYC"],
    related: {
      directoryCategories: ["Community Organizations", "Nonprofits"],
      eventTags: ["Civic", "Town Hall"],
      jobTags: ["Public Policy", "Nonprofit"],
      videoTags: ["Politics"],
    },
    body: [
      { type: "p", text: "NEW YORK CITY — In a meeting that blended high-stakes politics with 'The Wheels on the Bus,' New York City Mayor Zohran Mamdani joined former President Barack Obama on Saturday at the Learning Through Play Pre-K center in the Bronx." },
      { type: "p", text: "The encounter marked the first face-to-face meeting between the 44th president and the 34-year-old democratic socialist mayor, who recently hit his 100th day in office." },
      { type: "h2", text: "Governing vs. Running" },
      { type: "p", text: "According to sources familiar with their history, the groundwork for this meeting was laid during a phone call before Mamdani's election in November. Obama reportedly cautioned that critics would be 'waiting to pounce' if his progressive agenda faltered." },
      { type: "quote", text: "The world is watching to see if a democratic socialist can effectively manage America's largest city.", cite: "Senior advisor familiar with the call" },
      { type: "h2", text: "Why It Matters for the Diaspora" },
      { type: "p", text: "Mamdani is the first South Asian and first Muslim mayor of New York City. His meeting with Obama signals national-level acknowledgment of a generational shift inside the party—one that South Asian organizers across the country have been pushing for years." },
    ],
  },
  {
    slug: "michigan-democrat-jd-vance-remarks-uproar",
    category: "politics",
    categoryLabel: "Politics",
    title:
      "Uproar After Michigan Democrat's 'Crude' Remarks Targeting JD Vance's Family and Heritage",
    subheadline:
      "A firestorm has erupted in Michigan after a Democratic official's comments about Vice President JD Vance's wife Usha and her Indian heritage.",
    excerpt:
      "A firestorm has erupted in Michigan after a Democratic official made remarks widely condemned as crude and racist.",
    author: "National Politics Desk",
    authorBio: "Coverage of US politics with a focus on South Asian American voices.",
    publishedAt: "2026-04-18T15:00:00Z",
    updatedAt: "2026-04-21T13:30:00Z",
    readingMinutes: 4,
    city: "Lansing",
    state: "Michigan",
    country: "USA",
    hero: {
      src: eventBollywood,
      caption: "Capitol steps in Lansing, Michigan.",
      credit: "Photo: AP",
    },
    tags: ["Politics", "JD Vance", "Usha Vance", "Michigan"],
    related: {
      directoryCategories: ["Community Organizations"],
      eventTags: ["Civic"],
      videoTags: ["Politics"],
    },
    body: [
      { type: "p", text: "LANSING, MI — A firestorm has erupted in Michigan after a Democratic official made remarks targeting Vice President JD Vance's wife Usha and her Indian-American heritage." },
      { type: "p", text: "Community leaders across party lines have condemned the statements, with several Indian American organizations calling for an immediate apology and resignation." },
      { type: "h2", text: "Reaction from the Community" },
      { type: "list", items: [
        "South Asian advocacy groups demanded a public apology",
        "Michigan Democratic Party launched an internal review",
        "National figures from both parties weighed in within hours",
      ]},
    ],
  },
  {
    slug: "indian-origin-truck-driver-canada-crash",
    category: "world",
    categoryLabel: "World",
    title:
      "Distracted Driving Tragedy: Indian-Origin Truck Driver Pleads Guilty in Fatal Canada Crash",
    subheadline:
      "The Brampton case has reopened a national conversation in Canada about distracted driving and trucking-industry safety standards.",
    excerpt:
      "A devastating case of distracted driving has reached a guilty plea after months of legal proceedings.",
    author: "International Crime Desk",
    authorBio: "International desk covering legal and public-safety stories affecting the diaspora.",
    publishedAt: "2026-04-18T12:00:00Z",
    updatedAt: "2026-04-21T13:30:00Z",
    readingMinutes: 5,
    city: "Brampton",
    state: "Ontario",
    country: "Canada",
    hero: {
      src: bizGrocery,
      caption: "Ontario highway near the site of the crash.",
      credit: "Photo: Reuters",
    },
    tags: ["Canada", "Trucking", "Safety", "Brampton"],
    related: {
      directoryCategories: ["Legal", "Insurance"],
      jobTags: ["Trucking", "Logistics"],
    },
    body: [
      { type: "p", text: "BRAMPTON, ONTARIO — A devastating case of distracted driving has reached a guilty plea this week, after months of legal proceedings that drew attention from across the South Asian diaspora in Canada." },
      { type: "h2", text: "What Happened" },
      { type: "p", text: "Investigators determined the driver was using a mobile device at the time of impact. The crash killed two and seriously injured a third." },
      { type: "quote", text: "Every distracted second behind a wheel is a decision—and decisions have consequences.", cite: "Ontario Provincial Police statement" },
    ],
  },
  {
    slug: "9-years-4-denials-us-tourist-visa-struggle",
    category: "immigration",
    categoryLabel: "Immigration",
    title:
      "9 Years, 4 Denials: The Heartbreaking Struggle of One Family to Secure a US Tourist Visa",
    subheadline:
      "A viral Reddit post from a Chicago resident has reignited debate over consular discretion and how families are separated by visa decisions.",
    excerpt:
      "A viral story shared on Reddit has reignited a heated debate about the realities of the US tourist visa process.",
    author: "Global News Desk",
    authorBio: "Reporting on immigration policy and family-separation stories.",
    publishedAt: "2026-04-19T11:00:00Z",
    updatedAt: "2026-04-21T13:30:00Z",
    readingMinutes: 6,
    city: "Chicago",
    state: "Illinois",
    country: "USA",
    hero: {
      src: bizJewelry,
      caption: "A family photo album left open on a table.",
      credit: "Photo: DesiHerald",
    },
    tags: ["Immigration", "Visa", "B1/B2", "Family"],
    related: {
      directoryCategories: ["Immigration Attorneys", "Legal"],
      eventTags: ["Immigration Workshop"],
      jobTags: ["Legal"],
      videoTags: ["Immigration"],
    },
    body: [
      { type: "p", text: "CHICAGO — A viral story shared on Reddit has reignited a heated debate about the realities of the US tourist visa process for families from India." },
      { type: "h2", text: "Four Denials, No Explanation" },
      { type: "p", text: "The family has been denied four times over nine years, with the consular officer citing Section 214(b) each time—the same boilerplate that hundreds of thousands of applicants receive annually." },
      { type: "list", items: [
        "First denial: 2017, applicant in their early 20s",
        "Second denial: 2020, after a pandemic-era reapplication",
        "Third denial: 2023, with updated financial documents",
        "Fourth denial: 2026, with a US citizen sponsor letter",
      ]},
    ],
  },
  {
    slug: "meenu-batra-ice-detention-interpreters",
    category: "community",
    categoryLabel: "Community",
    title:
      "Hindi, Punjabi & Urdu Interpreter Detained by ICE: Democrats Condemn Detention of Indian-Origin Meenu Batra After 35 Years in the US",
    subheadline:
      "Meenu Batra, a 53-year-old court interpreter, was detained despite three decades of service to immigrant communities.",
    excerpt:
      "The case of Meenu Batra has united community leaders, attorneys, and lawmakers demanding answers about her detention.",
    author: "Staff Writer, Chicago",
    authorBio: "Staff reporter covering immigrant rights in Chicagoland.",
    publishedAt: "2026-04-17T18:30:00Z",
    updatedAt: "2026-04-21T13:30:00Z",
    readingMinutes: 7,
    city: "Chicago",
    state: "Illinois",
    country: "USA",
    hero: {
      src: dealBiryani,
      caption: "Supporters rally outside a federal facility in downtown Chicago.",
      credit: "Photo: DesiHerald",
    },
    tags: ["Immigration", "ICE", "Chicago", "Civil Rights"],
    related: {
      directoryCategories: ["Immigration Attorneys", "Community Organizations"],
      eventTags: ["Civic", "Rally"],
      jobTags: ["Interpreter", "Legal"],
      videoTags: ["Immigration"],
    },
    body: [
      { type: "p", text: "Meenu Batra, a 53-year-old court interpreter who has lived in the United States for 35 years, was detained by Immigration and Customs Enforcement (ICE) this month, in a case that has stunned advocates across Illinois." },
      { type: "h2", text: "A Voice for Three Languages" },
      { type: "p", text: "Batra has interpreted Hindi, Punjabi, and Urdu for federal and state courts in the Chicago area for nearly two decades, often working pro bono for asylum seekers." },
      { type: "quote", text: "She has spent her career making sure other people get a fair hearing. Now she needs one of her own.", cite: "Community attorney" },
    ],
  },
];

export const getArticleBySlug = (slug: string) =>
  articles.find((a) => a.slug === slug);

export const getRelatedArticles = (slug: string, category?: string, limit = 6) => {
  const others = articles.filter((a) => a.slug !== slug);
  const sameCat = category ? others.filter((a) => a.category === category) : [];
  const merged = [...sameCat, ...others.filter((a) => !sameCat.includes(a))];
  return merged.slice(0, limit);
};

export const articleHref = (a: Pick<NewsArticle, "category" | "slug">) =>
  `/news/${a.category}/${a.slug}`;

// Append per-state seed news so every state hub has meaningful content.
import { seedNews } from "./seedByState";
articles.push(...seedNews);
