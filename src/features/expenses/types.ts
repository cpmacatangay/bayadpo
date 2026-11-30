export type SplitMethod = "equal" | "exact" | "percent" | "shares";

export type ExpenseParticipantInput = {
  user_id: string;
  paid_share_minor: number;
  owed_share_minor?: number;
  split_value?: number;
};

export type CreateExpenseInput = {
  group_id: string | null;
  description: string;
  details: string | null;
  expense_date: string;
  cost_minor: number;
  currency_code: "PHP";
  category_id: number | null;
  split_method: SplitMethod;
  client_request_id: string;
  participants: ExpenseParticipantInput[];
};

export type ExpenseCategory = {
  id: number;
  name: string;
};

export type ExpensePayer = {
  user_id: string;
  display_name: string;
  amount_minor: number;
};

export type ExpenseSummary = {
  id: string;
  description: string;
  expense_date: string;
  cost_minor: number;
  currency_code: string;
  group_id: string | null;
  group_name: string | null;
  category: ExpenseCategory | null;
  paid_by: ExpensePayer[];
  my_owed_minor: number;
  comment_count: number;
  created_at: string;
};

export type ExpenseParticipant = {
  user_id: string;
  display_name: string;
  paid_share_minor: number;
  owed_share_minor: number;
  split_value: number | null;
};

export type ExpenseRepayment = {
  from_user_id: string;
  to_user_id: string;
  amount_minor: number;
};

export type ExpenseComment = {
  id: string;
  author: { id: string; display_name: string };
  body: string;
  created_at: string;
};

export type ExpenseHistory = {
  id: number;
  type: string;
  actor: { id: string; display_name: string };
  summary: string;
  created_at: string;
};

export type ExpenseDetail = {
  id: string;
  group_id: string | null;
  description: string;
  details: string | null;
  expense_date: string;
  cost_minor: number;
  currency_code: string;
  split_method: SplitMethod;
  category: ExpenseCategory | null;
  created_by: { id: string; display_name: string };
  updated_by: { id: string; display_name: string };
  version: number;
  created_at: string;
  updated_at: string;
};

export type ExpenseDetailData = {
  expense: ExpenseDetail;
  participants: ExpenseParticipant[];
  repayments: ExpenseRepayment[];
  comments: ExpenseComment[];
  history: ExpenseHistory[];
};
