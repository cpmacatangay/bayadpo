import { Link } from "react-router-dom";
import { formatMemberCount, formatRelativeTime } from "../../lib/format";
import type { CSSProperties } from "react";
import { initials } from "../../ui/people";
import type { DashboardGroup } from "../dashboard/types";
import { Money } from "../../ui/primitives/Money";
import { groupTypeLabel, groupTypePalette } from "./groupStyle";

function netCopy(netMinor: number) {
  if (netMinor > 0) return "You're owed";
  if (netMinor < 0) return "You owe";
  return "Settled";
}

export function GroupRow({ group }: { group: DashboardGroup }) {
  const palette = groupTypePalette[group.group_type];
  const copy = netCopy(group.my_net_minor);
  const tone = group.my_net_minor > 0 ? "positive" : group.my_net_minor < 0 ? "default" : "zero";

  return (
    <li className="list-row-item">
      <Link
        className="list-row list-row__link"
        to={`/groups/${group.id}`}
        aria-label={`${group.name}, ${copy.toLowerCase()}`}
      >
        <span
          className="group-tile tile"
          style={
            {
              "--tile-bg": palette.bg,
              "--tile-ink": palette.ink,
              "--tile-line": palette.line
            } as CSSProperties
          }
          aria-hidden="true"
        >
          {initials(group.name)}
        </span>
        <div className="list-row__copy">
          <span className="list-row__title">{group.name}</span>
          <span className="list-row__meta">
            {groupTypeLabel[group.group_type]} · {formatMemberCount(group.member_count)} ·{" "}
            {formatRelativeTime(group.last_activity_at)}
          </span>
        </div>
        <div className="list-row__value">
          <span className="list-row__label">{copy}</span>
          <Money minor={group.my_net_minor} size="sm" tone={tone} />
        </div>
      </Link>
    </li>
  );
}
