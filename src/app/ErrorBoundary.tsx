import { Component, type ErrorInfo, type ReactNode } from "react";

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
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-placeholder">
          <section className="app-placeholder__card" role="alert">
            <p className="app-placeholder__eyebrow">Something went wrong</p>
            <h1 className="app-placeholder__title">BayadPo hit an unexpected error.</h1>
            <p className="app-placeholder__copy">
              Your data is safe. Reload the page, and if the problem continues, try again later.
            </p>
            <div className="app-placeholder__actions">
              <button className="button" type="button" onClick={() => window.location.reload()}>
                Reload BayadPo
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
