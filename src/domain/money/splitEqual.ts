import { allocateRemainder } from "./allocateRemainder";
import type { Allocation, Minor, UserId } from "./types";

export function splitEqual(totalMinor: Minor, participantIds: UserId[]): Allocation[] {
  const unique = [...new Set(participantIds)];
  return allocateRemainder(
    totalMinor,
    unique.map((userId) => ({ userId, weight: 1 }))
  );
}
