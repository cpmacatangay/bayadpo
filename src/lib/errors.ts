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

  return new AppError("internal", message);
}

export function errorMessage(error: unknown): string {
  return normalizeError(error).message;
}
