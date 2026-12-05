import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import { Providers } from "./providers";
import { router } from "./routes";

export function App() {
  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash) return;

    const frame = window.requestAnimationFrame(() => {
      splash.classList.add("app-splash--hidden");
      window.setTimeout(() => splash.remove(), 220);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <ErrorBoundary>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </ErrorBoundary>
  );
}
