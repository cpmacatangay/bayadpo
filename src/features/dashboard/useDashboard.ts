import { useQuery } from "@tanstack/react-query";
import { liveQueryOptions } from "../../lib/queryOptions";
import { queryKeys } from "../../lib/queryKeys";
import { fetchDashboard } from "./api";

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: fetchDashboard,
    ...liveQueryOptions
  });
}
