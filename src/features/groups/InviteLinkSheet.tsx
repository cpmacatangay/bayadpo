import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "../../lib/errors";
import { formatManilaDateTime } from "../../lib/format";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Sheet } from "../../ui/primitives/Sheet";
import { useToast } from "../../ui/primitives/toastContext";
import { createGroupInvite } from "./api";
import type { GroupData } from "./types";

type InviteLinkSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: GroupData;
};

type InviteLink = { url: string; expires_at: string };

function storageKey(groupId: string) {
  return `bayadpo:invite:${groupId}`;
}

// shortcut: the link is retained on this device only; the server stores a hash,
// so cross-device reuse needs a secure server-side retrieval path.
function readStoredLink(groupId: string): InviteLink | null {
  try {
    const raw = localStorage.getItem(storageKey(groupId));
    if (!raw) return null;
    const link = JSON.parse(raw) as InviteLink;
    if (!link.url || Date.parse(link.expires_at) <= Date.now()) {
      localStorage.removeItem(storageKey(groupId));
      return null;
    }
    return link;
  } catch {
    return null;
  }
}

function storeLink(groupId: string, link: InviteLink) {
  try {
    localStorage.setItem(storageKey(groupId), JSON.stringify(link));
  } catch {
    // Private mode can block storage; the link still works for this session.
  }
}

export function InviteLinkSheet({ open, onOpenChange, data }: InviteLinkSheetProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [link, setLink] = useState<InviteLink | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLink(readStoredLink(data.group.id));
    setEmail("");
    setError(null);
  }, [data.group.id, open]);

  const mutation = useMutation({
    mutationFn: () => createGroupInvite(data.group.id, email.trim() || undefined),
    onSuccess: (result) => {
      const next = {
        url: `${window.location.origin}/join/${result.token}`,
        expires_at: result.expires_at
      };
      setLink(next);
      storeLink(data.group.id, next);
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
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="cy@bayadpo.test"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-describedby={describedBy("invite-email", { hint: true })}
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
              Expires {formatManilaDateTime(link.expires_at)}. Links work once; rotate if someone
              already joined.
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
