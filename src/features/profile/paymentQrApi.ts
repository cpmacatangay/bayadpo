import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import { PAYMENT_QR_BUCKET, paymentQrExtension, validatePaymentQr } from "./paymentQr";

export async function fetchPaymentQrUrl(userId: string): Promise<string | null> {
  const { data: path, error } = await supabase.rpc("get_payment_qr", { p_user: userId });
  if (error) throw normalizeError(error);
  if (!path) return null;

  const { data, error: signError } = await supabase.storage
    .from(PAYMENT_QR_BUCKET)
    .createSignedUrl(path, 300);
  if (signError) throw normalizeError(signError);
  if (!data?.signedUrl) {
    throw new AppError("internal", "The payment QR came back without a URL.");
  }
  return data.signedUrl;
}

export async function uploadPaymentQr(file: File): Promise<void> {
  const validation = validatePaymentQr(file);
  if (validation) throw new AppError("validation_failed", validation);

  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) throw new AppError("not_authenticated", "Please sign in again.");

  const extension = paymentQrExtension(file.type);
  if (!extension) throw new AppError("validation_failed", "Unsupported QR image type.");

  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from(PAYMENT_QR_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw normalizeError(uploadError);

  const { data: oldPath, error: rpcError } = await supabase.rpc("set_payment_qr", {
    p_path: path
  });
  if (rpcError) {
    await supabase.storage.from(PAYMENT_QR_BUCKET).remove([path]);
    throw normalizeError(rpcError);
  }

  if (oldPath) {
    await supabase.storage.from(PAYMENT_QR_BUCKET).remove([oldPath]);
  }
}

export async function removePaymentQr(): Promise<void> {
  const { data: oldPath, error } = await supabase.rpc("clear_payment_qr");
  if (error) throw normalizeError(error);

  if (oldPath) {
    await supabase.storage.from(PAYMENT_QR_BUCKET).remove([oldPath]);
  }
}
