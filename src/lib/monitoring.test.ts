import { describe, expect, it } from "vitest";
import { redactInvitePaths, scrubBreadcrumb } from "./monitoring";

describe("monitoring redaction", () => {
  it("redacts invite tokens from navigation breadcrumb paths", () => {
    const breadcrumb = {
      message: "Navigation to /join/secret-token-123",
      data: {
        from: "/join/secret-token-123",
        to: "/auth/callback?next=%2Fjoin%2Fsecret-token-123",
        custom: ["/join/other-token"]
      }
    };
    expect(scrubBreadcrumb(breadcrumb)).toEqual({
      message: "Navigation to /join/[redacted]",
      data: {
        from: "/join/[redacted]",
        to: "/auth/callback?next=%2Fjoin%2F[redacted]",
        custom: ["/join/[redacted]"]
      }
    });
  });

  it("leaves ordinary URLs and non-string values intact", () => {
    expect(redactInvitePaths("/groups/123?tab=expenses")).toBe("/groups/123?tab=expenses");
    expect(redactInvitePaths(42)).toBe(42);
    expect(redactInvitePaths(null)).toBeNull();
  });
});
