import type { DashboardActivity } from "../dashboard/types";
import type { ExpenseSummary } from "../expenses/types";
import type { Settlement } from "../settlements/types";

export type FriendSummary = {
  user_id: string;
  display_name: string;
  net_minor: number;
};

export type FriendGroupBalance = {
  id: string;
  name: string;
  my_net_minor: number;
  pair_net_minor: number;
};

export type FriendData = {
  friend: FriendSummary;
  direct_net_minor: number;
  shared_group_count: number;
  groups: FriendGroupBalance[];
  expenses: ExpenseSummary[];
  activity: DashboardActivity[];
  settlements: Settlement[];
};
