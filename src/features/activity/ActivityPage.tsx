import { useEffect } from "react";
import { normalizeError } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { ActivityItem } from "../activity/ActivityItem";
import { useActivity } from "../activity/useActivity";
import { useSession } from "../auth/useSession";
import { useDashboard } from "../dashboard/useDashboard";

export function ActivityPage() {
  useDocumentTitle("Activity · BayadPo");
  const { data: dashboard, isPending: dashboardPending, error: dashboardError } = useDashboard();
  const activity = useActivity();
  const { signOut } = useSession();
  const error = dashboardError ?? activity.error;

  useEffect(() => {
    if (error && normalizeError(error).code === "not_authenticated") void signOut();
  }, [error, signOut]);

  if (dashboardPending || activity.isPending) {
    return (
      <>
        <PageHeader title="Activity" subtitle="Loading what changed…" />
        <section className="card" aria-busy="true">
          <div className="card__body">
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
          </div>
        </section>
      </>
    );
  }

  if (!dashboard || activity.isError) {
    return (
      <>
        <PageHeader title="Activity" subtitle="We couldn't load your activity." />
        <section className="card">
          <ErrorState
            title="Activity didn't load."
            description={
              error && normalizeError(error).code === "offline"
                ? "You're offline. Reconnect, then try again."
                : "The server didn't answer. Your data is safe; try again."
            }
            onRetry={() => void activity.refetch()}
          />
        </section>
      </>
    );
  }

  const items = activity.data.pages.flatMap((page) => page.items);
  const viewer = { id: dashboard.profile.id, display_name: dashboard.profile.display_name };
  const palettes = buildPersonPalettes([viewer, ...items.map((item) => item.actor)], viewer.id);

  return (
    <>
      <PageHeader
        title="Activity"
        subtitle="Expenses, payments, and comments across your groups."
      />
      <SectionCard
        title="Latest activity"
        meta={
          items.length === 0
            ? "Nothing yet"
            : `${items.length} ${items.length === 1 ? "event" : "events"}`
        }
        bodyClassName="card__body--flush"
        footer={
          activity.hasNextPage ? (
            <>
              <span className="card__footer-copy">Newest first. Older events load next.</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void activity.fetchNextPage()}
                isLoading={activity.isFetchingNextPage}
                loadingLabel="Loading…"
              >
                Load older activity
              </Button>
            </>
          ) : null
        }
      >
        {items.length === 0 ? (
          <EmptyState
            title="Nothing has happened yet."
            description="Your first expense, payment, or comment will appear here."
          />
        ) : (
          <ul className="activity-list" aria-label="Latest activity">
            {items.map((item) => (
              <ActivityItem
                key={item.id}
                activity={item}
                wide
                palette={
                  palettes.get(item.actor.id) ??
                  fallbackPersonPalette(item.actor.id, item.actor.display_name, viewer.id)
                }
              />
            ))}
          </ul>
        )}
      </SectionCard>
    </>
  );
}
