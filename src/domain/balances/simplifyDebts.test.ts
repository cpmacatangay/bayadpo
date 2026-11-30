import { describe, expect, it } from "vitest";
import { simplifyDebts } from "./simplifyDebts";

describe("simplifyDebts", () => {
  it("matches the largest debtor with the largest creditor", () => {
    const debts = simplifyDebts([
      { userId: "a", netMinor: -700 },
      { userId: "b", netMinor: -300 },
      { userId: "c", netMinor: 500 },
      { userId: "d", netMinor: 500 }
    ]);

    expect(debts).toEqual([
      { fromUserId: "a", toUserId: "c", amountMinor: 500 },
      { fromUserId: "a", toUserId: "d", amountMinor: 200 },
      { fromUserId: "b", toUserId: "d", amountMinor: 300 }
    ]);
  });

  it("terminates every position at zero with no more than n - 1 transfers", () => {
    const positions = [
      { userId: "a", netMinor: -3334 },
      { userId: "b", netMinor: 1234 },
      { userId: "c", netMinor: 2100 }
    ];
    const debts = simplifyDebts(positions);

    expect(debts.length).toBeLessThanOrEqual(positions.length - 1);
    expect(debts.reduce((sum, debt) => sum + debt.amountMinor, 0)).toBe(3334);
  });

  it("breaks equal amounts by ascending id", () => {
    const debts = simplifyDebts([
      { userId: "d", netMinor: 100 },
      { userId: "c", netMinor: 100 },
      { userId: "b", netMinor: -100 },
      { userId: "a", netMinor: -100 }
    ]);

    expect(debts).toEqual([
      { fromUserId: "a", toUserId: "c", amountMinor: 100 },
      { fromUserId: "b", toUserId: "d", amountMinor: 100 }
    ]);
  });

  it("returns no transfers when everyone is square", () => {
    expect(
      simplifyDebts([
        { userId: "a", netMinor: 0 },
        { userId: "b", netMinor: 0 }
      ])
    ).toEqual([]);
  });

  it("refuses a set that does not balance", () => {
    expect(() => simplifyDebts([{ userId: "a", netMinor: 100 }])).toThrow(/balance to zero/i);
  });
});
