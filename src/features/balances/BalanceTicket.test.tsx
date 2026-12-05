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
});
