import { normalizeError } from "./errors";

const terminalCodes = new Set([
  "not_authenticated",
  "not_found",
  "forbidden",
  "validation_failed",
  "conflict",
  "invite_expired",
  "balance_nonzero",
  "limit_reached"
]);

export function shouldRetry(failureCount: number, error: unknown) {
  const normalized = normalizeError(error);
  if (terminalCodes.has(normalized.code)) return false;
  return failureCount < 1;
}

/**
 * The dashboard, group, friend, and expense reads use this policy so another
 * member's save appears within two seconds while the app window is focused.
 * Hidden tabs and unfocused windows stop polling; focus refetch catches up.
 */
export const liveQueryOptions = {
  staleTime: 1_000,
  refetchInterval: 2_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
  retry: shouldRetry
};
