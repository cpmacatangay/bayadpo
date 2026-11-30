import type { DashboardActivity } from "../dashboard/types";
import type { ExpenseSummary } from "../expenses/types";
import type { Settlement } from "../settlements/types";

export type GroupMember = {
  user_id: string;
  display_name: string;
  active: boolean;
  net_minor: number;
};

export type GroupSummary = {
  id: string;
  name: string;
  group_type: "home" | "trip" | "couple" | "other";
  default_currency: string;
  simplify_by_default: boolean;
  created_by: string;
  archived_at: string | null;
  member_count: number;
};

export type GroupDebt = {
  from_user_id: string;
  to_user_id: string;
  amount_minor: number;
};

export type GroupData = {
  group: GroupSummary;
  members: GroupMember[];
  my_net_minor: number;
  original_debts: GroupDebt[];
  simplified_debts: GroupDebt[];
  expenses: ExpenseSummary[];
  activity: DashboardActivity[];
  settlements: Settlement[];
};
