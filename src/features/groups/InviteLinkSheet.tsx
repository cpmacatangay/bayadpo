import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { formatManilaDateTime } from "../../lib/format";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { createGroupInvite } from "./api";
import type { GroupData } from "./types";

type InviteLinkSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: GroupData;
};

export function InviteLinkSheet({ open, onOpenChange, data }: InviteLinkSheetProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [link, setLink] = useState<{ url: string; expires_at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLink(null);
    setEmail("");
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => createGroupInvite(data.group.id, email.trim() || undefined),
    onSuccess: (result) => {
      setLink({
        url: `${window.location.origin}/join/${result.token}`,
        expires_at: result.expires_at
      });
      setError(null);
      toast("Invite link created. It expires in 7 days.");
    },
    onError: (mutationError) => setError(errorMessage(mutationError))
  });

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      toast("Invite link copied.");
    } catch {
      toast("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Invite someone"
      description={`Share a link to “${data.group.name}”. Only existing BayadPo accounts can join.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {link ? (
            <Button onClick={() => void copyLink()}>Copy link</Button>
          ) : (
            <Button
              onClick={() => mutation.mutate()}
              isLoading={mutation.isPending}
              loadingLabel="Creating…"
            >
              Create invite link
            </Button>
          )}
        </>
      }
    >
      <div className="sheet-form">
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        {!link ? (
          <>
            <Field
              label="Send it to one email (optional)"
              htmlFor="invite-email"
              hint="Leave blank for a link anyone with an account can use."
            >
              <Input
                id="invite-email"
                type="email"
                placeholder="cy@bayadpo.test"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <p className="page-note">
              Creating a new link revokes the previous one. Links expire after 7 days.
            </p>
          </>
        ) : (
          <>
            <div className="invite-link">
              <span className="invite-link__label">Invite link</span>
              <code className="invite-link__value">{link.url}</code>
            </div>
            <p className="page-note">
              Expires {formatManilaDateTime(link.expires_at)}. Creating another link revokes this
              one.
            </p>
            <Button
              variant="quiet"
              size="sm"
              onClick={() => mutation.mutate()}
              isLoading={mutation.isPending}
              loadingLabel="Rotating…"
            >
              Rotate link
            </Button>
          </>
        )}
        <p className="page-note">
          Invites never reveal expenses or balances. You join the group only after accepting.
        </p>
      </div>
    </Sheet>
  );
}
