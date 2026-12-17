import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLoadingScreen } from "../../app/RequireAuth";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/primitives/Icon";
import { safeNextPath } from "./safeNext";
import { useSession } from "./useSession";

function callbackError(search: string, hash: string) {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const code = query.get("error") ?? fragment.get("error");
  const description =
    query.get("error_description") ?? fragment.get("error_description") ?? code ?? null;

  if (!description) return null;
  if (code === "access_denied") {
    return "Google sign-in was cancelled. You can try again.";
  }
  if (/provider is not enabled|unsupported provider/i.test(description)) {
    return "Google sign-in isn't configured yet. Try again later.";
  }
  return "We couldn't complete Google sign-in. Try again.";
}

export function OAuthCallbackPage() {
  useDocumentTitle("Finishing sign in · BayadPo");
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const next = safeNextPath(new URLSearchParams(location.search).get("next"));
  const error = callbackError(location.search, location.hash);
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ""));
  const hasCode =
    query.has("code") ||
    fragment.has("access_token") ||
    query.has("error") ||
    fragment.has("error");
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (error || !hasCode || expired) {
      const cleanSearch = next ? `?next=${encodeURIComponent(next)}` : "";
      window.history.replaceState(window.history.state, "", `${location.pathname}${cleanSearch}`);
    }
  }, [error, expired, hasCode, location.pathname, next]);

  useEffect(() => {
    if (status === "authenticated") {
      navigate(next, { replace: true });
      return;
    }

    const timer = window.setTimeout(() => setExpired(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [navigate, next, status]);

  if (status === "authenticated") {
    return <AuthLoadingScreen label="Opening Home" />;
  }

  if (error) {
    return <CallbackFailure message={error} />;
  }

  if (!hasCode) {
    return (
      <CallbackFailure message="This sign-in link is incomplete. Start again from the sign-in page." />
    );
  }

  if (expired) {
    return (
      <CallbackFailure message="We couldn't finish signing you in. The link may have expired. Try again." />
    );
  }

  return <AuthLoadingScreen label="Finishing sign in" />;
}

function CallbackFailure({ message }: { message: string }) {
  return (
    <main className="standalone">
      <section className="standalone__card" aria-labelledby="callback-title">
        <span className="auth__failure-mark" aria-hidden="true">
          <Icon name="alert" size={20} />
        </span>
        <h1 className="standalone__title" id="callback-title">
          We couldn't finish signing in.
        </h1>
        <p className="standalone__copy">{message}</p>
        <div className="standalone__action">
          <Button asChild full>
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
