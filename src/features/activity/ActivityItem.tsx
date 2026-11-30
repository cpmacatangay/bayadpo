import type { TilePalette } from "../../ui/people";
import type { DashboardActivity } from "../dashboard/types";
import { formatManilaDateTime, formatRelativeTime } from "../../lib/format";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";

type ActivityItemProps = {
  activity: DashboardActivity;
  palette: TilePalette;
  wide?: boolean;
};

function lowerFirst(value: string) {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value;
}

export function ActivityItem({ activity, palette, wide = false }: ActivityItemProps) {
  const context = activity.group_name ?? "Direct";
  const time = new Date(activity.created_at);
  const timestamp = Number.isNaN(time.getTime()) ? "" : formatRelativeTime(activity.created_at);
  const title = Number.isNaN(time.getTime())
    ? undefined
    : formatManilaDateTime(activity.created_at);
  const startsWithActor = activity.summary.startsWith(`${activity.actor.display_name} `);
  const displaySummary =
    activity.type === "member_joined" || startsWithActor
      ? activity.summary
      : `${activity.actor.display_name} ${lowerFirst(activity.summary)}`;

  return (
    <li className={["activity-row", wide ? "activity-row--wide" : ""].filter(Boolean).join(" ")}>
      <PersonAvatar name={activity.actor.display_name} palette={palette} size="sm" />
      <div className="activity-row__copy">
        <p className="activity-row__summary">{displaySummary}</p>
        <p className="activity-row__meta">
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
      {wide ? <span className="activity-row__context">{context}</span> : null}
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
