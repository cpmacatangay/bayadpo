import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchActivity } from "./api";

export function useActivity(groupId: string | null = null) {
  return useInfiniteQuery({
    queryKey: ["activity", { groupId }],
    queryFn: ({ pageParam }) =>
      fetchActivity({ groupId, before: pageParam as string | null, limit: 20 }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_before
  });
}
