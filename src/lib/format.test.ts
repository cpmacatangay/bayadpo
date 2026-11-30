import { describe, expect, it } from "vitest";
import {
  formatManilaDate,
  formatMemberCount,
  formatMinorInput,
  formatMoney,
  formatMoneyLabel,
  formatMoneyParts,
  formatRelativeTime,
  parseMoneyToMinor,
  todayManilaISO
} from "./format";

describe("money formatting", () => {
  it("splits pesos and centavos for the display face", () => {
    expect(formatMoneyParts(123456)).toEqual({
      negative: false,
      symbol: "₱",
      integer: "1,234",
      fraction: "56",
      currency: "PHP"
    });
  });

  it("keeps the sign and the narrow peso symbol", () => {
    expect(formatMoney(123456)).toBe("₱1,234.56");
    expect(formatMoney(-38333)).toBe("-₱383.33");
    expect(formatMoney(0)).toBe("₱0.00");
  });

  it("spells an amount out for assistive tech", () => {
    expect(formatMoneyLabel(38333)).toBe("383.33 Philippine pesos");
    expect(formatMoneyLabel(-4300)).toBe("minus 43.00 Philippine pesos");
  });

  it("formats editable money and parses it back without losing centavos", () => {
    expect(formatMinorInput(123456)).toBe("1,234.56");
    expect(formatMinorInput(null)).toBe("");
    expect(parseMoneyToMinor("₱1,234.5")).toBe(123450);
    expect(parseMoneyToMinor("0.05")).toBe(5);
    expect(parseMoneyToMinor("")).toBeNull();
    expect(parseMoneyToMinor("1.234")).toBeNull();
    expect(parseMoneyToMinor("abc")).toBeNull();
  });
});

describe("dates and counts", () => {
  it("formats in Manila time, not the viewer's local zone", () => {
    expect(formatManilaDate("2026-11-30T16:30:00Z", { month: "short", day: "numeric" })).toBe(
      "Dec 1"
    );
    expect(todayManilaISO(new Date("2026-11-30T16:30:00Z"))).toBe("2026-12-01");
  });

  it("shows compact relative time", () => {
    const now = new Date("2026-11-30T10:00:00Z");
    expect(formatRelativeTime("2026-11-30T09:59:40Z", now)).toBe("just now");
    expect(formatRelativeTime("2026-11-30T08:21:00Z", now)).toBe("1h ago");
    expect(formatRelativeTime("2026-11-29T08:21:00Z", now)).toBe("1d ago");
    expect(formatRelativeTime("2026-11-01T08:21:00Z", now)).toBe("Nov 1");
  });

  it("names a count with its noun", () => {
    expect(formatMemberCount(1)).toBe("1 person");
    expect(formatMemberCount(3)).toBe("3 people");
  });
});
