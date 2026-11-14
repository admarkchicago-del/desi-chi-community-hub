/**
 * Jobs taxonomy + shared view models.
 * NOTE: this file intentionally contains NO job records. All job data comes
 * from the database via `src/lib/jobs/api.ts` (jobs_search / jobs_public_detail).
 */

export type ScreenerQuestion = {
  id: string;
  label: string;
  kind: "yes_no" | "short_text" | "number" | "single_choice";
  required?: boolean;
  options?: string[];
  knockout?: { expected: string };
};

/** View model shared by job cards and detail views. Populated from the database. */
export type JobModel = {
  id: string;
  slug: string;
  title: string;
  company: string;
  companySlug?: string;
  businessSlug?: string;
  logo?: string;
  category: string;
  categoryLabel: string;
  type: "full_time" | "part_time" | "contract" | "temp" | "internship";
  workMode: "onsite" | "remote" | "hybrid";
  experience: "entry" | "mid" | "senior" | "manager" | "executive";
  schedule?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryPeriod?: "hour" | "year" | "month";
  city: string;
  state: string;
  location: string;
  languages: string[];
  visaFriendly?: boolean;
  halalEmployer?: boolean;
  urgent?: boolean;
  isFeatured?: boolean;
  isSponsored?: boolean;
  description: string;
  responsibilities: string[];
  qualifications: string[];
  benefits: string[];
  applicationMethod: "easy_apply" | "external" | "email" | "phone";
  applicationTarget?: string;
  postedAt: string;
  tags: string[];
  screenerQuestions?: ScreenerQuestion[];
};

/** Backwards-compatible alias used across older Jobs components. */
export type MockJob = JobModel;

export const JOB_CATEGORIES = [
  { slug: "restaurant-food", name: "Restaurant & Food", icon: "UtensilsCrossed" },
  { slug: "retail-grocery", name: "Retail & Grocery", icon: "ShoppingBag" },
  { slug: "healthcare", name: "Healthcare & Clinics", icon: "Stethoscope" },
  { slug: "pharmacy", name: "Pharmacy", icon: "Pill" },
  { slug: "it-web", name: "IT & Web", icon: "Code" },
  { slug: "accounting-finance", name: "Accounting & Finance", icon: "Calculator" },
  { slug: "real-estate", name: "Real Estate", icon: "Home" },
  { slug: "trucking-delivery", name: "Trucking & Delivery", icon: "Truck" },
  { slug: "beauty-salon", name: "Beauty & Salon", icon: "Scissors" },
  { slug: "education-tutoring", name: "Education & Tutoring", icon: "GraduationCap" },
  { slug: "community-nonprofit", name: "Community & Nonprofit", icon: "HeartHandshake" },
  { slug: "events-entertainment", name: "Events & Entertainment", icon: "PartyPopper" },
  { slug: "office-admin", name: "Office / Admin", icon: "Briefcase" },
  { slug: "sales-marketing", name: "Sales & Marketing", icon: "Megaphone" },
];

export const categoryLabel = (slug?: string | null) =>
  JOB_CATEGORIES.find((c) => c.slug === slug)?.name ?? "General";
