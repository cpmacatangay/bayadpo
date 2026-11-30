import { Link } from "react-router-dom";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { StandalonePage } from "../ui/layout/StandalonePage";
import { Button } from "../ui/primitives/Button";

export function NotFoundPage() {
  useDocumentTitle("Page not found · BayadPo");

  return (
    <StandalonePage
      title="This tab isn't here."
      description="The link may be old, or the record may no longer be available to you."
      action={
        <Button asChild>
          <Link to="/">Back to BayadPo</Link>
        </Button>
      }
    />
  );
}
