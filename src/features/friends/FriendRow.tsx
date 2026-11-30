import { Link } from "react-router-dom";
import type { TilePalette } from "../../ui/people";
import type { DashboardFriend } from "../dashboard/types";
import { Money } from "../../ui/primitives/Money";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";

function netCopy(netMinor: number) {
  if (netMinor > 0) return "Owes you";
  if (netMinor < 0) return "You owe";
  return "Settled";
}

function groupCopy(count: number) {
  if (count === 0) return "Direct only";
  return `${count} shared ${count === 1 ? "group" : "groups"}`;
}

type FriendRowProps = {
  friend: DashboardFriend;
  palette: TilePalette;
  wide?: boolean;
};

export function FriendRow({ friend, palette, wide = false }: FriendRowProps) {
  const copy = netCopy(friend.net_minor);
  const tone = friend.net_minor > 0 ? "positive" : friend.net_minor < 0 ? "default" : "zero";
  const groups = groupCopy(friend.shared_group_count);

  return (
    <li className="list-row-item">
      <Link
        className={["list-row", "list-row__link", wide ? "list-row--friend-wide" : ""]
          .filter(Boolean)
          .join(" ")}
        to={`/friends/${friend.user_id}`}
        aria-label={`${friend.display_name}, ${copy.toLowerCase()}`}
      >
        <PersonAvatar name={friend.display_name} palette={palette} size="sm" />
        <div className="list-row__copy">
          <span className="list-row__title">{friend.display_name}</span>
          <span className="list-row__meta list-row__meta--inline">{groups}</span>
        </div>
        {wide ? <span className="list-row__extra">{groups}</span> : null}
        <div className="list-row__value">
          <span className="list-row__label">{copy}</span>
          <Money minor={friend.net_minor} size="sm" tone={tone} />
        </div>
      </Link>
    </li>
  );
}
