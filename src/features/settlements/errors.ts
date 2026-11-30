import { normalizeError, type AppErrorCode } from "../../lib/errors";

const fallback: Partial<Record<AppErrorCode, string>> = {
  validation_failed: "Check the amount and direction, then try again.",
  forbidden: "You can only record a payment you are part of.",
  balance_nonzero: "This balance is not zero yet.",
  not_found: "That balance is no longer available.",
  stale_version: "This balance changed. Reopen it and try again.",
  offline: "You're offline. Reconnect, then record the payment."
};

/**
 * Settlements have a few named refusals that deserve product copy rather than a
 * raw server string. The server detail wins when it is specific.
 */
export function settlementErrorMessage(error: unknown) {
  const normalized = normalizeError(error);
  if (normalized.code === "validation_failed" && normalized.message) {
    return normalized.message;
  }
  return fallback[normalized.code] ?? normalized.message;
}
