import { QueryClient, focusManager } from "@tanstack/react-query";
import { shouldRetry } from "./queryOptions";

export function isWindowFocused() {
  return (
    typeof document !== "undefined" && document.hasFocus() && document.visibilityState === "visible"
  );
}

// TanStack Query's default focus state only checks tab visibility. Include real
// window focus so a visible but unfocused window stops the 2s live poll.
focusManager.setEventListener((setFocused) => {
  if (typeof window === "undefined") return;

  const update = () => setFocused(isWindowFocused());
  update();
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  window.addEventListener("visibilitychange", update);

  return () => {
    window.removeEventListener("focus", update);
    window.removeEventListener("blur", update);
    window.removeEventListener("visibilitychange", update);
  };
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: shouldRetry,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true
    },
    mutations: {
      retry: 0
    }
  }
});
