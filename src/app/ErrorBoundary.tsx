import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../lib/monitoring";
import { Button } from "../ui/primitives/Button";
import { StandalonePage } from "../ui/layout/StandalonePage";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("BayadPo render error", error, info.componentStack);
    reportError(error, { componentStack: info.componentStack ?? undefined });
  }

  render() {
    if (this.state.hasError) {
      return (
        <StandalonePage
          title="BayadPo hit an unexpected error."
          description="Your data is safe. Reload the page, and if the problem continues, try again later."
          action={
            <Button type="button" onClick={() => window.location.reload()}>
              Reload BayadPo
            </Button>
          }
        />
      );
    }

    return this.props.children;
  }
}
