import { useParams } from "react-router-dom";
import { ExpenseComposer } from "./ExpenseComposer";

export function EditExpensePage() {
  const { expenseId } = useParams();
  return <ExpenseComposer expenseId={expenseId} />;
}
