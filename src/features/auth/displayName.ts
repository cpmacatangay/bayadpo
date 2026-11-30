import type { User } from "@supabase/supabase-js";

const nameKeys = ["display_name", "full_name", "name", "preferred_username"] as const;

/** OAuth providers use different metadata keys. Prefer the name the person chose. */
export function displayNameForUser(user: User | null | undefined): string {
  const metadata = user?.user_metadata ?? {};

  for (const key of nameKeys) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return user?.email?.split("@")[0] ?? "Your account";
}

export function avatarUrlForUser(user: User | null | undefined): string | null {
  const metadata = user?.user_metadata ?? {};
  const value = metadata.avatar_url ?? metadata.picture;
  return typeof value === "string" && value.startsWith("https://") ? value : null;
}
