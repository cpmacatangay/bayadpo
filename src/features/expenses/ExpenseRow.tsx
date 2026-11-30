import { Link } from "react-router-dom";
import { formatManilaDate } from "../../lib/format";
import { Money } from "../../ui/primitives/Money";
import type { ExpenseSummary } from "./types";

type ExpenseRowProps = {
  expense: ExpenseSummary;
  viewerId: string;
};

export function ExpenseRow({ expense, viewerId }: ExpenseRowProps) {
  const paidBy = expense.paid_by
    .map((payer) => (payer.user_id === viewerId ? "You" : payer.display_name))
    .join(", ");
  const youOwe = expense.my_owed_minor;

  return (
    <li className="expense-row">
      <Link className="expense-row__link" to={`/expenses/${expense.id}`}>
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
      </Link>
    </li>
  );
}
