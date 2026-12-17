import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { Money } from "../../ui/primitives/Money";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { useSession } from "../auth/useSession";
import { closeAccount, fetchAccountClosureStatus } from "./api";

type CloseAccountSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CloseAccountSheet({ open, onOpenChange }: CloseAccountSheetProps) {
  const navigate = useNavigate();
  const { signOut } = useSession();
  const { toast } = useToast();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const confirmationRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmation("");
    setError(null);
  }, [open]);

  const status = useQuery({
    queryKey: ["account-closure"],
    queryFn: fetchAccountClosureStatus,
    enabled: open,
    staleTime: 0
  });

  const mutation = useMutation({
    mutationFn: closeAccount,
    onSuccess: async () => {
      toast("Your account is closed.");
      await signOut();
      navigate("/login", { replace: true });
    },
    onError: (mutationError) => {
      setError(errorMessage(mutationError));
      requestAnimationFrame(() => confirmationRef.current?.focus());
    }
  });

  const canClose = status.data?.can_close === true;
  const confirmed = confirmation.trim().toUpperCase() === "CLOSE";

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Close your account"
      description="This anonymizes your profile, removes you from active groups, and deletes your sign-in. It cannot be undone."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Keep my account
          </Button>
          <Button
            variant="danger"
            onClick={() => mutation.mutate()}
            isLoading={mutation.isPending}
            loadingLabel="Closing…"
            disabled={!canClose || !confirmed}
          >
            Close account
          </Button>
        </>
      }
    >
      <div className="sheet-form">
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        {status.isPending ? (
          <p className="settle-form__empty">Checking your balances…</p>
        ) : status.isError ? (
          <p className="form-error" role="alert">
            {errorMessage(status.error)}
          </p>
        ) : status.data ? (
          <>
            <div className="closure-status">
              <div>
                <span className="closure-status__label">Net</span>
                <Money
                  minor={status.data.net_minor}
                  size="sm"
                  tone={status.data.net_minor === 0 ? "zero" : "default"}
                />
              </div>
              <div>
                <span className="closure-status__label">You're owed</span>
                <Money minor={status.data.owed_minor} size="sm" />
              </div>
              <div>
                <span className="closure-status__label">You owe</span>
                <Money minor={status.data.owing_minor} size="sm" />
              </div>
            </div>

            {canClose ? (
              <>
                <p className="page-note" id="close-confirmation-hint">
                  You have no open balances and no shared group depends on you as owner. Type CLOSE
                  to confirm.
                </p>
                <Field label="Confirmation" htmlFor="close-confirmation">
                  <Input
                    ref={confirmationRef}
                    id="close-confirmation"
                    name="confirmation"
                    required
                    enterKeyHint="done"
                    value={confirmation}
                    placeholder="CLOSE"
                    autoComplete="off"
                    onChange={(event) => {
                      setConfirmation(event.target.value);
                      setError(null);
                    }}
                    aria-invalid={Boolean(error)}
                    aria-describedby="close-confirmation-hint"
                  />
                </Field>
              </>
            ) : (
              <div className="closure-blockers">
                <p className="closure-blockers__title">Close these first</p>
                {status.data.net_minor !== 0 || status.data.has_open_pair_debts ? (
                  <p>
                    Settle every pairwise balance until nothing is outstanding. Your net can be
                    ₱0.00 while you still owe one person and are owed by another.
                  </p>
                ) : null}
                {status.data.owned_groups.length > 0 ? (
                  <div>
                    <p>Archive or hand over these groups you own:</p>
                    <ul>
                      {status.data.owned_groups.map((group) => (
                        <li key={group.id}>{group.name}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}

            <p className="page-note">
              Closing removes friendships and active memberships, archives solo groups, and deletes
              your sign-in and Google profile data. Shared expenses and settlements stay in the
              record as “Former member”.
            </p>
          </>
        ) : null}
      </div>
    </Sheet>
  );
}
