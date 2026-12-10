import type { Json } from "../../lib/database.types";
import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { CreateExpenseInput, ExpenseDetailData } from "./types";

export async function createExpense(input: CreateExpenseInput): Promise<ExpenseDetailData> {
  const { data, error } = await supabase.rpc("create_expense", {
    p_expense: input as unknown as Json
  });
  if (error) throw normalizeError(error);
  return data as unknown as ExpenseDetailData;
}

export async function fetchExpense(expenseId: string): Promise<ExpenseDetailData> {
  const { data, error } = await supabase.rpc("get_expense", { p_expense_id: expenseId });
  if (error) throw normalizeError(error);

  if (!data || typeof data !== "object" || !("expense" in data)) {
    throw new AppError("internal", "This expense came back in a shape we didn't recognise.");
  }

  return data as unknown as ExpenseDetailData;
}

export async function updateExpense(
  expenseId: string,
  version: number,
  input: CreateExpenseInput
): Promise<ExpenseDetailData> {
  const { data, error } = await supabase.rpc("update_expense", {
    p_expense_id: expenseId,
    p_version: version,
    p_expense: input as unknown as Json
  });
  if (error) throw normalizeError(error);
  return data as unknown as ExpenseDetailData;
}

export async function deleteExpense(expenseId: string, version: number): Promise<void> {
  const { error } = await supabase.rpc("delete_expense", {
    p_expense_id: expenseId,
    p_version: version
  });
  if (error) throw normalizeError(error);
}

export async function deleteExpenses(expenseIds: string[]): Promise<number> {
  const { data, error } = await supabase.rpc("delete_expenses", {
    p_expense_ids: expenseIds
  });
  if (error) throw normalizeError(error);
  return data as number;
}

export async function addComment(expenseId: string, body: string): Promise<ExpenseDetailData> {
  const { data, error } = await supabase.rpc("add_comment", {
    p_expense_id: expenseId,
    p_body: body
  });
  if (error) throw normalizeError(error);
  return data as unknown as ExpenseDetailData;
}

export async function deleteComment(commentId: string): Promise<ExpenseDetailData> {
  const { data, error } = await supabase.rpc("delete_comment", { p_comment_id: commentId });
  if (error) throw normalizeError(error);
  return data as unknown as ExpenseDetailData;
}
