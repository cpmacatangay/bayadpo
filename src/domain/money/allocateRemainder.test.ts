import { describe, expect, it } from "vitest";
import { allocateRemainder } from "./allocateRemainder";

describe("allocateRemainder", () => {
  it("splits ₱100 three ways with the cent on the first id", () => {
    const result = allocateRemainder(10000, [
      { userId: "c", weight: 1 },
      { userId: "a", weight: 1 },
      { userId: "b", weight: 1 }
    ]);

    expect(result).toEqual([
      { userId: "c", weight: 1, amountMinor: 3333 },
      { userId: "a", weight: 1, amountMinor: 3334 },
      { userId: "b", weight: 1, amountMinor: 3333 }
    ]);
    expect(result.reduce((sum, row) => sum + row.amountMinor, 0)).toBe(10000);
  });

  it("preserves one centavo across the smallest split", () => {
    const result = allocateRemainder(1, [
      { userId: "a", weight: 1 },
      { userId: "b", weight: 1 },
      { userId: "c", weight: 1 }
    ]);

    expect(result.map((row) => row.amountMinor)).toEqual([1, 0, 0]);
  });

  it("gives the remainder to the largest fractional share", () => {
    const result = allocateRemainder(100, [
      { userId: "a", weight: 1 },
      { userId: "b", weight: 2 },
      { userId: "c", weight: 3 }
    ]);

    expect(result.map((row) => row.amountMinor)).toEqual([17, 33, 50]);
  });

  it("keeps a zero weight at zero and gives the rest to positive weights", () => {
    const result = allocateRemainder(101, [
      { userId: "a", weight: 0 },
      { userId: "b", weight: 1 }
    ]);

    expect(result.map((row) => row.amountMinor)).toEqual([0, 101]);
  });

  it("allocates zero honestly", () => {
    const result = allocateRemainder(0, [
      { userId: "a", weight: 1 },
      { userId: "b", weight: 1 }
    ]);

    expect(result.map((row) => row.amountMinor)).toEqual([0, 0]);
  });

  it("rejects impossible inputs", () => {
    expect(() => allocateRemainder(100, [])).toThrow(/participant/i);
    expect(() => allocateRemainder(100, [{ userId: "a", weight: 0 }])).toThrow(/positive weight/i);
    expect(() =>
      allocateRemainder(100, [
        { userId: "a", weight: 1 },
        { userId: "a", weight: 1 }
      ])
    ).toThrow(/unique/i);
    expect(() => allocateRemainder(-1, [{ userId: "a", weight: 1 }])).toThrow(/non-negative/i);
    expect(() => allocateRemainder(10, [{ userId: "a", weight: 1.5 }])).toThrow(/integer/i);
  });
});
