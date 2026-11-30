import { describe, expect, it } from "vitest";
import { isZeroSum, netPositions } from "./netPositions";

describe("netPositions", () => {
  it("computes paid minus owed for every participant", () => {
    const positions = netPositions([
      { userId: "ada", paidMinor: 10000, owedMinor: 3334 },
      { userId: "ben", paidMinor: 0, owedMinor: 3333 },
      { userId: "cy", paidMinor: 0, owedMinor: 3333 }
    ]);

    expect(positions).toEqual([
      { userId: "ada", netMinor: 6666 },
      { userId: "ben", netMinor: -3333 },
      { userId: "cy", netMinor: -3333 }
    ]);
    expect(isZeroSum(positions)).toBe(true);
  });

  it("raises the payer's net and lowers the receiver's net for a settlement", () => {
    const positions = netPositions(
      [
        { userId: "ada", paidMinor: 10000, owedMinor: 3334 },
        { userId: "ben", paidMinor: 0, owedMinor: 3333 },
        { userId: "cy", paidMinor: 0, owedMinor: 3333 }
      ],
      [{ fromUserId: "ben", toUserId: "ada", amountMinor: 2000 }]
    );

    expect(positions).toEqual([
      { userId: "ada", netMinor: 4666 },
      { userId: "ben", netMinor: -1333 },
      { userId: "cy", netMinor: -3333 }
    ]);
    expect(isZeroSum(positions)).toBe(true);
  });

  it("keeps a settled participant at zero rather than dropping the row", () => {
    const positions = netPositions([
      { userId: "ada", paidMinor: 1000, owedMinor: 1000 },
      { userId: "ben", paidMinor: 0, owedMinor: 0 }
    ]);

    expect(positions).toEqual([
      { userId: "ada", netMinor: 0 },
      { userId: "ben", netMinor: 0 }
    ]);
  });

  it("ignores non-positive settlement amounts", () => {
    const positions = netPositions(
      [{ userId: "ada", paidMinor: 1000, owedMinor: 0 }],
      [{ fromUserId: "ben", toUserId: "ada", amountMinor: 0 }]
    );

    expect(positions).toEqual([{ userId: "ada", netMinor: 1000 }]);
  });
});
