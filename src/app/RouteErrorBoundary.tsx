import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { StandalonePage } from "../ui/layout/StandalonePage";
import { Button } from "../ui/primitives/Button";

export function RouteErrorBoundary() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <StandalonePage
      title={notFound ? "That page is not here." : "This page could not load."}
      description={
        notFound
          ? "The link may be old, or the record may no longer be available."
          : "Try the dashboard again. If the problem continues, sign in again."
      }
      action={
        <Button asChild>
          <Link to="/">Go to my tab</Link>
        </Button>
      }
    />
  );
}
