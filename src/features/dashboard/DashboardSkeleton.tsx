import { PageHeader } from "../../ui/layout/PageHeader";

export function DashboardSkeleton() {
  return (
    <>
      <PageHeader title="Your tab" subtitle="Loading your balances…" />
      <div className="dashboard" aria-busy="true">
        <span className="visually-hidden" role="status">
          Loading your balances.
        </span>
        <div className="dashboard__hero">
          <section className="card balance-card balance-card--skeleton" aria-hidden="true">
            <div className="skeleton skeleton--text" style={{ width: 108 }} />
            <div className="skeleton skeleton--money" style={{ marginTop: 22 }} />
            <div className="skeleton skeleton--text" style={{ width: "76%", marginTop: 14 }} />
            <div className="skeleton skeleton--text" style={{ width: "58%", marginTop: 8 }} />
            <div className="skeleton-split" style={{ marginTop: 26 }}>
              <div className="skeleton skeleton--row" />
              <div className="skeleton skeleton--row" />
            </div>
            <div className="skeleton skeleton--row" style={{ height: 44, marginTop: 24 }} />
          </section>

          <section className="card settle-card" aria-hidden="true">
            <div className="card__header">
              <div className="skeleton skeleton--text" style={{ width: 96 }} />
            </div>
            <div className="card__body settle-card__body">
              <div className="skeleton skeleton--row" style={{ height: 118 }} />
              <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
            </div>
          </section>
        </div>

        <div className="dashboard__lower">
          <div className="dashboard__stack">
            {[0, 1].map((index) => (
              <section className="card" key={index} aria-hidden="true">
                <div className="card__header">
                  <div className="skeleton skeleton--text" style={{ width: 84 }} />
                </div>
                <div className="card__body">
                  <div className="skeleton skeleton--row" />
                  <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
                  <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
                </div>
              </section>
            ))}
          </div>
          <section className="card" aria-hidden="true">
            <div className="card__header">
              <div className="skeleton skeleton--text" style={{ width: 116 }} />
            </div>
            <div className="card__body">
              {[0, 1, 2, 3, 4].map((index) => (
                <div
                  className="skeleton skeleton--row"
                  key={index}
                  style={{ marginTop: index ? 10 : 0 }}
                />
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
