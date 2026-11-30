import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import { Providers } from "./providers";
import { RouteErrorBoundary } from "./RouteErrorBoundary";
import { NotFoundPage } from "../pages/NotFoundPage";

function HomePlaceholder() {
  return (
    <main className="app-placeholder">
      <section className="app-placeholder__card">
        <div className="app-placeholder__mark" aria-hidden="true">
          BP
        </div>
        <p className="app-placeholder__eyebrow">Friends ledger</p>
        <h1 className="app-placeholder__title">BayadPo is getting its feet.</h1>
        <p className="app-placeholder__copy">
          The shell is ready. Auth, groups, expenses, balances, and settle up are the next milestones.
        </p>
        <div className="app-placeholder__actions">
          <button className="button" type="button">
            New expense
          </button>
          <button className="button button--secondary" type="button">
            Create a group
          </button>
        </div>
      </section>
    </main>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePlaceholder />} errorElement={<RouteErrorBoundary />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </Providers>
    </ErrorBoundary>
  );
}
