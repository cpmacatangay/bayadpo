import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";

export function RouteErrorBoundary() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <main className="app-placeholder">
      <section className="app-placeholder__card" role="alert">
        <p className="app-placeholder__eyebrow">{notFound ? "Not found" : "Something went wrong"}</p>
        <h1 className="app-placeholder__title">
          {notFound ? "That page is not here." : "This page could not load."}
        </h1>
        <p className="app-placeholder__copy">
          {notFound
            ? "The link may be old or the record may no longer be available."
            : "Try the dashboard again. If the problem continues, sign in again."}
        </p>
        <div className="app-placeholder__actions">
          <Link className="button" to="/">
            Go to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
