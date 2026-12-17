import { describe, expect, it } from "vitest";
import { clearAppStorage } from "./appStorage";

describe("clearAppStorage", () => {
  it("removes only app-owned localStorage keys", () => {
    window.localStorage.setItem("bayadpo:invite:g1", "token");
    window.localStorage.setItem("bayadpo:last-context", "group:g1");
    window.localStorage.setItem("supabase.auth.token", "session");
    clearAppStorage(window.localStorage);
    expect(window.localStorage.getItem("bayadpo:invite:g1")).toBeNull();
    expect(window.localStorage.getItem("bayadpo:last-context")).toBeNull();
    expect(window.localStorage.getItem("supabase.auth.token")).toBe("session");
    window.localStorage.clear();
  });
});
