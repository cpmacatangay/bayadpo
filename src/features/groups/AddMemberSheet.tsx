import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { addGroupMember } from "./api";
import type { GroupData } from "./types";

type AddMemberSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: GroupData;
};

export function AddMemberSheet({ open, onOpenChange, data }: AddMemberSheetProps) {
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
    mutationFn: () => addGroupMember(data.group.id, email.trim()),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group", data.group.id] })
      ]);
      toast("Member added.");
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
    mutation.mutate();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add a member"
      description={`Invite an existing account to “${data.group.name}”.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-member-form"
            isLoading={mutation.isPending}
            loadingLabel="Adding…"
          >
            Add member
          </Button>
        </>
      }
    >
      <form id="add-member-form" className="sheet-form" onSubmit={handleSubmit} noValidate>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <Field
          label="Their email"
          htmlFor="member-email"
          hint="The account must already exist. A group holds up to 20 active members."
        >
          <Input
            id="member-email"
            type="email"
            autoComplete="email"
            placeholder="cy@bayadpo.test"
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
