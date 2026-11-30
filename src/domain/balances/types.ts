export type ExpenseShare = {
  userId: string;
  paidMinor: number;
  owedMinor: number;
};

export type ExpenseRecord = {
  id?: string;
  participants: ExpenseShare[];
};

export type SettlementRecord = {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
};

export type NetPosition = {
  userId: string;
  netMinor: number;
};

export type Debt = {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
};
