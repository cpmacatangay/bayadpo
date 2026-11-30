import type { Session } from "@supabase/supabase-js";
import { AppError } from "../../lib/errors";
import { requireSupabaseEnv } from "../../lib/env";
import { supabase } from "../../lib/supabase";
import { authErrorMessage } from "./authErrors";

let googleEnabled: boolean | null = null;

/** Supabase exposes enabled providers at /auth/v1/settings. Cache per session. */
export async function isGoogleEnabled(): Promise<boolean> {
  if (googleEnabled !== null) return googleEnabled;

  const { supabaseUrl, supabaseAnonKey } = requireSupabaseEnv();
  let response: Response;

  try {
    response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`
      }
    });
  } catch {
    throw new AppError("offline", "You're offline. Reconnect, then try Google sign-in.");
  }

  if (!response.ok) {
    throw new AppError(
      "internal",
      "We couldn't check Google sign-in just now. Use your email and password."
    );
  }

  const settings = (await response.json()) as {
    external?: Record<string, boolean>;
  };
  googleEnabled = settings.external?.google === true;
  return googleEnabled;
}

export async function signInWithGoogle(redirectTo: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: { prompt: "select_account" }
    }
  });

  if (error) throw authErrorMessage(error);
}

export async function signInWithPassword(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw authErrorMessage(error);
  if (!data.session) {
    throw new AppError("not_authenticated", "That sign-in didn't complete. Try again.");
  }
  return data.session;
}

export async function signUpWithPassword(
  email: string,
  password: string,
  displayName: string
): Promise<{ session: Session | null; needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName.trim() }
    }
  });

  if (error) throw authErrorMessage(error);

  return {
    session: data.session,
    needsConfirmation: !data.session
  };
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (!error) return;

  // A network failure must still release the local session on this device.
  const local = await supabase.auth.signOut({ scope: "local" });
  if (local.error) throw authErrorMessage(error);
}
