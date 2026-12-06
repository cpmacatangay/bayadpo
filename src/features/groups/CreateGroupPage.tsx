import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PageHeader } from "../../ui/layout/PageHeader";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Select, Textarea } from "../../ui/primitives/Controls";
import { useToast } from "../../ui/primitives/toastContext";
import { createGroup } from "./api";
import type { GroupSummary } from "./types";
import { groupTypeLabel } from "./groupStyle";

export function CreateGroupPage() {
  useDocumentTitle("Create a group · BayadPo");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [groupType, setGroupType] = useState<GroupSummary["group_type"]>("trip");
  const [simplify, setSimplify] = useState(true);
  const [emails, setEmails] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: createGroup,
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] })
      ]);
      toast("Group created. Add the first expense.");
      navigate(`/groups/${data.group.id}`, { replace: true });
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);
    setError(null);

    if (!name.trim()) {
      setNameError("Give the group a name.");
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    if (name.trim().length > 80) {
      setNameError("Use 80 characters or fewer.");
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }

    const memberEmails = emails
      .split(/[\n,]+/)
      .map((email) => email.trim())
      .filter(Boolean);

    mutation.mutate({ name: name.trim(), groupType, simplify, memberEmails });
  }

  return (
    <>
      <PageHeader
        title="Create a group"
        subtitle="A shared tab for a trip, a home, or the people you split with."
        actions={
          <Button variant="quiet" asChild>
            <Link to="/friends">Cancel</Link>
          </Button>
        }
      />

      <form className="card group-create" onSubmit={handleSubmit} noValidate>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <Field label="Group name" htmlFor="group-name" error={nameError}>
          <Input
            ref={nameRef}
            id="group-name"
            name="name"
            required
            placeholder="Baguio Trip"
            maxLength={80}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(null);
            }}
            aria-invalid={Boolean(nameError)}
            aria-describedby={describedBy("group-name", { error: Boolean(nameError) })}
          />
        </Field>

        <div className="group-create__row">
          <Field label="Kind of group" htmlFor="group-type">
            <Select
              id="group-type"
              name="type"
              value={groupType}
              onChange={(event) => setGroupType(event.target.value as GroupSummary["group_type"])}
            >
              {(Object.keys(groupTypeLabel) as GroupSummary["group_type"][]).map((key) => (
                <option key={key} value={key}>
                  {groupTypeLabel[key]}
                </option>
              ))}
            </Select>
          </Field>

          <label className="checkbox group-create__check">
            <input
              type="checkbox"
              name="simplify"
              checked={simplify}
              onChange={(event) => setSimplify(event.target.checked)}
            />
            <span>Simplify debts by default</span>
          </label>
        </div>

        <Field
          label="Members (optional)"
          htmlFor="group-members"
          hint="Use the email of an existing BayadPo account. Separate several with commas or new lines."
        >
          <Textarea
            id="group-members"
            name="members"
            rows={3}
            placeholder="ben@bayadpo.test, cy@bayadpo.test"
            value={emails}
            onChange={(event) => setEmails(event.target.value)}
          />
        </Field>

        <div className="group-create__actions">
          <Button variant="secondary" asChild>
            <Link to="/friends">Cancel</Link>
          </Button>
          <Button type="submit" isLoading={mutation.isPending} loadingLabel="Creating…">
            Create group
          </Button>
        </div>
        <p className="page-note">You can add more people from the group page after it exists.</p>
      </form>
    </>
  );
}
