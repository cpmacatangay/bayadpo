import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { addFriend } from "./api";

type AddFriendSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AddFriendSheet({ open, onOpenChange }: AddFriendSheetProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setEmail("");
    setEmailError(null);
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: addFriend,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["friends"] })
      ]);
      toast("Friend added.");
      onOpenChange(false);
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(null);
    setError(null);
    if (!email.trim() || !email.includes("@")) {
      setEmailError("Enter the email they use for BayadPo.");
      requestAnimationFrame(() => emailRef.current?.focus());
      return;
    }
    mutation.mutate(email.trim());
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add a friend"
      description="Friends can split direct expenses even before you share a group."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-friend-form"
            isLoading={mutation.isPending}
            loadingLabel="Adding…"
          >
            Add friend
          </Button>
        </>
      }
    >
      <form id="add-friend-form" className="sheet-form" onSubmit={handleSubmit} noValidate>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <Field
          label="Their email"
          htmlFor="friend-email"
          hint="They need an existing BayadPo account. No account data is revealed."
          error={emailError}
        >
          <Input
            ref={emailRef}
            id="friend-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            required
            placeholder="ben@bayadpo.test"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError(null);
              setError(null);
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={describedBy("friend-email", {
              hint: true,
              error: Boolean(emailError)
            })}
          />
        </Field>
      </form>
    </Sheet>
  );
}
