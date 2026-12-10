import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import { formatManilaDate } from "../../lib/format";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import type { ExpenseSummary } from "./types";

type ExpenseRowProps = {
  expense: ExpenseSummary;
  viewerId: string;
  selectable?: boolean;
  selected?: boolean;
  onToggle?: () => void;
  onLongPress?: () => void;
};

export function ExpenseRow({
  expense,
  viewerId,
  selectable = false,
  selected = false,
  onToggle,
  onLongPress
}: ExpenseRowProps) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const touchPointer = useRef(false);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  const paidBy = expense.paid_by
    .map((payer) => (payer.user_id === viewerId ? "You" : payer.display_name))
    .join(", ");
  const youOwe = expense.my_owed_minor;

  const content = (
    <>
      {selectable ? (
        <span
          className={["expense-row__check", selected ? "expense-row__check--on" : ""]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
        >
          {selected ? <Icon name="check" size={14} /> : null}
        </span>
      ) : null}
      <span className="expense-row__copy">
        <span className="expense-row__title">{expense.description}</span>
        <span className="expense-row__meta">
          {expense.category?.name ?? "Uncategorised"}
          <span aria-hidden="true"> · </span>
          {formatManilaDate(expense.expense_date, { month: "short", day: "numeric" })}
          {paidBy ? (
            <>
              <span aria-hidden="true"> · </span>
              Paid by {paidBy}
            </>
          ) : null}
        </span>
      </span>
      <span className="expense-row__value">
        <Money minor={expense.cost_minor} size="sm" />
        <span className="expense-row__share">
          your share <Money minor={youOwe} size="sm" tone="zero" />
        </span>
      </span>
    </>
  );

  if (selectable) {
    return (
      <li className="expense-row">
        <button
          type="button"
          className="expense-row__link expense-row__link--select"
          aria-pressed={selected}
          onClick={onToggle}
        >
          {content}
        </button>
      </li>
    );
  }

  function cancelLongPress() {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (!onLongPress) return;
    touchPointer.current = event.pointerType === "touch" || event.pointerType === "pen";
    if (event.pointerType === "mouse" && event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY };
    longPressed.current = false;
    cancelLongPress();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      longPressed.current = true;
      onLongPress();
    }, 500);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (!start.current) return;
    if (
      Math.abs(event.clientX - start.current.x) > 10 ||
      Math.abs(event.clientY - start.current.y) > 10
    ) {
      cancelLongPress();
    }
  }

  return (
    <li className="expense-row">
      <Link
        className="expense-row__link"
        to={`/expenses/${expense.id}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onContextMenu={(event) => {
          if (touchPointer.current && onLongPress) event.preventDefault();
        }}
        onClick={(event) => {
          if (longPressed.current) {
            event.preventDefault();
            longPressed.current = false;
          }
        }}
      >
        {content}
      </Link>
    </li>
  );
}
