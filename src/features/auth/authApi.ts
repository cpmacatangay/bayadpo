import type { Session } from "@supabase/supabase-js";
import { AppError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";

type AuthErrorLike = {
  message?: string;
  code?: string;
  status?: number;
};

function isOffline(error: AuthErrorLike) {
  return /fetch|network|offline|failed to fetch/i.test(error.message ?? "");
}

export function authErrorMessage(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const candidate = (error ?? {}) as AuthErrorLike;
  const message = candidate.message ?? "";
  const code = candidate.code ?? "";

  if (isOffline(candidate)) {
    return new AppError("offline", "You're offline. Reconnect, then try again.");
  }

  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return new AppError("not_authenticated", "That email and password don't match. Try again.");
  }

  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) {
    return new AppError(
      "forbidden",
      "Check your email to confirm your account first, then sign in."
    );
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    /already registered|already exists/i.test(message)
  ) {
    return new AppError("conflict", "An account already uses this email. Sign in instead.");
  }

  if (code === "weak_password" || /password should be at least/i.test(message)) {
    return new AppError("validation_failed", "Use a password of at least 8 characters.");
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    candidate.status === 429 ||
    /rate limit|too many requests|security purposes/i.test(message)
  ) {
    return new AppError("rate_limited", "Too many attempts. Wait a minute, then try again.");
  }

  if (code === "signup_disabled") {
    return new AppError("forbidden", "New accounts are paused right now. Try again later.");
  }

  return new AppError("internal", "We couldn't sign you in. Try again.");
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
