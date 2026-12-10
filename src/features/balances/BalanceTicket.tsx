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

  const netIsOwing = net < 0;
  const netIsOwed = net > 0;
  const heading = netIsOwing ? "You owe" : netIsOwed ? "You're owed" : "All square";
  const primaryMinor = netIsOwing ? owing : netIsOwed ? owed : 0;
  const primarySentence = netIsOwing
    ? debtors.length
      ? `You owe ${formatNameList(debtors)}.`
      : "You owe across your groups."
    : netIsOwed
      ? creditors.length
        ? `${formatNameList(creditors)} ${creditors.length === 1 ? "owes" : "owe"} you.`
        : "You're owed across your groups."
      : hasBalances
        ? "The amounts you owe and you're owed even out."
        : "Nothing to collect or pay right now.";

  return (
    <section className="card balance-card" aria-labelledby="balance-heading">
      <div className="balance-card__header">
        <h2 className="balance-card__heading" id="balance-heading">
          {heading}
        </h2>
        <span className="balance-card__scope">
          {groupCount > 0 ? "All balances" : hasBalances ? "Direct balances" : "No groups yet"}
        </span>
      </div>

      <div className="balance-card__figure">
        <Money minor={Math.abs(primaryMinor)} size="display" />
      </div>
      <p className="balance-card__sentence">{primarySentence}</p>

      {groupCount > 0 || hasBalances ? (
        <div className="balance-card__breakdown">
          <div className="balance-card__stat">
            <span className="balance-card__stat-label">You owe</span>
            <Money minor={owing} size="md" tone={owing > 0 ? "default" : "zero"} />
            <span className="balance-card__stat-names">
              {debtors.length ? formatNameList(debtors) : "No one"}
            </span>
          </div>
          <div className="balance-card__stat">
            <span className="balance-card__stat-label">You're owed</span>
            <Money minor={owed} size="md" tone={owed > 0 ? "positive" : "zero"} />
            <span className="balance-card__stat-names">
              {creditors.length ? formatNameList(creditors) : "No one"}
            </span>
          </div>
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
