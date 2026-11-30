import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./authErrors";
import { avatarUrlForUser, displayNameForUser } from "./displayName";
import { safeNextPath } from "./safeNext";

function user(metadata: Record<string, unknown>, email = "person@bayadpo.ph") {
  return { user_metadata: metadata, email } as never;
}

describe("safeNextPath", () => {
  it("keeps a same-site path", () => {
    expect(safeNextPath("/friends?tab=all")).toBe("/friends?tab=all");
  });

  it("rejects external and protocol-relative URLs", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
  });

  it("falls back to the home tab", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("")).toBe("/");
  });
});

describe("displayNameForUser", () => {
  it("prefers display_name, then full_name, then name", () => {
    expect(displayNameForUser(user({ display_name: "Ada" }))).toBe("Ada");
    expect(displayNameForUser(user({ full_name: "Ada Lovelace" }))).toBe("Ada Lovelace");
    expect(displayNameForUser(user({ name: "Ada L." }))).toBe("Ada L.");
  });

  it("falls back to the email prefix", () => {
    expect(displayNameForUser(user({}, "ada@bayadpo.test"))).toBe("ada");
  });

  it("keeps only HTTPS avatars", () => {
    expect(avatarUrlForUser(user({ picture: "https://images.bayadpo.ph/a.png" }))).toBe(
      "https://images.bayadpo.ph/a.png"
    );
    expect(avatarUrlForUser(user({ avatar_url: "http://images.bayadpo.ph/a.png" }))).toBeNull();
  });
});

describe("authErrorMessage", () => {
  it("names an unavailable Google provider without leaking the provider error", () => {
    const error = authErrorMessage({
      message: "provider is not enabled",
      code: "validation_failed"
    });
    expect(error.message).toBe(
      "Google sign-in isn't available right now. Use your email and password instead."
    );
  });
});
