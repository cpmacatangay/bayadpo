export type ExpenseParticipantInput = {
  user_id: string;
  paid_share_minor: number;
};

export type CreateExpenseInput = {
  group_id: string;
  description: string;
  details: null;
  expense_date: string;
  cost_minor: number;
  currency_code: "PHP";
  category_id: null;
  split_method: "equal";
  client_request_id: string;
  participants: ExpenseParticipantInput[];
};
