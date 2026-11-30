import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { errorMessage } from "./errors";

export function invalidateQueries(queryClient: QueryClient, keys: readonly QueryKey[]) {
  for (const key of keys) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function mutationErrorMessage(error: unknown) {
  return errorMessage(error);
}
