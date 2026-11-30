export type SupabaseEnv = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export const env: SupabaseEnv = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? ""
};

export function requireSupabaseEnv(): SupabaseEnv {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
    );
  }

  return env;
}
