import { supabase } from "@/integrations/supabase/client";

export type ResumeRow = {
  id: string;
  user_id: string;
  file_url: string;
  file_name: string;
  is_primary: boolean;
  created_at: string;
};

const BUCKET = "resumes";

const extOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "pdf";
};

export async function listResumes(userId: string): Promise<ResumeRow[]> {
  const { data, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ResumeRow[];
}

export async function uploadResume(userId: string, file: File): Promise<ResumeRow> {
  if (file.size > 10 * 1024 * 1024) throw new Error("File too large (max 10MB)");
  const id = crypto.randomUUID();
  const path = `${userId}/${id}.${extOf(file.name)}`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw upErr;

  const existing = await listResumes(userId);
  const isPrimary = existing.length === 0;

  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: userId, file_url: path, file_name: file.name, is_primary: isPrimary })
    .select()
    .single();
  if (error) throw error;
  return data as ResumeRow;
}

export async function deleteResume(row: ResumeRow): Promise<void> {
  await supabase.storage.from(BUCKET).remove([row.file_url]);
  const { error } = await supabase.from("resumes").delete().eq("id", row.id);
  if (error) throw error;
}

export async function setPrimaryResume(userId: string, resumeId: string): Promise<void> {
  await supabase.from("resumes").update({ is_primary: false }).eq("user_id", userId);
  const { error } = await supabase
    .from("resumes")
    .update({ is_primary: true })
    .eq("id", resumeId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function getResumeSignedUrl(path: string, expiresIn = 60 * 30): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresIn);
  if (error) return null;
  return data.signedUrl;
}
