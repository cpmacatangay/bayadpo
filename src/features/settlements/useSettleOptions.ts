import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryKeys";
import { fetchSettleOptions } from "./api";

export function useSettleOptions(friendId: string | null) {
  return useQuery({
    queryKey: [...queryKeys.friend(friendId ?? "none"), "settle"],
    queryFn: () => fetchSettleOptions(friendId as string),
    enabled: Boolean(friendId),
    staleTime: 15_000
  });
}
