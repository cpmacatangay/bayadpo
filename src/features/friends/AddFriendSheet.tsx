import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmail("");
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
    setError(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Enter the email they use for BayadPo.");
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
        >
          <Input
            id="friend-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="ben@bayadpo.test"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
          />
        </Field>
      </form>
    </Sheet>
  );
}
