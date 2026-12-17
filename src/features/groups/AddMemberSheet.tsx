import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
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
    setEmailError(null);
    setError(null);
    if (!email.trim() || !email.includes("@")) {
      setEmailError("Enter the email they use for BayadPo.");
      requestAnimationFrame(() => emailRef.current?.focus());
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
          hint="The account must already exist. A group holds up to 20 active members. Only the owner can re-add a removed member."
          error={emailError}
        >
          <Input
            ref={emailRef}
            id="member-email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            required
            placeholder="cy@bayadpo.test"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError(null);
              setError(null);
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={describedBy("member-email", {
              hint: true,
              error: Boolean(emailError)
            })}
          />
        </Field>
      </form>
    </Sheet>
  );
}
