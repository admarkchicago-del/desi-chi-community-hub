// D3 — Business claim verification & ownership operations.
// Single source of truth for the claim lifecycle shared by the public claim
// dialog, the owner portal and the admin claim queue.

import { supabase } from "@/integrations/supabase/client";

export const CLAIM_STATUSES = [
  "pending",
  "under_review",
  "verification_required",
  "approved",
  "rejected",
  "cancelled",
  "revoked",
] as const;

export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

/** Statuses that still occupy the review queue. */
export const OPEN_CLAIM_STATUSES: ClaimStatus[] = ["pending", "under_review", "verification_required"];

/** Claimant-facing copy. Never leak internal notes or findings here. */
export const CLAIM_STATUS_COPY: Record<ClaimStatus, { label: string; message: string; tone: "info" | "warn" | "success" | "error" | "muted" }> = {
  pending: { label: "Pending", message: "Claim received. Our team will begin review shortly.", tone: "info" },
  under_review: { label: "Under review", message: "Desi Herald is reviewing your request.", tone: "info" },
  verification_required: { label: "Verification required", message: "Additional verification is needed before we can approve this claim.", tone: "warn" },
  approved: { label: "Approved", message: "Ownership granted. You can now manage this listing.", tone: "success" },
  rejected: { label: "Not approved", message: "This claim was not approved. Contact support if you believe this is a mistake.", tone: "error" },
  cancelled: { label: "Withdrawn", message: "This request was withdrawn.", tone: "muted" },
  revoked: { label: "Ownership revoked", message: "Ownership of this listing was removed by Desi Herald.", tone: "error" },
};

export const CLAIM_RELATIONSHIPS = [
  { value: "owner", label: "Owner" },
  { value: "co_owner", label: "Co-owner" },
  { value: "manager", label: "Manager" },
  { value: "employee", label: "Authorized employee" },
  { value: "marketing_rep", label: "Marketing representative" },
  { value: "other", label: "Other authorized representative" },
] as const;

export type ClaimRelationship = (typeof CLAIM_RELATIONSHIPS)[number]["value"];

export const VERIFICATION_METHODS = [
  { value: "business_email", label: "Business email", hint: "We email an address on the business's own domain." },
  { value: "business_phone", label: "Business phone", hint: "We call or text the published business number." },
  { value: "website", label: "Website", hint: "You add a verification token or reference on the business website." },
  { value: "document", label: "Document", hint: "Upload a business licence, utility bill or registration certificate." },
  { value: "manual", label: "Manual review", hint: "Desi Herald staff review the evidence you provide." },
  { value: "existing_relationship", label: "Existing relationship", hint: "Desi Herald already works with this business." },
] as const;

export type VerificationMethod = (typeof VERIFICATION_METHODS)[number]["value"];

export const RELATIONSHIP_LABEL: Record<string, string> =
  Object.fromEntries(CLAIM_RELATIONSHIPS.map((r) => [r.value, r.label]));

export const VERIFICATION_METHOD_LABEL: Record<string, string> =
  Object.fromEntries(VERIFICATION_METHODS.map((m) => [m.value, m.label]));

/** Operational hints for human reviewers — never an automated accusation. */
export const RISK_FLAG_COPY: Record<string, string> = {
  business_already_claimed: "Business already has an owner",
  email_domain_mismatch: "Requester email domain differs from the business website",
  free_email_domain: "Free email provider, no business domain",
  no_public_business_contact: "Listing has no public contact details",
  conflicting_active_claims: "Competing active claims on this business",
  claimant_previously_rejected: "Claimant has prior rejected claims",
  recent_ownership_change: "Ownership changed in the last 90 days",
  insufficient_evidence: "No evidence or proof link attached",
};

export const EVIDENCE_BUCKET = "claim-evidence";
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";
const EVIDENCE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export function validateEvidenceFile(file: File): string | null {
  if (!EVIDENCE_TYPES.includes(file.type)) return "Only PNG, JPG, WEBP or PDF files are accepted.";
  if (file.size > EVIDENCE_MAX_BYTES) return "Each file must be 10 MB or smaller.";
  return null;
}

/**
 * Uploads verification evidence into the *private* claim-evidence bucket.
 * Path is always `<auth uid>/<random>.<ext>` — storage RLS matches the first
 * segment against auth.uid(), so evidence can never land in public directory media.
 */
export async function uploadClaimEvidence(userId: string, files: File[]): Promise<string[]> {
  const paths: string[] = [];
  for (const file of files) {
    const err = validateEvidenceFile(file);
    if (err) throw new Error(err);
    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(EVIDENCE_BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw new Error(error.message);
    paths.push(path);
  }
  return paths;
}

/** Short-lived signed URL — evidence is never publicly addressable. */
export async function signEvidence(path: string, expiresIn = 300): Promise<string | null> {
  const { data } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(path, expiresIn);
  return data?.signedUrl ?? null;
}

export function claimAgeDays(createdAt: string): number {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
}

export function isStaleClaim(claim: { status: string; created_at: string; expires_at?: string | null }): boolean {
  if (!OPEN_CLAIM_STATUSES.includes(claim.status as ClaimStatus)) return false;
  if (claim.expires_at && new Date(claim.expires_at).getTime() < Date.now()) return true;
  return claimAgeDays(claim.created_at) >= 14;
}
