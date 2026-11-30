import { useEffect } from "react";
import { normalizeError } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { ActivityItem } from "../activity/ActivityItem";
import { useSession } from "../auth/useSession";
import { useDashboard } from "../dashboard/useDashboard";

export function ActivityPage() {
  useDocumentTitle("Activity · BayadPo");
  const { data, isPending, error, refetch } = useDashboard();
  const { signOut } = useSession();

  useEffect(() => {
    if (error && normalizeError(error).code === "not_authenticated") void signOut();
  }, [error, signOut]);

  if (isPending) {
    return (
      <>
        <PageHeader title="Activity" subtitle="Loading what changed…" />
        <section className="card">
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

  if (!data) {
    return (
      <>
        <PageHeader title="Activity" subtitle="We couldn't load your activity." />
        <section className="card">
          <ErrorState
            title="Activity didn't load."
            description="The server didn't answer. Your data is safe; try again."
            onRetry={() => void refetch()}
          />
        </section>
      </>
    );
  }

  const viewer = { id: data.profile.id, display_name: data.profile.display_name };
  const palettes = buildPersonPalettes(
    [viewer, ...data.recent_activity.map((activity) => activity.actor)],
    viewer.id
  );

  return (
    <>
      <PageHeader
        title="Activity"
        subtitle="Expenses, payments, and comments across your groups."
      />
      <SectionCard
        title="Latest activity"
        meta={
          data.recent_activity.length === 0
            ? "Nothing yet"
            : `${data.recent_activity.length} ${data.recent_activity.length === 1 ? "event" : "events"}`
        }
        bodyClassName="card__body--flush"
      >
        {data.recent_activity.length === 0 ? (
          <EmptyState
            title="Nothing has happened yet."
            description="Your first expense, payment, or comment will appear here."
          />
        ) : (
          <ul className="activity-list" aria-label="Latest activity">
            {data.recent_activity.map((activity) => (
              <ActivityItem
                key={activity.id}
                activity={activity}
                wide
                palette={
                  palettes.get(activity.actor.id) ??
                  fallbackPersonPalette(activity.actor.id, activity.actor.display_name, viewer.id)
                }
              />
            ))}
          </ul>
        )}
      </SectionCard>
    </>
  );
}
