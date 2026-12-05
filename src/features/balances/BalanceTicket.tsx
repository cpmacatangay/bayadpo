import { formatNameList } from "../../lib/format";
import type { DashboardCounterparty, DashboardTotals } from "../dashboard/types";
import { Button } from "../../ui/primitives/Button";
import { Money } from "../../ui/primitives/Money";

type BalanceTicketProps = {
  totals: DashboardTotals;
  friends: DashboardCounterparty[];
  groupCount: number;
  onAddExpense: () => void;
  onSettle?: () => void;
};

export function BalanceTicket({
  totals,
  friends,
  groupCount,
  onAddExpense,
  onSettle
}: BalanceTicketProps) {
  const net = totals.net_minor;
  const owed = totals.owed_minor;
  const owing = totals.owing_minor;
  const hasBalances = owed > 0 || owing > 0;
  const openFriends = friends.filter((friend) => friend.net_minor !== 0);
  const creditors = openFriends
    .filter((friend) => friend.net_minor > 0)
    .sort((a, b) => b.net_minor - a.net_minor || a.display_name.localeCompare(b.display_name))
    .map((friend) => friend.display_name);
  const debtors = openFriends
    .filter((friend) => friend.net_minor < 0)
    .sort((a, b) => a.net_minor - b.net_minor || a.display_name.localeCompare(b.display_name))
    .map((friend) => friend.display_name);

  const heading = net > 0 ? "You're owed" : net < 0 ? "You owe" : "All square";
  const creditSentence = creditors.length
    ? `${formatNameList(creditors)} ${creditors.length === 1 ? "owes" : "owe"} you`
    : "";
  const debitSentence = debtors.length ? `you owe ${formatNameList(debtors)}` : "";
  const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

  let sentence: string;
  if (net > 0) {
    sentence = creditSentence
      ? `${capitalise(creditSentence)}.`
      : "You're owed across your groups.";
    if (debitSentence) sentence += ` ${capitalise(debitSentence)}.`;
    else if (owing === 0) sentence += " Nothing to pay right now.";
  } else if (net < 0) {
    sentence = debitSentence ? `${capitalise(debitSentence)}.` : "You owe across your groups.";
    if (creditSentence) sentence += ` ${capitalise(creditSentence)}.`;
    else sentence += " Settle when you're ready.";
  } else if (owed > 0 || owing > 0) {
    sentence = "The amounts to collect and to pay even out.";
  } else {
    sentence = "Nothing to collect or pay right now.";
  }

  return (
    <section className="card balance-card" aria-labelledby="balance-heading">
      <div className="balance-card__header">
        <h2 className="balance-card__heading" id="balance-heading">
          {heading}
        </h2>
        <span className="balance-card__scope">
          {groupCount > 0
            ? `Across ${groupCount} ${groupCount === 1 ? "group" : "groups"}`
            : hasBalances
              ? "Direct balances"
              : "No groups yet"}
        </span>
      </div>

      <div className="balance-card__figure">
        <Money minor={Math.abs(net)} size="display" />
      </div>
      <p className="balance-card__sentence">{sentence}</p>

      {groupCount > 0 || hasBalances ? (
        <div className="balance-card__breakdown">
          <div className="balance-card__stat">
            <span className="balance-card__stat-label">To collect</span>
            <Money minor={owed} size="md" tone={owed > 0 ? "positive" : "zero"} />
          </div>
          <div className="balance-card__stat">
            <span className="balance-card__stat-label">To pay</span>
            <Money minor={owing} size="md" tone={owing > 0 ? "default" : "zero"} />
          </div>
          <p className="balance-card__who">Across every group and friendship.</p>
        </div>
      ) : null}
      <div className="balance-card__actions">
        {onSettle ? (
          <Button variant="secondary" onClick={onSettle}>
            Record payment
          </Button>
        ) : null}
        <Button onClick={onAddExpense}>Add expense</Button>
      </div>
    </section>
  );
}
