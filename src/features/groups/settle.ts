type PairDebt = {
  from_user_id: string;
  to_user_id: string;
};

export function settleableViewerDebts<T extends PairDebt>(
  debts: T[],
  viewerId: string,
  isActive: (userId: string) => boolean
): T[] {
  return debts.filter((debt) =>
    isActive(debt.from_user_id === viewerId ? debt.to_user_id : debt.from_user_id)
  );
}
