import { describe, expect, it } from "vitest";
import { splitPercent } from "./splitPercent";

const sum = (rows: { amountMinor: number }[]) =>
  rows.reduce((total, row) => total + row.amountMinor, 0);

describe("splitPercent", () => {
  it("allocates the final centavo by largest remainder", () => {
    const rows = splitPercent(124000, [
      { userId: "u1", basisPoints: 3333 },
      { userId: "u2", basisPoints: 3333 },
      { userId: "u3", basisPoints: 3334 }
    ]);

    expect(rows).toEqual([
      { userId: "u1", weight: 3333, amountMinor: 41329 },
      { userId: "u2", weight: 3333, amountMinor: 41329 },
      { userId: "u3", weight: 3334, amountMinor: 41342 }
    ]);
    expect(sum(rows)).toBe(124000);
  });

  it("accepts a zero percent participant", () => {
    const rows = splitPercent(1000, [
      { userId: "u1", basisPoints: 10000 },
      { userId: "u2", basisPoints: 0 }
    ]);
    expect(rows[1].amountMinor).toBe(0);
  });

  it("rejects percentages that do not total 100 percent", () => {
    expect(() =>
      splitPercent(1000, [
        { userId: "u1", basisPoints: 5000 },
        { userId: "u2", basisPoints: 4000 }
      ])
    ).toThrow(/100 percent/);
  });
});
