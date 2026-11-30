import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { formatNameList } from "../../lib/format";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { ErrorState } from "../../ui/primitives/Feedback";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import { useToast } from "../../ui/primitives/toastContext";
import { ActivityItem } from "../activity/ActivityItem";
import { useDashboard } from "../dashboard/useDashboard";
import { ExpenseRow } from "../expenses/ExpenseRow";
import { removeFriend } from "./api";
import { useFriend } from "./useFriend";
import { SettlementHistory } from "../settlements/SettlementHistory";
import { SettleSheet } from "../settlements/SettleSheet";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";

export function FriendDetailPage() {
  const { friendId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: dashboard } = useDashboard();
  const { data, isPending, isError, error, refetch } = useFriend(friendId ?? null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  useDocumentTitle(data ? `${data.friend.display_name} · BayadPo` : "Friend · BayadPo");

  const removeMutation = useMutation({
    mutationFn: () => removeFriend(friendId as string),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["friends"] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] })
      ]);
      toast("Friend removed.");
      navigate("/friends", { replace: true });
    },
    onError: (mutationError) => toast(errorMessage(mutationError))
  });

  if (isPending || !dashboard) {
    return (
      <>
        <PageHeader title="Friend" subtitle="Loading the shared balances…" />
        <section className="card" aria-busy="true">
          <div className="card__body">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
          </div>
        </section>
      </>
    );
  }

  if (isError || !data) {
    return (
      <>
        <PageHeader title="Friend" subtitle="We couldn't load this friend." />
        <section className="card">
          <ErrorState
            title="This friend didn't load."
            description={error ? errorMessage(error) : "Try again."}
            onRetry={() => void refetch()}
            secondary={
              <Button variant="secondary" asChild>
                <Link to="/friends">Back to friends</Link>
              </Button>
            }
          />
        </section>
      </>
    );
  }

  const viewer = { id: dashboard.profile.id, display_name: dashboard.profile.display_name };
  const friend = data.friend;
  const net = friend.net_minor;
  const palettes = buildPersonPalettes(
    [
      viewer,
      { id: friend.user_id, display_name: friend.display_name },
      ...data.activity.map((activity) => activity.actor)
    ],
    viewer.id
  );
  const heading =
    net > 0
      ? `${friend.display_name} owes you`
      : net < 0
        ? `You owe ${friend.display_name}`
        : "All square";
  const directCopy =
    data.direct_net_minor > 0
      ? `${friend.display_name} owes you`
      : data.direct_net_minor < 0
        ? `You owe ${friend.display_name}`
        : "No direct balance";
  const groupNames = formatNameList(data.groups.map((group) => group.name));
  const canRemove = net === 0;

  return (
    <>
      <PageHeader
        title={friend.display_name}
        subtitle={`${data.shared_group_count} shared ${data.shared_group_count === 1 ? "group" : "groups"} · ${directCopy.toLowerCase()}`}
        actions={
          <Button variant="secondary" onClick={() => setSettleOpen(true)}>
            Record payment
          </Button>
        }
      />

      <Link className="back-link" to="/friends">
        <Icon name="arrow-left" size={16} />
        Back to friends
      </Link>

      <div className="friend-detail">
        <section className="card friend-hero" aria-labelledby="friend-balance-title">
          <div className="friend-hero__copy">
            <p className="friend-hero__label" id="friend-balance-title">
              {heading}
            </p>
            <Money
              minor={Math.abs(net)}
              size="lg"
              tone={net > 0 ? "positive" : net < 0 ? "default" : "zero"}
            />
            <p className="friend-hero__meta">
              {net === 0
                ? "Nothing outstanding between you."
                : `Across ${data.shared_group_count === 1 ? "your shared group" : "your shared groups"} and direct expenses.`}
            </p>
          </div>
          <div className="friend-hero__stats">
            <div>
              <span className="friend-hero__stat-label">Direct</span>
              <Money
                minor={data.direct_net_minor}
                size="sm"
                tone={data.direct_net_minor === 0 ? "zero" : "default"}
              />
            </div>
            <div>
              <span className="friend-hero__stat-label">Shared groups</span>
              <span className="friend-hero__stat-value">{data.shared_group_count}</span>
            </div>
          </div>
          <div className="friend-hero__actions">
            <Button onClick={() => navigate(`/add?friendId=${friend.user_id}`)}>Add expense</Button>
            {net !== 0 ? (
              <Button variant="secondary" onClick={() => setSettleOpen(true)}>
                Settle up
              </Button>
            ) : null}
          </div>
        </section>

        <SectionCard
          title="Shared groups"
          meta={data.groups.length === 0 ? "None" : `${data.groups.length} shared`}
          bodyClassName="card__body--flush"
        >
          {data.groups.length === 0 ? (
            <p className="history-empty">
              You don't share a group yet. Direct expenses still work.
            </p>
          ) : (
            <ul className="list" aria-label="Shared groups">
              {data.groups.map((group) => {
                const pair = group.pair_net_minor;
                return (
                  <li className="list-row" key={group.id}>
                    <Link className="list-row__link" to={`/groups/${group.id}`}>
                      <span className="list-row__copy">
                        <span className="list-row__title">{group.name}</span>
                        <span className="list-row__meta">
                          {pair > 0
                            ? `${friend.display_name} owes you`
                            : pair < 0
                              ? `You owe ${friend.display_name}`
                              : "Settled in this group"}
                        </span>
                      </span>
                      <span className="list-row__value">
                        <Money
                          minor={pair}
                          size="sm"
                          tone={pair > 0 ? "positive" : pair < 0 ? "default" : "zero"}
                        />
                        <Icon name="chevron-right" size={15} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Shared expenses"
          meta={data.expenses.length === 0 ? "None yet" : `${data.expenses.length} recent`}
          bodyClassName="card__body--flush"
        >
          {data.expenses.length === 0 ? (
            <p className="history-empty">No direct expenses yet. Add one to start a balance.</p>
          ) : (
            <ul className="list expense-list" aria-label="Shared expenses">
              {data.expenses.map((expense) => (
                <ExpenseRow key={expense.id} expense={expense} viewerId={viewer.id} />
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Payment history"
          meta={`${data.settlements.length} recorded`}
          bodyClassName="card__body--flush"
        >
          <SettlementHistory
            settlements={data.settlements}
            viewerId={viewer.id}
            emptyCopy="No payments recorded between you two yet."
          />
        </SectionCard>

        <SectionCard
          title="Activity"
          meta={data.activity.length === 0 ? "Nothing yet" : `${data.activity.length} events`}
          bodyClassName="card__body--flush"
        >
          {data.activity.length === 0 ? (
            <p className="history-empty">Nothing has happened between you two yet.</p>
          ) : (
            <ul className="activity-list" aria-label="Shared activity">
              {data.activity.map((activity) => (
                <ActivityItem
                  key={activity.id}
                  activity={activity}
                  palette={
                    palettes.get(activity.actor.id) ??
                    fallbackPersonPalette(activity.actor.id, activity.actor.display_name, viewer.id)
                  }
                />
              ))}
            </ul>
          )}
        </SectionCard>

        <section className="card friend-remove">
          <div>
            <h2 className="settings__title">Remove friend</h2>
            <p className="settings__description">
              {canRemove
                ? "This removes the friendship. Shared group history stays intact."
                : "Settle every balance with this friend before removing them."}
            </p>
          </div>
          <Button variant="danger" onClick={() => setConfirmRemove(true)} disabled={!canRemove}>
            Remove friend
          </Button>
        </section>

        {groupNames ? <p className="page-note">Also together in {groupNames}.</p> : null}
      </div>

      <SettleSheet
        open={settleOpen}
        onOpenChange={setSettleOpen}
        viewer={dashboard.profile}
        friends={dashboard.settle_counterparties}
        presetFriendId={friend.user_id}
      />

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${friend.display_name}?`}
        description={`${friend.display_name} disappears from your friends list. Your shared groups and expenses stay.`}
        confirmLabel="Remove friend"
        onConfirm={() => removeMutation.mutate()}
        isPending={removeMutation.isPending}
        tone="danger"
      />
    </>
  );
}
