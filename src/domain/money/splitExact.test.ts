import { describe, expect, it } from "vitest";
import { splitExact } from "./splitExact";

describe("splitExact", () => {
  it("keeps the amounts the payer typed when they sum to the cost", () => {
    expect(
      splitExact(124000, [
        { userId: "u1", amountMinor: 40000 },
        { userId: "u2", amountMinor: 50000 },
        { userId: "u3", amountMinor: 34000 }
      ])
    ).toEqual([
      { userId: "u1", weight: 40000, amountMinor: 40000 },
      { userId: "u2", weight: 50000, amountMinor: 50000 },
      { userId: "u3", weight: 34000, amountMinor: 34000 }
    ]);
  });

  it("allows a zero share", () => {
    expect(
      splitExact(1000, [
        { userId: "u1", amountMinor: 1000 },
        { userId: "u2", amountMinor: 0 }
      ])[1].amountMinor
    ).toBe(0);
  });

  it("rejects amounts that do not add up", () => {
    expect(() =>
      splitExact(1000, [
        { userId: "u1", amountMinor: 500 },
        { userId: "u2", amountMinor: 400 }
      ])
    ).toThrow(/sum exactly/);
  });

  it("rejects a single participant", () => {
    expect(() => splitExact(1000, [{ userId: "u1", amountMinor: 1000 }])).toThrow(
      /two participants/
    );
  });
});
