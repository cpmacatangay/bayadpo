import { useQuery } from "@tanstack/react-query";
import { getAuthProviders } from "./authApi";

export function useAuthProviders() {
  return useQuery({
    queryKey: ["auth-providers"],
    queryFn: getAuthProviders,
    staleTime: Infinity,
    retry: false
  });
}
