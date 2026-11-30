import type { Debt, NetPosition } from "./types";

/**
 * Largest-debtor / largest-creditor matching. Every transfer settles at least
 * one side, so a group of n nonzero balances needs at most n - 1 transfers.
 */
export function simplifyDebts(positions: NetPosition[]): Debt[] {
  const total = positions.reduce((sum, position) => sum + position.netMinor, 0);
  if (total !== 0) {
    throw new Error("Net positions must balance to zero.");
  }

  const debtors = positions
    .filter((position) => position.netMinor < 0)
    .map((position) => ({ userId: position.userId, amountMinor: -position.netMinor }))
    .sort((a, b) => b.amountMinor - a.amountMinor || a.userId.localeCompare(b.userId, "en"));

  const creditors = positions
    .filter((position) => position.netMinor > 0)
    .map((position) => ({ userId: position.userId, amountMinor: position.netMinor }))
    .sort((a, b) => b.amountMinor - a.amountMinor || a.userId.localeCompare(b.userId, "en"));

  const debts: Debt[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountMinor = Math.min(debtor.amountMinor, creditor.amountMinor);

    debts.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amountMinor });
    debtor.amountMinor -= amountMinor;
    creditor.amountMinor -= amountMinor;

    if (debtor.amountMinor === 0) debtorIndex += 1;
    if (creditor.amountMinor === 0) creditorIndex += 1;
  }

  return debts;
}
