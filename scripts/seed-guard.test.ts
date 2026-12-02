import { describe, expect, it } from "vitest";
import { assertLocalSeedUrl } from "./seed-guard.mjs";

describe("assertLocalSeedUrl", () => {
  it("allows local Supabase URLs", () => {
    expect(() => assertLocalSeedUrl("http://127.0.0.1:55321")).not.toThrow();
    expect(() => assertLocalSeedUrl("http://localhost:55321")).not.toThrow();
  });

  it("refuses a remote URL by default", () => {
    expect(() => assertLocalSeedUrl("https://project.supabase.co")).toThrow(/non-local/);
  });

  it("allows an explicit remote override", () => {
    expect(() =>
      assertLocalSeedUrl("https://project.supabase.co", true)
    ).not.toThrow();
  });
});
