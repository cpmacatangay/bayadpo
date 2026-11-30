import { describe, expect, it } from "vitest";
import { splitEqual } from "./splitEqual";

describe("splitEqual", () => {
  it("splits ₱100 three ways deterministically", () => {
    expect(splitEqual(10000, ["u2", "u1", "u3"])).toEqual([
      { userId: "u2", weight: 1, amountMinor: 3333 },
      { userId: "u1", weight: 1, amountMinor: 3334 },
      { userId: "u3", weight: 1, amountMinor: 3333 }
    ]);
  });

  it("gives a single participant the whole amount", () => {
    expect(splitEqual(4500, ["u1"])).toEqual([{ userId: "u1", weight: 1, amountMinor: 4500 }]);
  });

  it("ignores duplicate participant ids", () => {
    expect(splitEqual(1000, ["u1", "u1"])).toEqual([
      { userId: "u1", weight: 1, amountMinor: 1000 }
    ]);
  });

  it("sums back to the cost", () => {
    const result = splitEqual(99999, ["a", "b", "c", "d", "e"]);
    expect(result.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(99999);
  });
});
