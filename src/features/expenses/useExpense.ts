import { useQuery } from "@tanstack/react-query";
import { liveQueryOptions } from "../../lib/queryOptions";
import { queryKeys } from "../../lib/queryKeys";
import { supabase } from "../../lib/supabase";
import type { ExpenseCategory } from "./types";
import { fetchExpense } from "./api";

export function useExpenseCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async (): Promise<ExpenseCategory[]> => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, sort")
        .order("sort", { ascending: true });
      if (error) return [];
      return (data ?? []).map((row) => ({ id: row.id, name: row.name }));
    },
    staleTime: 5 * 60_000
  });
}

export function useExpense(expenseId: string | null) {
  return useQuery({
    queryKey: expenseId ? queryKeys.expense(expenseId) : (["expense", "none"] as const),
    queryFn: () => fetchExpense(expenseId as string),
    enabled: Boolean(expenseId),
    ...liveQueryOptions
  });
}
