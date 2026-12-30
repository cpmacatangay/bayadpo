import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchActivity } from "./api";

type ActivityPageParam = { before: string; beforeId: number } | null;

export function useActivity(groupId: string | null = null) {
  return useInfiniteQuery({
    queryKey: ["activity", { groupId }],
    queryFn: ({ pageParam }) =>
      fetchActivity({
        groupId,
        before: pageParam?.before ?? null,
        beforeId: pageParam?.beforeId ?? null,
        limit: 20
      }),
    initialPageParam: null as ActivityPageParam,
    getNextPageParam: (lastPage) =>
      lastPage.next_before && lastPage.next_before_id !== null
        ? { before: lastPage.next_before, beforeId: lastPage.next_before_id }
        : null
  });
}
