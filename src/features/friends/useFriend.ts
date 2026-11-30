import { useQuery } from "@tanstack/react-query";
import { liveQueryOptions } from "../../lib/queryOptions";
import { queryKeys } from "../../lib/queryKeys";
import { fetchFriend } from "./api";

export function useFriend(friendId: string | null) {
  return useQuery({
    queryKey: friendId ? queryKeys.friend(friendId) : (["friend", "none"] as const),
    queryFn: () => fetchFriend(friendId as string),
    enabled: Boolean(friendId),
    ...liveQueryOptions
  });
}
