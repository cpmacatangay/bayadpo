import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorMessage, normalizeError } from "../../lib/errors";
import { formatManilaDate, formatMemberCount } from "../../lib/format";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PageHeader } from "../../ui/layout/PageHeader";
import { Button } from "../../ui/primitives/Button";
import { ErrorState } from "../../ui/primitives/Feedback";
import { useToast } from "../../ui/primitives/toastContext";
import { acceptGroupInvite, fetchJoinPreview } from "./api";
import { groupTypeLabel } from "./groupStyle";

export function JoinGroupPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  useDocumentTitle("Join a group · BayadPo");

  const preview = useQuery({
    queryKey: ["join", token],
    queryFn: () => fetchJoinPreview(token as string),
    enabled: Boolean(token),
    retry: false
  });

  const mutation = useMutation({
    mutationFn: () => acceptGroupInvite(token as string),
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] })
      ]);
      toast("You joined the group.");
      navigate(`/groups/${data.group.id}`, { replace: true });
    },
    onError: (error) => toast(errorMessage(error))
  });

  if (preview.isPending) {
    return (
      <>
        <PageHeader title="Join a group" subtitle="Checking the invite…" />
        <section className="card" aria-busy="true">
          <div className="card__body">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
          </div>
        </section>
      </>
    );
  }

  if (preview.isError || !preview.data) {
    const normalized = preview.error ? normalizeError(preview.error) : null;
    const expired = normalized?.code === "invite_expired";
    return (
      <>
        <PageHeader title="Join a group" subtitle="This invite can't be used." />
        <section className="card">
          <ErrorState
            title={expired ? "This invite has expired." : "This invite isn't valid."}
            description={
              expired
                ? "Ask the person who invited you for a new link. Links last 7 days."
                : errorMessage(preview.error)
            }
            secondary={
              <Button variant="secondary" asChild>
                <Link to="/">Back to Home</Link>
              </Button>
            }
          />
        </section>
      </>
    );
  }

  const group = preview.data.group;

  return (
    <>
      <PageHeader
        title={`Join ${group.name}`}
        subtitle={`${groupTypeLabel[group.group_type]} · ${formatMemberCount(group.member_count)}`}
        actions={
          <Button variant="quiet" asChild>
            <Link to="/">Not now</Link>
          </Button>
        }
      />
      <section className="card join-card">
        <div className="join-card__copy">
          <h2 className="settings__title">
            {group.inviter_name} invited you to “{group.name}”.
          </h2>
          <p className="settings__description">
            You'll see the group's expenses, balances, and activity. Accepting also adds{" "}
            {group.inviter_name} to your friends, so you can split directly later. BayadPo records
            payments; it never moves money.
          </p>
          <p className="page-note">
            Invite expires{" "}
            {formatManilaDate(group.expires_at, {
              month: "long",
              day: "numeric",
              year: "numeric"
            })}
            .
          </p>
        </div>
        <div className="join-card__actions">
          {preview.data.already_member ? (
            <Button asChild>
              <Link to={`/groups/${group.id}`}>Open the group</Link>
            </Button>
          ) : (
            <Button
              onClick={() => mutation.mutate()}
              isLoading={mutation.isPending}
              loadingLabel="Joining…"
            >
              Join group
            </Button>
          )}
        </div>
      </section>
    </>
  );
}
