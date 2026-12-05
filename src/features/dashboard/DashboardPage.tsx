import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { normalizeError } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette, type PersonRef } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { Icon } from "../../ui/primitives/Icon";
import { useToast } from "../../ui/primitives/toastContext";
import { ActivityItem } from "../activity/ActivityItem";
import { BalanceTicket } from "../balances/BalanceTicket";
import { SettleNext } from "../balances/SettleNext";
import { useSession } from "../auth/useSession";
import { FriendRow } from "../friends/FriendRow";
import { GroupRow } from "../groups/GroupRow";
import { SettleSheet } from "../settlements/SettleSheet";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { useDashboard } from "./useDashboard";

export function DashboardPage() {
  useDocumentTitle("Home · BayadPo");
  const { data, isPending, isError, error, refetch } = useDashboard();
  const { signOut } = useSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleFriendId, setSettleFriendId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!error) return;
    if (normalizeError(error).code === "not_authenticated") {
      void signOut();
    }
  }, [error, signOut]);

  if (isPending) return <DashboardSkeleton />;

  if (!data) {
    const normalized = error ? normalizeError(error) : null;
    const offline = normalized?.code === "offline";

    return (
      <>
        <PageHeader title="Home" subtitle="We couldn't load your balances." />
        <section className="card">
          <ErrorState
            title="Home didn't load."
            description={
              offline
                ? "You're offline. Reconnect, then try again."
                : "The server didn't answer. Your data is safe; try again."
            }
            onRetry={() => void refetch()}
            retryLabel="Try again"
          />
        </section>
      </>
    );
  }

  const viewer: PersonRef = { id: data.profile.id, display_name: data.profile.display_name };
  const people: PersonRef[] = [
    viewer,
    ...data.friends.map((friend) => ({ id: friend.user_id, display_name: friend.display_name })),
    ...data.settle_counterparties.map((person) => ({
      id: person.user_id,
      display_name: person.display_name
    })),
    ...data.recent_activity.map((activity) => activity.actor)
  ];
  const palettes = buildPersonPalettes(people, viewer.id);
  const firstName = data.profile.display_name.split(/\s+/)[0] || data.profile.display_name;

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    const result = await refetch();
    setRefreshing(false);
    if (result.isError) {
      toast("We couldn't refresh just now. Showing the last balances.");
    } else {
      toast("Balances refreshed.");
    }
  }

  return (
    <>
      <PageHeader
        title="Home"
        subtitle={`Kumusta, ${firstName}. Here's where your shared expenses stand right now.`}
        actions={
          <button
            className="icon-button"
            type="button"
            onClick={() => void handleRefresh()}
            aria-label="Refresh balances"
            title="Refresh balances"
            disabled={refreshing}
          >
            <Icon name="refresh" size={18} />
          </button>
        }
      />

      {isError ? (
        <div className="refresh-warning" role="status">
          <span>We couldn't refresh just now. Showing the last balances.</span>
          <button
            type="button"
            className="refresh-warning__action"
            onClick={() => void handleRefresh()}
          >
            Try again
          </button>
        </div>
      ) : null}

      <div className="dashboard">
        <div className="dashboard__hero">
          <BalanceTicket
            totals={data.totals}
            friends={data.settle_counterparties}
            groupCount={data.groups.length}
            onAddExpense={() => navigate("/add")}
            onSettle={
              data.settle_counterparties.some((friend) => friend.net_minor !== 0)
                ? () => {
                    setSettleFriendId(null);
                    setSettleOpen(true);
                  }
                : undefined
            }
          />

          <SettleNext
            profile={data.profile}
            friends={data.settle_counterparties}
            palettes={palettes}
            onSettle={(friendId) => {
              setSettleFriendId(friendId);
              setSettleOpen(true);
            }}
          />
        </div>

        <div
          className={`dashboard__lower${data.recent_activity.length === 0 ? " dashboard__lower--sparse" : ""}`}
        >
          <div className="dashboard__stack">
            <SectionCard
              title="Groups"
              meta={`${data.groups.length} active`}
              bodyClassName="card__body--flush"
            >
              {data.groups.length === 0 ? (
                <EmptyState
                  title="No groups yet."
                  description="When you join or create a group, its shared tab will show here."
                  action={
                    <Button asChild>
                      <Link to="/groups/new">Create a group</Link>
                    </Button>
                  }
                />
              ) : (
                <ul className="list" aria-label="Your groups">
                  {data.groups.map((group) => (
                    <GroupRow key={group.id} group={group} />
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard
              title="Friends"
              meta={`${data.friends.length} ${data.friends.length === 1 ? "friend" : "friends"}`}
              className="friends-card"
              bodyClassName="card__body--flush"
              footer={
                <>
                  <span className="card__footer-copy">Everyone you split with.</span>
                  <Link className="card__link" to="/friends">
                    Open friends
                    <Icon name="chevron-right" size={15} />
                  </Link>
                </>
              }
            >
              {data.friends.length === 0 ? (
                <EmptyState
                  title="No friends yet."
                  description="Friends you split with directly will appear here once you add them."
                />
              ) : (
                <ul className="list" aria-label="Your friends">
                  {data.friends.slice(0, 5).map((friend) => (
                    <FriendRow
                      key={friend.user_id}
                      friend={friend}
                      palette={
                        palettes.get(friend.user_id) ??
                        fallbackPersonPalette(friend.user_id, friend.display_name, viewer.id)
                      }
                    />
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title="Recent activity"
            meta={
              data.recent_activity.length === 0
                ? "Nothing yet"
                : `Last ${Math.min(4, data.recent_activity.length)}`
            }
            className="activity-card"
            bodyClassName="card__body--flush"
            footer={
              data.recent_activity.length > 0 ? (
                <>
                  <span className="card__footer-copy">Every shared event.</span>
                  <Link className="card__link" to="/activity">
                    Open activity
                    <Icon name="chevron-right" size={15} />
                  </Link>
                </>
              ) : null
            }
          >
            {data.recent_activity.length === 0 ? (
              <EmptyState
                title="Nothing has happened yet."
                description="Your first expense, payment, or comment will appear here."
              />
            ) : (
              <ul className="activity-list" aria-label="Recent activity">
                {data.recent_activity.slice(0, 4).map((activity) => (
                  <ActivityItem
                    key={activity.id}
                    activity={activity}
                    palette={
                      palettes.get(activity.actor.id) ??
                      fallbackPersonPalette(
                        activity.actor.id,
                        activity.actor.display_name,
                        viewer.id
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <SettleSheet
        open={settleOpen}
        onOpenChange={(open) => {
          setSettleOpen(open);
          if (!open) setSettleFriendId(null);
        }}
        viewer={data.profile}
        friends={data.settle_counterparties}
        presetFriendId={settleFriendId}
      />
    </>
  );
}
