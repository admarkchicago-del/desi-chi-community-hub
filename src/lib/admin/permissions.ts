// Central RBAC matrix for the admin panel.
//
// • Edit `PERMISSIONS` to change what each role can do.
// • Use `canAny(roles, resource, action)` (or the `useAdminPermissions().can` helper
//   for live components) to gate UI and routes. Server-side enforcement still
//   lives in RLS — this matrix only controls what the admin UI exposes.
//
// "Owner" / scoped roles (business_owner, event_organizer, employer, contributor)
// only show buttons; row-level scoping is enforced by Postgres RLS policies.

export type Role =
  | "super_admin"
  | "admin"
  | "editor"
  | "moderator"
  | "sales_admin"
  | "content_manager"
  | "business_owner"
  | "event_organizer"
  | "employer"
  | "contributor"
  | "advertiser"
  | "visitor"
  | "owner"      // legacy
  | "user";      // legacy

export type Resource =
  | "news" | "articles" | "media"
  | "directory" | "events" | "deals" | "jobs" | "marketplace" | "reels"
  | "moderation" | "imports"
  | "crm" | "sponsors" | "packages" | "revenue" | "reports"
  | "users" | "taxonomy" | "locations" | "settings" | "audit";

export type Action =
  | "view" | "create" | "edit" | "publish" | "approve" | "delete" | "export"
  | "manage_payments" | "manage_users" | "manage_settings";

export const ALL_ACTIONS: Action[] = [
  "view", "create", "edit", "publish", "approve", "delete",
  "export", "manage_payments", "manage_users", "manage_settings",
];

export const ALL_RESOURCES: Resource[] = [
  "news", "articles", "media",
  "directory", "events", "deals", "jobs", "marketplace", "reels",
  "moderation", "imports",
  "crm", "sponsors", "packages", "revenue", "reports",
  "users", "taxonomy", "locations", "settings", "audit",
];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
  moderator: "Moderator",
  sales_admin: "Sales Admin",
  content_manager: "Content Manager",
  business_owner: "Business Owner",
  event_organizer: "Event Organizer",
  employer: "Employer",
  contributor: "Contributor",
  advertiser: "Advertiser",
  visitor: "Visitor",
  owner: "Owner (legacy)",
  user: "User (legacy)",
};

export const ROLE_DESCRIPTIONS: Partial<Record<Role, string>> = {
  super_admin: "Full access to everything",
  admin: "Full access to everything",
  editor: "News, articles, media, publishing, taxonomy",
  moderator: "Approvals, reports, spam, user-generated content",
  sales_admin: "CRM, sponsors, packages, pricing, revenue, featured placements",
  content_manager: "Events, deals, jobs, listings, media",
  business_owner: "Manage their own business profile, deals, events, jobs",
  event_organizer: "Manage only their submitted events",
  employer: "Manage only their own job posts",
  contributor: "Submit drafts but cannot publish",
};

const ALL: Action[] = ALL_ACTIONS.slice();
const RW: Action[] = ["view", "create", "edit"];
const RWP: Action[] = ["view", "create", "edit", "publish", "delete", "export"];
const MOD: Action[] = ["view", "edit", "approve", "delete"];
const REV: Action[] = ["view", "create", "edit", "delete", "export", "manage_payments"];

const fullAccess: Partial<Record<Resource, Action[]>> = Object.fromEntries(
  ALL_RESOURCES.map((r) => [r, ALL])
) as Partial<Record<Resource, Action[]>>;

export const PERMISSIONS: Record<Role, Partial<Record<Resource, Action[]>>> = {
  super_admin: fullAccess,
  admin: fullAccess,
  owner: fullAccess, // legacy alias for full access

  editor: {
    news: RWP, articles: RWP, media: RWP,
    taxonomy: ["view", "create", "edit", "delete"],
    directory: ["view"], events: ["view"], deals: ["view"], jobs: ["view"],
    marketplace: ["view"], reels: ["view"],
    reports: ["view", "export"],
  },

  moderator: {
    moderation: MOD,
    news: ["view", "edit"], articles: ["view", "edit"],
    directory: ["view", "edit", "approve"],
    events: ["view", "edit", "approve"],
    deals: ["view", "edit", "approve"],
    jobs: ["view", "edit", "approve"],
    marketplace: ["view", "edit", "approve"],
    reels: ["view", "edit", "approve"],
    reports: ["view", "export"],
    audit: ["view"],
  },

  sales_admin: {
    crm: REV, sponsors: REV, packages: REV, revenue: REV,
    reports: ["view", "export"],
    directory: ["view", "edit"],
    events: ["view", "edit"], deals: ["view", "edit"], jobs: ["view", "edit"],
  },

  content_manager: {
    events: RWP, deals: RWP, jobs: RWP, marketplace: RWP, reels: RWP,
    media: RWP, directory: RWP,
    imports: ["view", "create"],
    reports: ["view", "export"],
    taxonomy: ["view"],
  },

  contributor: {
    news: ["view", "create", "edit"],
    articles: ["view", "create", "edit"],
    media: ["view", "create"],
  },

  business_owner: {
    directory: RW, deals: RW, events: RW, jobs: RW,
  },
  event_organizer: {
    events: RW,
  },
  employer: {
    jobs: RW, crm: ["view"],
  },
  advertiser: {
    sponsors: ["view"], packages: ["view"],
  },
  visitor: {},
  user: {},
};

export const STAFF_ROLES: Role[] = [
  "super_admin", "admin", "editor", "moderator", "sales_admin", "content_manager",
];

export function canRole(role: Role, resource: Resource, action: Action): boolean {
  const grant = PERMISSIONS[role]?.[resource];
  return !!grant && grant.includes(action);
}

export function canAny(roles: Role[] | undefined | null, resource: Resource, action: Action): boolean {
  if (!roles || roles.length === 0) return false;
  return roles.some((r) => canRole(r, resource, action));
}

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}
