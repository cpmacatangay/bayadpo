import type { Allocation, Minor, UserId } from "./types";

/** Exact owed amounts must be non-negative and add up to the cost. */
export function splitExact(
  totalMinor: Minor,
  amounts: { userId: UserId; amountMinor: Minor }[]
): Allocation[] {
  if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
    throw new Error("Total must be a positive integer number of centavos.");
  }
  if (amounts.length < 2) {
    throw new Error("At least two participants are required.");
  }

  const seen = new Set<string>();
  let sum = 0;

  for (const row of amounts) {
    if (!row.userId) throw new Error("Every participant needs a user id.");
    if (seen.has(row.userId)) throw new Error("Participants must be unique.");
    seen.add(row.userId);
    if (!Number.isInteger(row.amountMinor) || row.amountMinor < 0) {
      throw new Error("Exact amounts must be non-negative integers.");
    }
    sum += row.amountMinor;
  }

  if (sum !== totalMinor) {
    throw new Error("Exact amounts must sum exactly to the cost.");
  }

  return amounts.map((row) => ({
    userId: row.userId,
    weight: row.amountMinor,
    amountMinor: row.amountMinor
  }));
}
