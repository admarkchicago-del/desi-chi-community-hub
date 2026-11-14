import { supabase } from "@/integrations/supabase/client";

/**
 * Helpers for the import_jobs table. Use these around any bulk import so the
 * admin always has a row showing what ran, who ran it, and what the result was.
 */

export type ImportSummary = {
  total?: number;
  inserted?: number;
  updated?: number;
  skipped?: number;
  failed?: number;
  errors?: Array<{ row?: number; message: string }>;
};

export async function startImportJob(params: {
  module: string;
  source?: string;
  filename?: string;
  total?: number;
  meta?: Record<string, any>;
}): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase
    .from("import_jobs")
    .insert({
      module: params.module,
      source: params.source ?? "manual",
      total_rows: params.total ?? 0,
      status: "running",
      created_by: u.user.id,
      mapping: { file_name: params.filename ?? null, ...(params.meta ?? {}) },
    } as any)
    .select("id")
    .single();
  if (error) {
    // import_jobs may have a slightly different schema; swallow so callers don't break
    console.warn("startImportJob failed", error.message);
    return null;
  }
  return (data as any)?.id || null;
}

export async function finishImportJob(id: string | null, summary: ImportSummary, status: "success" | "failed" | "partial" = "success") {
  if (!id) return;
  await supabase
    .from("import_jobs")
    .update({
      status,
      processed_rows: summary.inserted ?? null,
      error_rows: summary.failed ?? null,
      error_report: (summary.errors ?? []) as any,
      total_rows: summary.total ?? null,
    } as any)
    .eq("id", id);
}

