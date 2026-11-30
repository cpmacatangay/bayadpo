import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Wordmark } from "../ui/primitives/BrandMark";
import { useSession } from "../features/auth/useSession";

export function AuthLoadingScreen({ label = "Opening your tab" }: { label?: string }) {
  return (
    <main className="auth-loading" aria-busy="true">
      <div className="auth-loading__inner">
        <Wordmark markSize={34} />
        <p className="auth-loading__label">{label}…</p>
        <span className="auth-loading__line" aria-hidden="true" />
      </div>
    </main>
  );
}

export function RequireAuth() {
  const { status } = useSession();
  const location = useLocation();

  if (status === "loading") return <AuthLoadingScreen />;

  if (status === "anonymous") {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  return <Outlet />;
}
