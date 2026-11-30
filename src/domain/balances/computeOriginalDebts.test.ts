import { describe, expect, it } from "vitest";
import { computeOriginalDebts } from "./computeOriginalDebts";

describe("computeOriginalDebts", () => {
  it("turns one equal expense into pairwise debts", () => {
    const debts = computeOriginalDebts([
      {
        participants: [
          { userId: "ada", paidMinor: 10000, owedMinor: 3334 },
          { userId: "ben", paidMinor: 0, owedMinor: 3333 },
          { userId: "cy", paidMinor: 0, owedMinor: 3333 }
        ]
      }
    ]);

    expect(debts).toEqual([
      { fromUserId: "ben", toUserId: "ada", amountMinor: 3333 },
      { fromUserId: "cy", toUserId: "ada", amountMinor: 3333 }
    ]);
  });

  it("aggregates the same pair across expenses", () => {
    const debts = computeOriginalDebts([
      {
        participants: [
          { userId: "ada", paidMinor: 3000, owedMinor: 1000 },
          { userId: "ben", paidMinor: 0, owedMinor: 1000 },
          { userId: "cy", paidMinor: 0, owedMinor: 1000 }
        ]
      },
      {
        participants: [
          { userId: "ada", paidMinor: 2000, owedMinor: 500 },
          { userId: "ben", paidMinor: 0, owedMinor: 1500 }
        ]
      }
    ]);

    expect(debts).toEqual([
      { fromUserId: "ben", toUserId: "ada", amountMinor: 2500 },
      { fromUserId: "cy", toUserId: "ada", amountMinor: 1000 }
    ]);
  });

  it("reduces the pair named by a settlement", () => {
    const debts = computeOriginalDebts(
      [
        {
          participants: [
            { userId: "ada", paidMinor: 10000, owedMinor: 3334 },
            { userId: "ben", paidMinor: 0, owedMinor: 3333 },
            { userId: "cy", paidMinor: 0, owedMinor: 3333 }
          ]
        }
      ],
      [{ fromUserId: "ben", toUserId: "ada", amountMinor: 2000 }]
    );

    expect(debts).toEqual([
      { fromUserId: "ben", toUserId: "ada", amountMinor: 1333 },
      { fromUserId: "cy", toUserId: "ada", amountMinor: 3333 }
    ]);
  });

  it("reverses a pair when a settlement overpays it", () => {
    const debts = computeOriginalDebts(
      [
        {
          participants: [
            { userId: "ada", paidMinor: 1000, owedMinor: 0 },
            { userId: "ben", paidMinor: 0, owedMinor: 1000 }
          ]
        }
      ],
      [{ fromUserId: "ben", toUserId: "ada", amountMinor: 1500 }]
    );

    expect(debts).toEqual([{ fromUserId: "ada", toUserId: "ben", amountMinor: 500 }]);
  });

  it("uses ascending ids to break equal debtor and creditor ties", () => {
    const debts = computeOriginalDebts([
      {
        participants: [
          { userId: "c", paidMinor: 100, owedMinor: 0 },
          { userId: "d", paidMinor: 100, owedMinor: 0 },
          { userId: "a", paidMinor: 0, owedMinor: 100 },
          { userId: "b", paidMinor: 0, owedMinor: 100 }
        ]
      }
    ]);

    expect(debts).toEqual([
      { fromUserId: "a", toUserId: "c", amountMinor: 100 },
      { fromUserId: "b", toUserId: "d", amountMinor: 100 }
    ]);
  });
});
