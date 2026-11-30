import type { ExpenseShare, NetPosition, SettlementRecord } from "./types";

/**
 * Positive net = the person is owed money.
 * Negative net = the person owes money.
 * A settlement from A to B raises A's net and lowers B's net.
 */
export function netPositions(
  shares: ExpenseShare[],
  settlements: SettlementRecord[] = []
): NetPosition[] {
  const nets = new Map<string, number>();

  for (const share of shares) {
    nets.set(share.userId, (nets.get(share.userId) ?? 0) + share.paidMinor - share.owedMinor);
  }

  for (const settlement of settlements) {
    if (settlement.amountMinor <= 0) continue;
    nets.set(
      settlement.fromUserId,
      (nets.get(settlement.fromUserId) ?? 0) + settlement.amountMinor
    );
    nets.set(settlement.toUserId, (nets.get(settlement.toUserId) ?? 0) - settlement.amountMinor);
  }

  return [...nets.entries()]
    .map(([userId, netMinor]) => ({ userId, netMinor }))
    .sort((a, b) => a.userId.localeCompare(b.userId, "en"));
}

export function isZeroSum(positions: NetPosition[]): boolean {
  return positions.reduce((sum, position) => sum + position.netMinor, 0) === 0;
}
