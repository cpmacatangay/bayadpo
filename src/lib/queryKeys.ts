export type ActivityCursor = {
  before: string | null;
};

export type ExpenseCursor = {
  beforeDate: string | null;
  beforeCreatedAt: string | null;
};

export const queryKeys = {
  profile: ["profile"] as const,
  dashboard: ["dashboard"] as const,
  group: (groupId: string) => ["group", groupId] as const,
  groups: ["groups"] as const,
  friend: (userId: string) => ["friend", userId] as const,
  friends: ["friends"] as const,
  expenses: (filters: {
    groupId?: string | null;
    friendId?: string | null;
    cursor?: ExpenseCursor | null;
  }) =>
    [
      "expenses",
      {
        groupId: filters.groupId ?? null,
        friendId: filters.friendId ?? null,
        cursor: filters.cursor ?? null
      }
    ] as const,
  expense: (expenseId: string) => ["expense", expenseId] as const,
  activity: (filters: { groupId?: string | null; cursor?: ActivityCursor | null }) =>
    [
      "activity",
      {
        groupId: filters.groupId ?? null,
        cursor: filters.cursor ?? null
      }
    ] as const,
  join: (token: string) => ["join", token] as const
};
