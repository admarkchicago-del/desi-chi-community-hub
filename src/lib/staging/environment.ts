// STAGING-ONLY: identity security staging copy. Do not promote.
export const STAGING_BACKEND_REF = "aixgvkpakcwjudcrofxb";
export const FORBIDDEN_BACKEND_REFS = ["bcimdzwqgpkrfexutmoo"];
export const isStagingCopy = () => import.meta.env.VITE_SUPABASE_PROJECT_ID === STAGING_BACKEND_REF;
