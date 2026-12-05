export const PAYMENT_QR_BUCKET = "payment-qr";
export const PAYMENT_QR_MAX_BYTES = 2 * 1024 * 1024;

const extensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp"
};

export function paymentQrExtension(type: string) {
  return extensions[type] ?? null;
}

export function validatePaymentQr(file: Pick<File, "type" | "size">) {
  if (!paymentQrExtension(file.type)) {
    return "Choose a PNG, JPEG, or WebP image.";
  }
  if (file.size > PAYMENT_QR_MAX_BYTES) {
    return "Keep the QR image under 2 MB.";
  }
  return null;
}
