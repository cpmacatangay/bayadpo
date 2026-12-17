import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";

export type Profile = {
  id: string;
  display_name: string;
  default_currency: string;
  locale: string;
};

export type AccountClosureStatus = {
  can_close: boolean;
  has_open_pair_debts: boolean;
  net_minor: number;
  owed_minor: number;
  owing_minor: number;
  owned_groups: { id: string; name: string }[];
};

export async function updateProfile(input: {
  displayName: string;
  locale?: string;
}): Promise<Profile> {
  const { data, error } = await supabase.rpc("update_profile", {
    p_display_name: input.displayName,
    p_locale: input.locale
  });
  if (error) throw normalizeError(error);
  const profile = data as unknown as Profile;
  const { error: authError } = await supabase.auth.updateUser({
    data: { display_name: profile.display_name }
  });
  if (authError) throw normalizeError(authError);
  return profile;
}

export async function fetchAccountClosureStatus(): Promise<AccountClosureStatus> {
  const { data, error } = await supabase.rpc("account_closure_status");
  if (error) throw normalizeError(error);
  return data as unknown as AccountClosureStatus;
}

export async function closeAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (!error) return;

  let message = "We couldn't close your account. Try again.";
  const context = (error as { context?: Response }).context;
  if (context) {
    try {
      const body = (await context.clone().json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // Keep the fallback message when the function returns no JSON.
    }
  }
  throw new AppError("internal", message);
}
