import { describe, expect, it } from "vitest";
import { splitShares } from "./splitShares";

describe("splitShares", () => {
  it("splits by positive weights and assigns the remainder", () => {
    expect(
      splitShares(10000, [
        { userId: "u1", weight: 1 },
        { userId: "u2", weight: 2 },
        { userId: "u3", weight: 3 }
      ])
    ).toEqual([
      { userId: "u1", weight: 1, amountMinor: 1667 },
      { userId: "u2", weight: 2, amountMinor: 3333 },
      { userId: "u3", weight: 3, amountMinor: 5000 }
    ]);
  });

  it("rejects a zero or negative weight", () => {
    expect(() =>
      splitShares(1000, [
        { userId: "u1", weight: 1 },
        { userId: "u2", weight: 0 }
      ])
    ).toThrow(/positive/);
  });
});
