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
    expect(screen.getByRole("heading", { name: "You're owed" })).toBeTruthy();
    expect(screen.getAllByText("You owe").length).toBeGreaterThan(0);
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

  test("shows both directions for a two-way balance and keeps the gross amount primary", () => {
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

    expect(screen.getByRole("heading", { name: "You owe" })).toBeTruthy();
    expect(screen.queryByText("Net after offsets")).toBeNull();
    expect(screen.getAllByText(/Hannah Mae Talisaysay/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Christine Jane Pelo/).length).toBeGreaterThan(0);
    expect(screen.getByText("All balances")).toBeTruthy();
  });
});
