export type Settlement = {
  id: string;
  group_id: string | null;
  group_name: string | null;
  from_user: { id: string; display_name: string };
  to_user: { id: string; display_name: string };
  amount_minor: number;
  settlement_date: string;
  note: string | null;
  created_at: string;
};

export type SettleContext = {
  kind: "direct" | "group";
  group_id: string | null;
  group_name: string | null;
  from_user_id: string;
  to_user_id: string;
  amount_minor: number;
};

export type SettleOptions = {
  friend: {
    user_id: string;
    display_name: string;
    net_minor: number;
  };
  contexts: SettleContext[];
};

export type CreateSettlementInput = {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  groupId: string | null;
  settlementDate: string;
  note: string | null;
};
