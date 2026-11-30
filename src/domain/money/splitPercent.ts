import { allocateRemainder } from "./allocateRemainder";
import type { Allocation, Minor, UserId } from "./types";

/**
 * Percent splits use integer basis points (10000 = 100.00%). The basis points
 * must add up to exactly 10000; the centavo remainder goes to the largest
 * fractional share, matching the database.
 */
export function splitPercent(
  totalMinor: Minor,
  percentages: { userId: UserId; basisPoints: number }[]
): Allocation[] {
  if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
    throw new Error("Total must be a positive integer number of centavos.");
  }
  if (percentages.length < 2) {
    throw new Error("At least two participants are required.");
  }

  const sum = percentages.reduce((total, row) => total + row.basisPoints, 0);
  if (sum !== 10000) {
    throw new Error("Percentages must sum exactly to 100 percent.");
  }

  for (const row of percentages) {
    if (!Number.isInteger(row.basisPoints) || row.basisPoints < 0 || row.basisPoints > 10000) {
      throw new Error("Each percentage must be between 0 and 100 percent.");
    }
  }

  return allocateRemainder(
    totalMinor,
    percentages.map((row) => ({ userId: row.userId, weight: row.basisPoints }))
  );
}
