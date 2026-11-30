import { useQuery } from "@tanstack/react-query";
import { liveQueryOptions } from "../../lib/queryOptions";
import { queryKeys } from "../../lib/queryKeys";
import { fetchGroup } from "./api";

export function useGroup(groupId: string | null) {
  return useQuery({
    queryKey: groupId ? queryKeys.group(groupId) : (["group", "none"] as const),
    queryFn: () => fetchGroup(groupId as string),
    enabled: Boolean(groupId),
    ...liveQueryOptions
  });
}
