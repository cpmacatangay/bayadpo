import type { Allocation, Minor, WeightedParticipant } from "./types";

/**
 * Split an integer amount by integer weights without losing a centavo.
 * Floors every share, then gives the remaining units to the largest fractional
 * remainders. Ties go to the lexicographically smaller user id, so the result
 * is deterministic across clients and tests.
 */
export function allocateRemainder(
  totalMinor: Minor,
  participants: WeightedParticipant[]
): Allocation[] {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw new Error("Total must be a non-negative integer number of centavos.");
  }

  if (participants.length === 0) {
    throw new Error("At least one participant is required.");
  }

  const seen = new Set<string>();
  for (const participant of participants) {
    if (!participant.userId) throw new Error("Every participant needs a user id.");
    if (seen.has(participant.userId)) throw new Error("Participants must be unique.");
    seen.add(participant.userId);

    if (!Number.isInteger(participant.weight) || participant.weight < 0) {
      throw new Error("Weights must be non-negative integers.");
    }
  }

  const totalWeight = participants.reduce((sum, participant) => sum + participant.weight, 0);
  if (totalWeight <= 0) {
    throw new Error("At least one participant needs a positive weight.");
  }

  const allocations: Allocation[] = participants.map((participant) => ({
    userId: participant.userId,
    weight: participant.weight,
    amountMinor: Math.floor((totalMinor * participant.weight) / totalWeight)
  }));

  let remainder =
    totalMinor - allocations.reduce((sum, allocation) => sum + allocation.amountMinor, 0);

  const order = participants
    .map((participant, index) => ({
      index,
      userId: participant.userId,
      weight: participant.weight,
      fraction: (totalMinor * participant.weight) % totalWeight
    }))
    .filter((participant) => participant.weight > 0)
    .sort((a, b) => {
      if (b.fraction !== a.fraction) return b.fraction - a.fraction;
      return a.userId.localeCompare(b.userId, "en");
    });

  for (let index = 0; remainder > 0; index += 1) {
    const allocation = allocations[order[index % order.length].index];
    allocation.amountMinor += 1;
    remainder -= 1;
  }

  return allocations;
}
