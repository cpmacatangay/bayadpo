import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { BalanceTicket } from "./BalanceTicket";

describe("BalanceTicket", () => {
  test("shows the direct balance breakdown when there are no groups", () => {
    render(
      <BalanceTicket
        totals={{ currency_code: "PHP", owed_minor: 1000, owing_minor: 0, net_minor: 1000 }}
        friends={[
          {
            user_id: "friend-1",
            display_name: "Ben",
            net_minor: 1000,
            shared_group_count: 0,
            is_friend: true
          }
        ]}
        groupCount={0}
        onAddExpense={() => undefined}
      />
    );

    expect(screen.getByText("Direct balances")).toBeTruthy();
    expect(screen.getByText("To collect")).toBeTruthy();
    expect(screen.queryByText("No groups yet")).toBeNull();
  });

  test("uses a neutral scope when groups and direct balances coexist", () => {
    render(
      <BalanceTicket
        totals={{ currency_code: "PHP", owed_minor: 1000, owing_minor: 0, net_minor: 1000 }}
        friends={[
          {
            user_id: "friend-1",
            display_name: "Ben",
            net_minor: 1000,
            shared_group_count: 1,
            is_friend: true
          }
        ]}
        groupCount={2}
        onAddExpense={() => undefined}
      />
    );

    expect(screen.getByText("All balances")).toBeTruthy();
    expect(screen.queryByText("Across 2 groups")).toBeNull();
  });

  test("labels a two-way balance as a net instead of a direction", () => {
    render(
      <BalanceTicket
        totals={{ currency_code: "PHP", owed_minor: 75200, owing_minor: 116950, net_minor: -41750 }}
        friends={[
          {
            user_id: "friend-1",
            display_name: "Hannah Mae Talisaysay",
            net_minor: -116950,
            shared_group_count: 1,
            is_friend: true
          },
          {
            user_id: "friend-2",
            display_name: "Christine Jane Pelo",
            net_minor: 75200,
            shared_group_count: 1,
            is_friend: true
          }
        ]}
        groupCount={2}
        onAddExpense={() => undefined}
      />
    );

    expect(screen.getByText("Net balance")).toBeTruthy();
    expect(screen.getByText("All balances")).toBeTruthy();
  });
});
