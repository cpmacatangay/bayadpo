export type AppErrorCode =
  | "not_authenticated"
  | "not_found"
  | "forbidden"
  | "validation_failed"
  | "stale_version"
  | "conflict"
  | "invite_expired"
  | "balance_nonzero"
  | "limit_reached"
  | "rate_limited"
  | "offline"
  | "internal";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details?: Record<string, string>;

  constructor(code: AppErrorCode, message: string, details?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }
}

type PostgrestLikeError = {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
};

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof TypeError && /fetch|network|offline/i.test(error.message)) {
    return new AppError("offline", "You're offline. Try again when connected.");
  }

  const candidate = error as PostgrestLikeError | null;
  const message = candidate?.message ?? "Something went wrong. Please try again.";

  if (candidate?.code === "PGRST301") {
    return new AppError("not_authenticated", "Please sign in again.");
  }

  if (candidate?.code === "23505") {
    return new AppError("conflict", "That already exists.");
  }

  const appCodes: AppErrorCode[] = [
    "not_authenticated",
    "not_found",
    "forbidden",
    "validation_failed",
    "stale_version",
    "conflict",
    "invite_expired",
    "balance_nonzero",
    "limit_reached",
    "rate_limited",
    "internal"
  ];
  const appCode = candidate?.message as AppErrorCode | undefined;

  if (appCode && appCodes.includes(appCode)) {
    const defaults: Partial<Record<AppErrorCode, string>> = {
      not_authenticated: "Please sign in again.",
      not_found: "That record isn't available.",
      forbidden: "You don't have access to that.",
      validation_failed: "Some fields need attention.",
      stale_version: "This record changed while you were editing. Load the latest version.",
      conflict: "That already exists.",
      invite_expired: "This invite has expired. Ask for a new link.",
      balance_nonzero: "Settle the outstanding balance first.",
      limit_reached: "This list is full.",
      rate_limited: "Too many attempts. Wait a minute, then try again.",
      internal: "Something went wrong. Please try again."
    };
    return new AppError(appCode, candidate?.details?.trim() || defaults[appCode] || message);
  }

  return new AppError("internal", message);
}

export function errorMessage(error: unknown): string {
  return normalizeError(error).message;
}
