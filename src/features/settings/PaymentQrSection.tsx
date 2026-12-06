import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { validatePaymentQr } from "../profile/paymentQr";
import { fetchPaymentQrUrl, removePaymentQr, uploadPaymentQr } from "../profile/paymentQrApi";

export function PaymentQrSection({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const queryKey = ["payment-qr", userId];
  const qr = useQuery({
    queryKey,
    queryFn: () => fetchPaymentQrUrl(userId),
    staleTime: 60_000
  });

  const upload = useMutation({
    mutationFn: uploadPaymentQr,
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey });
      toast("Payment QR updated.");
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  const remove = useMutation({
    mutationFn: removePaymentQr,
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey });
      toast("Payment QR removed.");
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  function choose(file: File | undefined) {
    if (!file) return;
    if (inputRef.current) inputRef.current.value = "";
    const validation = validatePaymentQr(file);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    upload.mutate(file);
  }

  return (
    <div className="settings__section">
      <div className="settings__intro">
        <h2 className="settings__title">Payment QR</h2>
        <p className="settings__description">
          The QR you use to receive money outside BayadPo. It is shown only to someone paying you.
        </p>
      </div>
      <div className="settings__panel">
        {qr.isPending ? (
          <p className="settings__hint">Loading your QR…</p>
        ) : qr.data ? (
          <button
            type="button"
            className="payment-qr__frame"
            aria-label="Preview your full payment QR"
            onClick={() => setPreviewOpen(true)}
          >
            <img
              className="payment-qr__image"
              src={qr.data}
              alt="Your payment QR"
              loading="lazy"
              decoding="async"
            />
          </button>
        ) : (
          <p className="settings__value">No payment QR uploaded.</p>
        )}
        {qr.isError ? (
          <p className="field__error" role="alert">
            We couldn't load your payment QR just now.
          </p>
        ) : null}
        {error ? (
          <p className="field__error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="settings__hint">
          PNG, JPEG or WebP, up to 2 MB. Tap the QR to see the full image.
        </p>
        <div className="settings__actions">
          <Button
            variant="secondary"
            isLoading={upload.isPending}
            loadingLabel="Uploading…"
            onClick={() => inputRef.current?.click()}
          >
            {qr.data ? "Replace QR" : "Upload QR"}
          </Button>
          {qr.data ? (
            <Button
              variant="quiet"
              isLoading={remove.isPending}
              loadingLabel="Removing…"
              onClick={() => remove.mutate()}
            >
              Remove
            </Button>
          ) : null}
        </div>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Payment QR image"
          tabIndex={-1}
          onChange={(event) => choose(event.target.files?.[0])}
        />
      </div>

      <Sheet
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="Your payment QR"
        description="The full image you uploaded."
        footer={
          <Button variant="secondary" onClick={() => setPreviewOpen(false)}>
            Close
          </Button>
        }
      >
        {qr.data ? (
          <img
            className="payment-qr__preview"
            src={qr.data}
            alt="Your full payment QR"
            loading="lazy"
            decoding="async"
          />
        ) : null}
      </Sheet>
    </div>
  );
}
