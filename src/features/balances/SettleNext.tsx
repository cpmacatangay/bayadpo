import { Link } from "react-router-dom";
import { formatMoney } from "../../lib/format";
import { fallbackPersonPalette, TILE_PALETTES, type TilePalette } from "../../ui/people";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Icon } from "../../ui/primitives/Icon";
import type { DashboardCounterparty, DashboardProfile } from "../dashboard/types";
import { SplitLine } from "./SplitLine";

type SettleNextProps = {
  profile: DashboardProfile;
  friends: DashboardCounterparty[];
  palettes: Map<string, TilePalette>;
  onSettle: (friendId: string) => void;
};

export function SettleNext({ profile, friends, palettes, onSettle }: SettleNextProps) {
  const viewerPalette = palettes.get(profile.id) ?? TILE_PALETTES[0];
  const viewer = { name: profile.display_name, label: "You", palette: viewerPalette };

  const openFriends = friends
    .filter((friend) => friend.net_minor !== 0)
    .sort(
      (a, b) =>
        Math.abs(b.net_minor) - Math.abs(a.net_minor) ||
        a.display_name.localeCompare(b.display_name, "en")
    );

  const lead = openFriends[0];
  const secondary = openFriends.slice(1, 3);
  const remaining = Math.max(0, openFriends.length - 3);

  function personFor(friend: DashboardCounterparty) {
    return {
      name: friend.display_name,
      palette:
        palettes.get(friend.user_id) ??
        fallbackPersonPalette(friend.user_id, friend.display_name, profile.id)
    };
  }

  return (
    <SectionCard
      title="Settle next"
      meta={openFriends.length === 0 ? "All square" : `${openFriends.length} open`}
      action={
        <Link className="card__link" to="/friends">
          Friends
          <Icon name="chevron-right" size={15} />
        </Link>
      }
      className="settle-card"
      bodyClassName="settle-card__body"
      footer={
        openFriends.length > 0 ? (
          <span className="settle-card__note">BayadPo never moves money.</span>
        ) : null
      }
    >
      {openFriends.length === 0 ? (
        <div className="settle-empty">
          <p className="settle-empty__title">All square.</p>
          <p className="settle-empty__copy">No open balances between you and your friends.</p>
        </div>
      ) : (
        <>
          <div className="settle-list">
            <SplitLine
              debtor={lead.net_minor < 0 ? viewer : personFor(lead)}
              creditor={lead.net_minor < 0 ? personFor(lead) : viewer}
              amountMinor={Math.abs(lead.net_minor)}
              label={lead.net_minor < 0 ? "to pay" : "owes you"}
              lead
              onSelect={() => onSettle(lead.user_id)}
              selectLabel={`Record payment with ${lead.display_name} for ${formatMoney(
                Math.abs(lead.net_minor)
              )}, ${lead.net_minor < 0 ? "to pay" : "owes you"}`}
            />
            {secondary.map((friend) => (
              <SplitLine
                key={friend.user_id}
                debtor={friend.net_minor < 0 ? viewer : personFor(friend)}
                creditor={friend.net_minor < 0 ? personFor(friend) : viewer}
                amountMinor={Math.abs(friend.net_minor)}
                label={friend.net_minor < 0 ? "to pay" : "owes you"}
                onSelect={() => onSettle(friend.user_id)}
                selectLabel={`Record payment with ${friend.display_name} for ${formatMoney(
                  Math.abs(friend.net_minor)
                )}, ${friend.net_minor < 0 ? "to pay" : "owes you"}`}
              />
            ))}
          </div>
          {remaining > 0 ? (
            <p className="settle-more">
              +{remaining} more in <Link to="/friends">Friends</Link>
            </p>
          ) : null}
        </>
      )}
    </SectionCard>
  );
}
