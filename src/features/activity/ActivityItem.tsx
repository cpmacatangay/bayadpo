import type { TilePalette } from "../../ui/people";
import type { DashboardActivity } from "../dashboard/types";
import { formatManilaDateTime, formatRelativeTime } from "../../lib/format";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";

type ActivityItemProps = {
  activity: DashboardActivity;
  palette: TilePalette;
  wide?: boolean;
};

export function ActivityItem({ activity, palette, wide = false }: ActivityItemProps) {
  const context = activity.group_name ?? "Direct";
  const time = new Date(activity.created_at);
  const timestamp = Number.isNaN(time.getTime()) ? "" : formatRelativeTime(activity.created_at);
  const title = Number.isNaN(time.getTime())
    ? undefined
    : formatManilaDateTime(activity.created_at);
  const startsWithActor = activity.summary.startsWith(`${activity.actor.display_name} `);
  const contextLabel = startsWithActor ? context : `${activity.actor.display_name} · ${context}`;

  return (
    <li className={["activity-row", wide ? "activity-row--wide" : ""].filter(Boolean).join(" ")}>
      <PersonAvatar name={activity.actor.display_name} palette={palette} size="sm" />
      <div className="activity-row__copy">
        <p className="activity-row__summary">{activity.summary}</p>
        <p className="activity-row__meta">
          {!startsWithActor ? (
            <>
              <span>{activity.actor.display_name}</span>
              <span aria-hidden="true"> · </span>
            </>
          ) : null}
          {context}
          {timestamp ? (
            <>
              <span aria-hidden="true"> · </span>
              <time dateTime={activity.created_at} title={title}>
                {timestamp}
              </time>
            </>
          ) : null}
        </p>
      </div>
      {wide ? <span className="activity-row__context">{contextLabel}</span> : null}
      {wide && timestamp ? (
        <span className="activity-row__time">
          <time dateTime={activity.created_at} title={title}>
            {timestamp}
          </time>
        </span>
      ) : null}
    </li>
  );
}
