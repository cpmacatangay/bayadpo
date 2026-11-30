import type { Json } from "../../lib/database.types";
import { normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { CreateExpenseInput } from "./types";

export async function createExpense(input: CreateExpenseInput): Promise<unknown> {
  const { data, error } = await supabase.rpc("create_expense", {
    p_expense: input as unknown as Json
  });
  if (error) throw normalizeError(error);
  return data;
}
