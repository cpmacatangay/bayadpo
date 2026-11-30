import type { Debt, ExpenseRecord, ExpenseShare, SettlementRecord } from "./types";

type OpenPosition = {
  userId: string;
  amountMinor: number;
};

function matchDebtorsAndCreditors(shares: ExpenseShare[]): Debt[] {
  const nets = new Map<string, number>();
  for (const share of shares) {
    nets.set(share.userId, (nets.get(share.userId) ?? 0) + share.paidMinor - share.owedMinor);
  }

  const debtors: OpenPosition[] = [...nets.entries()]
    .filter(([, net]) => net < 0)
    .map(([userId, net]) => ({ userId, amountMinor: -net }))
    .filter((position) => position.amountMinor > 0)
    .sort((a, b) => b.amountMinor - a.amountMinor || a.userId.localeCompare(b.userId, "en"));

  const creditors: OpenPosition[] = [...nets.entries()]
    .filter(([, net]) => net > 0)
    .map(([userId, net]) => ({ userId, amountMinor: net }))
    .sort((a, b) => b.amountMinor - a.amountMinor || a.userId.localeCompare(b.userId, "en"));

  const debts: Debt[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountMinor = Math.min(debtor.amountMinor, creditor.amountMinor);

    if (amountMinor > 0) {
      debts.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amountMinor });
    }

    debtor.amountMinor -= amountMinor;
    creditor.amountMinor -= amountMinor;

    if (debtor.amountMinor === 0) debtorIndex += 1;
    if (creditor.amountMinor === 0) creditorIndex += 1;
  }

  return debts;
}

function pairKey(a: string, b: string): { key: string; direction: 1 | -1 } {
  return a.localeCompare(b, "en") <= 0
    ? { key: `${a}::${b}`, direction: 1 }
    : { key: `${b}::${a}`, direction: -1 };
}

/**
 * Original debts are the pairwise totals created by each expense, before any
 * simplification. A settlement reduces the pair it names.
 */
export function computeOriginalDebts(
  expenses: ExpenseRecord[],
  settlements: SettlementRecord[] = []
): Debt[] {
  const pairs = new Map<string, { fromUserId: string; toUserId: string; amountMinor: number }>();

  function addPairDebt(fromUserId: string, toUserId: string, amountMinor: number) {
    if (amountMinor <= 0) return;
    const { key, direction } = pairKey(fromUserId, toUserId);
    const existing = pairs.get(key);
    const signedAmount = amountMinor * direction;

    if (existing) {
      existing.amountMinor += signedAmount;
    } else {
      pairs.set(key, {
        fromUserId: direction === 1 ? fromUserId : toUserId,
        toUserId: direction === 1 ? toUserId : fromUserId,
        amountMinor: signedAmount
      });
    }
  }

  for (const expense of expenses) {
    const debts = matchDebtorsAndCreditors(expense.participants);
    for (const debt of debts) {
      addPairDebt(debt.fromUserId, debt.toUserId, debt.amountMinor);
    }
  }

  for (const settlement of settlements) {
    const { key, direction } = pairKey(settlement.fromUserId, settlement.toUserId);
    const existing = pairs.get(key);
    const reduction = settlement.amountMinor * direction;

    if (existing) {
      existing.amountMinor -= reduction;
    } else {
      pairs.set(key, {
        fromUserId: direction === 1 ? settlement.toUserId : settlement.fromUserId,
        toUserId: direction === 1 ? settlement.fromUserId : settlement.toUserId,
        amountMinor: -reduction
      });
    }
  }

  return [...pairs.values()]
    .map((pair) => {
      if (pair.amountMinor === 0) return null;
      if (pair.amountMinor > 0) {
        return {
          fromUserId: pair.fromUserId,
          toUserId: pair.toUserId,
          amountMinor: pair.amountMinor
        };
      }
      return {
        fromUserId: pair.toUserId,
        toUserId: pair.fromUserId,
        amountMinor: -pair.amountMinor
      };
    })
    .filter((debt): debt is Debt => debt !== null)
    .sort(
      (a, b) =>
        a.fromUserId.localeCompare(b.fromUserId, "en") || a.toUserId.localeCompare(b.toUserId, "en")
    );
}
