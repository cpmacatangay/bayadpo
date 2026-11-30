import { allocateRemainder } from "./allocateRemainder";
import type { Allocation, Minor, UserId } from "./types";

/** Share splits use positive integer weights; the centavo remainder is deterministic. */
export function splitShares(
  totalMinor: Minor,
  shares: { userId: UserId; weight: number }[]
): Allocation[] {
  if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
    throw new Error("Total must be a positive integer number of centavos.");
  }
  if (shares.length < 2) {
    throw new Error("At least two participants are required.");
  }

  for (const row of shares) {
    if (!Number.isInteger(row.weight) || row.weight <= 0) {
      throw new Error("Share weights must be positive integers.");
    }
  }

  return allocateRemainder(totalMinor, shares);
}
