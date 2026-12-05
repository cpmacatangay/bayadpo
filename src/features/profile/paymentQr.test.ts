import { describe, expect, test } from "vitest";
import { paymentQrExtension, validatePaymentQr } from "./paymentQr";

describe("validatePaymentQr", () => {
  test("accepts a small PNG, JPEG, or WebP", () => {
    expect(paymentQrExtension("image/png")).toBe("png");
    expect(paymentQrExtension("image/jpeg")).toBe("jpg");
    expect(validatePaymentQr({ type: "image/webp", size: 1024 })).toBeNull();
  });

  test("rejects another type or a file over 2 MB", () => {
    expect(validatePaymentQr({ type: "image/svg+xml", size: 1024 })).toBe(
      "Choose a PNG, JPEG, or WebP image."
    );
    expect(validatePaymentQr({ type: "image/png", size: 2 * 1024 * 1024 + 1 })).toBe(
      "Keep the QR image under 2 MB."
    );
  });
});
