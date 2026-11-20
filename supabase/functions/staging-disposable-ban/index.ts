// TEMPORARY STAGING ONLY: explicitly authorized exception to copied-effect guards.
import { createClient } from "npm:@supabase/supabase-js@2.107.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createBanHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const admin = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
Deno.serve(createBanHandler({
  backendUrl: url,
  backendRef: Deno.env.get("SUPABASE_PROJECT_ID"),
  configured: Boolean(admin),
  verify: async token => admin ? admin.auth.getUser(token) : { data: { user: null }, error: true },
  read: async uid => admin ? admin.auth.admin.getUserById(uid) : { data: { user: null }, error: true },
  update: async (uid, attributes) => admin ? admin.auth.admin.updateUserById(uid, attributes) : { data: { user: null }, error: true },
}, corsHeaders));