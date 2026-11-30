import { createClient } from "@supabase/supabase-js";
import { requireSupabaseEnv } from "./env";
import type { Database } from "./database.types";

const { supabaseUrl, supabaseAnonKey } = requireSupabaseEnv();

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce"
  }
});
