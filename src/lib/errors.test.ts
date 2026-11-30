import { describe, expect, it } from "vitest";
import { AppError, normalizeError } from "./errors";

describe("normalizeError", () => {
  it("keeps an AppError as-is", () => {
    const error = new AppError("conflict", "That already exists.");
    expect(normalizeError(error)).toBe(error);
  });

  it("surfaces the server detail for an RPC app error", () => {
    const error = normalizeError({
      code: "P0001",
      message: "validation_failed",
      details: "Cost must be greater than zero.",
      hint: "{}"
    });

    expect(error.code).toBe("validation_failed");
    expect(error.message).toBe("Cost must be greater than zero.");
  });

  it("falls back to a named message when an app error has no detail", () => {
    const error = normalizeError({ code: "P0001", message: "not_found" });
    expect(error.code).toBe("not_found");
    expect(error.message).toBe("That record isn't available.");
  });

  it("maps an expired session", () => {
    expect(normalizeError({ code: "PGRST301", message: "JWT expired" }).code).toBe(
      "not_authenticated"
    );
  });

  it("maps a network failure to offline", () => {
    expect(normalizeError(new TypeError("Failed to fetch")).code).toBe("offline");
  });

  it("keeps an unexpected message on internal errors", () => {
    const error = normalizeError(new Error("Unexpected boom"));
    expect(error.code).toBe("internal");
    expect(error.message).toBe("Unexpected boom");
  });
});
