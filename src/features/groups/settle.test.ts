import { describe, expect, it } from "vitest";
import { settleableViewerDebts } from "./settle";

const debts = [
  { from_user_id: "ada", to_user_id: "ben", amount_minor: 100 },
  { from_user_id: "cy", to_user_id: "ada", amount_minor: 200 },
  { from_user_id: "ada", to_user_id: "gone", amount_minor: 300 }
];

const isActive = (userId: string) => userId !== "gone";

describe("settleableViewerDebts", () => {
  it("keeps both directions when the other person is active", () => {
    expect(settleableViewerDebts(debts, "ada", isActive)).toEqual(debts.slice(0, 2));
  });

  it("drops a debt whose other person is no longer in the group", () => {
    const departed = [...debts, { from_user_id: "gone", to_user_id: "ada", amount_minor: 400 }];

    expect(settleableViewerDebts(departed, "ada", isActive)).toEqual(debts.slice(0, 2));
  });
});
