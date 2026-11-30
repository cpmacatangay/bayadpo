export type DashboardProfile = {
  id: string;
  display_name: string;
  default_currency: string;
  locale: string;
};

export type DashboardTotals = {
  currency_code: string;
  owed_minor: number;
  owing_minor: number;
  net_minor: number;
};

export type DashboardGroup = {
  id: string;
  name: string;
  group_type: "home" | "trip" | "couple" | "other";
  member_count: number;
  my_net_minor: number;
  simplify_by_default: boolean;
  last_activity_at: string;
};

export type DashboardFriend = {
  user_id: string;
  display_name: string;
  net_minor: number;
  shared_group_count: number;
};

export type DashboardCounterparty = DashboardFriend & {
  is_friend: boolean;
};

export type ActivityType =
  | "expense_created"
  | "expense_updated"
  | "expense_deleted"
  | "settlement_created"
  | "settlement_deleted"
  | "comment_created"
  | "comment_deleted"
  | "member_joined"
  | "member_left"
  | "group_created"
  | "group_updated"
  | "group_archived";

export type DashboardActivity = {
  id: number;
  type: ActivityType;
  actor: {
    id: string;
    display_name: string;
  };
  group_id: string | null;
  group_name: string | null;
  expense_id: string | null;
  settlement_id: string | null;
  summary: string;
  created_at: string;
};

export type DashboardData = {
  profile: DashboardProfile;
  totals: DashboardTotals;
  groups: DashboardGroup[];
  friends: DashboardFriend[];
  settle_counterparties: DashboardCounterparty[];
  recent_activity: DashboardActivity[];
};
