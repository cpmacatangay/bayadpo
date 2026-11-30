import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main className="app-placeholder">
      <section className="app-placeholder__card">
        <p className="app-placeholder__eyebrow">404</p>
        <h1 className="app-placeholder__title">You look lost.</h1>
        <p className="app-placeholder__copy">
          The page may have moved, or the record may no longer be available.
        </p>
        <div className="app-placeholder__actions">
          <Link className="button" to="/">
            Back to BayadPo
          </Link>
        </div>
      </section>
    </main>
  );
}
