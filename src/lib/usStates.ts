// Canonical list of all 50 US states + DC for the DesiHerald ecosystem.
// Used by the unified location picker, per-state landing routes, and section
// filters so every section (Directory, Marketplace, News, Events, Jobs,
// Deals, Videos, Reels) speaks the same geography.

export type UsState = {
  code: string;   // "IL"
  name: string;   // "Illinois"
  slug: string;   // "illinois"
  region: "Northeast" | "Midwest" | "South" | "West";
  /** Major South Asian metro hubs in the state (display only). */
  hubs: string[];
};

export const US_STATES: UsState[] = [
  { code: "AL", name: "Alabama", slug: "alabama", region: "South", hubs: ["Birmingham", "Huntsville"] },
  { code: "AK", name: "Alaska", slug: "alaska", region: "West", hubs: ["Anchorage"] },
  { code: "AZ", name: "Arizona", slug: "arizona", region: "West", hubs: ["Phoenix", "Scottsdale", "Chandler"] },
  { code: "AR", name: "Arkansas", slug: "arkansas", region: "South", hubs: ["Little Rock"] },
  { code: "CA", name: "California", slug: "california", region: "West", hubs: ["Bay Area", "Los Angeles", "San Diego", "Sacramento"] },
  { code: "CO", name: "Colorado", slug: "colorado", region: "West", hubs: ["Denver", "Aurora", "Boulder"] },
  { code: "CT", name: "Connecticut", slug: "connecticut", region: "Northeast", hubs: ["Stamford", "Hartford"] },
  { code: "DE", name: "Delaware", slug: "delaware", region: "South", hubs: ["Wilmington", "Newark"] },
  { code: "DC", name: "District of Columbia", slug: "washington-dc", region: "South", hubs: ["Washington DC"] },
  { code: "FL", name: "Florida", slug: "florida", region: "South", hubs: ["Miami", "Orlando", "Tampa", "Jacksonville"] },
  { code: "GA", name: "Georgia", slug: "georgia", region: "South", hubs: ["Atlanta", "Alpharetta", "Decatur"] },
  { code: "HI", name: "Hawaii", slug: "hawaii", region: "West", hubs: ["Honolulu"] },
  { code: "ID", name: "Idaho", slug: "idaho", region: "West", hubs: ["Boise"] },
  { code: "IL", name: "Illinois", slug: "illinois", region: "Midwest", hubs: ["Chicago", "Naperville", "Schaumburg", "Devon Ave"] },
  { code: "IN", name: "Indiana", slug: "indiana", region: "Midwest", hubs: ["Indianapolis", "Carmel", "Fishers"] },
  { code: "IA", name: "Iowa", slug: "iowa", region: "Midwest", hubs: ["Des Moines"] },
  { code: "KS", name: "Kansas", slug: "kansas", region: "Midwest", hubs: ["Overland Park", "Wichita"] },
  { code: "KY", name: "Kentucky", slug: "kentucky", region: "South", hubs: ["Louisville", "Lexington"] },
  { code: "LA", name: "Louisiana", slug: "louisiana", region: "South", hubs: ["New Orleans", "Baton Rouge"] },
  { code: "ME", name: "Maine", slug: "maine", region: "Northeast", hubs: ["Portland"] },
  { code: "MD", name: "Maryland", slug: "maryland", region: "South", hubs: ["Baltimore", "Rockville", "Silver Spring", "Bethesda"] },
  { code: "MA", name: "Massachusetts", slug: "massachusetts", region: "Northeast", hubs: ["Boston", "Cambridge", "Lowell"] },
  { code: "MI", name: "Michigan", slug: "michigan", region: "Midwest", hubs: ["Detroit", "Troy", "Ann Arbor", "Canton"] },
  { code: "MN", name: "Minnesota", slug: "minnesota", region: "Midwest", hubs: ["Minneapolis", "St. Paul", "Eden Prairie"] },
  { code: "MS", name: "Mississippi", slug: "mississippi", region: "South", hubs: ["Jackson"] },
  { code: "MO", name: "Missouri", slug: "missouri", region: "Midwest", hubs: ["St. Louis", "Kansas City"] },
  { code: "MT", name: "Montana", slug: "montana", region: "West", hubs: ["Billings"] },
  { code: "NE", name: "Nebraska", slug: "nebraska", region: "Midwest", hubs: ["Omaha", "Lincoln"] },
  { code: "NV", name: "Nevada", slug: "nevada", region: "West", hubs: ["Las Vegas", "Henderson", "Reno"] },
  { code: "NH", name: "New Hampshire", slug: "new-hampshire", region: "Northeast", hubs: ["Manchester", "Nashua"] },
  { code: "NJ", name: "New Jersey", slug: "new-jersey", region: "Northeast", hubs: ["Edison", "Jersey City", "Iselin", "Princeton"] },
  { code: "NM", name: "New Mexico", slug: "new-mexico", region: "West", hubs: ["Albuquerque", "Santa Fe"] },
  { code: "NY", name: "New York", slug: "new-york", region: "Northeast", hubs: ["NYC", "Queens", "Long Island", "Albany"] },
  { code: "NC", name: "North Carolina", slug: "north-carolina", region: "South", hubs: ["Charlotte", "Raleigh", "Cary", "Morrisville"] },
  { code: "ND", name: "North Dakota", slug: "north-dakota", region: "Midwest", hubs: ["Fargo"] },
  { code: "OH", name: "Ohio", slug: "ohio", region: "Midwest", hubs: ["Columbus", "Cleveland", "Cincinnati", "Dublin"] },
  { code: "OK", name: "Oklahoma", slug: "oklahoma", region: "South", hubs: ["Oklahoma City", "Tulsa"] },
  { code: "OR", name: "Oregon", slug: "oregon", region: "West", hubs: ["Portland", "Beaverton", "Hillsboro"] },
  { code: "PA", name: "Pennsylvania", slug: "pennsylvania", region: "Northeast", hubs: ["Philadelphia", "Pittsburgh", "King of Prussia"] },
  { code: "RI", name: "Rhode Island", slug: "rhode-island", region: "Northeast", hubs: ["Providence"] },
  { code: "SC", name: "South Carolina", slug: "south-carolina", region: "South", hubs: ["Charleston", "Columbia", "Greenville"] },
  { code: "SD", name: "South Dakota", slug: "south-dakota", region: "Midwest", hubs: ["Sioux Falls"] },
  { code: "TN", name: "Tennessee", slug: "tennessee", region: "South", hubs: ["Nashville", "Memphis", "Knoxville"] },
  { code: "TX", name: "Texas", slug: "texas", region: "South", hubs: ["Houston", "Dallas", "Austin", "Plano", "Irving"] },
  { code: "UT", name: "Utah", slug: "utah", region: "West", hubs: ["Salt Lake City", "Provo"] },
  { code: "VT", name: "Vermont", slug: "vermont", region: "Northeast", hubs: ["Burlington"] },
  { code: "VA", name: "Virginia", slug: "virginia", region: "South", hubs: ["Fairfax", "Herndon", "Ashburn", "Richmond"] },
  { code: "WA", name: "Washington", slug: "washington", region: "West", hubs: ["Seattle", "Bellevue", "Redmond", "Sammamish"] },
  { code: "WV", name: "West Virginia", slug: "west-virginia", region: "South", hubs: ["Charleston"] },
  { code: "WI", name: "Wisconsin", slug: "wisconsin", region: "Midwest", hubs: ["Milwaukee", "Madison"] },
  { code: "WY", name: "Wyoming", slug: "wyoming", region: "West", hubs: ["Cheyenne"] },
];

export const STATES_BY_CODE = new Map(US_STATES.map((s) => [s.code, s]));
export const STATES_BY_SLUG = new Map(US_STATES.map((s) => [s.slug, s]));
export const STATES_BY_NAME = new Map(US_STATES.map((s) => [s.name.toLowerCase(), s]));

export const stateFromSlug = (slug?: string): UsState | undefined =>
  slug ? STATES_BY_SLUG.get(slug.toLowerCase()) : undefined;

export const stateFromCode = (code?: string): UsState | undefined =>
  code ? STATES_BY_CODE.get(code.toUpperCase()) : undefined;

export const stateFromAny = (input?: string): UsState | undefined => {
  if (!input) return undefined;
  return (
    STATES_BY_CODE.get(input.toUpperCase()) ||
    STATES_BY_SLUG.get(input.toLowerCase()) ||
    STATES_BY_NAME.get(input.toLowerCase())
  );
};
