import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { normalizeError } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { Money } from "../../ui/primitives/Money";
import { useSession } from "../auth/useSession";
import { useDashboard } from "../dashboard/useDashboard";
import { AddFriendSheet } from "./AddFriendSheet";
import { FriendRow } from "./FriendRow";

export function FriendsPage() {
  useDocumentTitle("Friends · BayadPo");
  const { data, isPending, error, refetch } = useDashboard();
  const { signOut } = useSession();
  const [addFriendOpen, setAddFriendOpen] = useState(false);

  useEffect(() => {
    if (error && normalizeError(error).code === "not_authenticated") void signOut();
  }, [error, signOut]);

  if (isPending) {
    return (
      <>
        <PageHeader title="Friends" subtitle="Loading your friends…" />
        <section className="card">
          <div className="card__body">
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
          </div>
        </section>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Friends" subtitle="We couldn't load your friends." />
        <section className="card">
          <ErrorState
            title="Friends didn't load."
            description="The server didn't answer. Your data is safe; try again."
            onRetry={() => void refetch()}
          />
        </section>
      </>
    );
  }

  const viewer = { id: data.profile.id, display_name: data.profile.display_name };
  const palettes = buildPersonPalettes(
    [
      viewer,
      ...data.friends.map((friend) => ({ id: friend.user_id, display_name: friend.display_name }))
    ],
    viewer.id
  );
  const creditors = data.friends.filter((friend) => friend.net_minor > 0).length;
  const debtors = data.friends.filter((friend) => friend.net_minor < 0).length;
  const meta =
    creditors === 0 && debtors === 0
      ? "All square"
      : [
          creditors > 0 ? `${creditors} ${creditors === 1 ? "owes" : "owe"} you` : "",
          debtors > 0 ? `${debtors} you owe` : ""
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <>
      <PageHeader
        title="Friends"
        subtitle="Everyone you split with directly or through a group."
        actions={
          data.friends.length > 0 ? (
            <Button onClick={() => setAddFriendOpen(true)}>Add friend</Button>
          ) : undefined
        }
      />
      <div className="friends-layout">
        <div className="friends-main">
          <SectionCard
            title="All friends"
            meta={meta}
            bodyClassName="card__body--flush"
            action={
              <Button variant="quiet" size="sm" asChild>
                <Link to="/groups/new">New group</Link>
              </Button>
            }
          >
            {data.friends.length === 0 ? (
              <EmptyState
                title="No friends yet."
                description="When you add a friend, your direct balances will show here."
                action={
                  <Button onClick={() => setAddFriendOpen(true)}>Add your first friend</Button>
                }
              />
            ) : (
              <>
                <div className="friend-table-head" aria-hidden="true">
                  <span />
                  <span>Friend</span>
                  <span>Shared groups</span>
                  <span>Balance</span>
                </div>
                <ul className="list" aria-label="All friends">
                  {data.friends.map((friend) => (
                    <FriendRow
                      key={friend.user_id}
                      friend={friend}
                      wide
                      palette={
                        palettes.get(friend.user_id) ??
                        fallbackPersonPalette(friend.user_id, friend.display_name, viewer.id)
                      }
                    />
                  ))}
                </ul>
              </>
            )}
          </SectionCard>

          <SectionCard title="Your circle" className="friends-stats">
            <dl className="friends-stats__grid">
              <div>
                <dt>Friends</dt>
                <dd>{data.friends.length}</dd>
              </div>
              <div>
                <dt>Groups</dt>
                <dd>{data.groups.length}</dd>
              </div>
              <div>
                <dt>Owed to you</dt>
                <dd>
                  <Money minor={data.totals.owed_minor} size="sm" />
                </dd>
              </div>
              <div>
                <dt>You owe</dt>
                <dd>
                  <Money minor={data.totals.owing_minor} size="sm" />
                </dd>
              </div>
            </dl>
          </SectionCard>
        </div>

        <SectionCard title="How balances work" className="friends-help">
          <ul className="friends-help__list">
            <li>
              <strong>Direct expenses</strong>
              <span>Just between you and one friend.</span>
            </li>
            <li>
              <strong>Groups</strong>
              <span>Every group expense rolls into that group's shared tab.</span>
            </li>
            <li>
              <strong>Payments</strong>
              <span>Recording one changes only the pair who actually paid.</span>
            </li>
          </ul>
        </SectionCard>
      </div>

      <AddFriendSheet open={addFriendOpen} onOpenChange={setAddFriendOpen} />
    </>
  );
}
