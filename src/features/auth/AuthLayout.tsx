import type { ReactNode } from "react";
import { TILE_PALETTES } from "../../ui/people";
import { Wordmark } from "../../ui/primitives/BrandMark";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";

type AuthLayoutProps = {
  formTitle: string;
  formSupport: string;
  children: ReactNode;
};

const examplePeople = [
  { name: "Ada", amount: "₱413.34", palette: TILE_PALETTES[1] },
  { name: "Ben", amount: "₱413.33", palette: TILE_PALETTES[2] },
  { name: "Cy", amount: "₱413.33", palette: TILE_PALETTES[3] }
];

export function AuthLayout({ formTitle, formSupport, children }: AuthLayoutProps) {
  return (
    <main className="auth">
      <section className="auth__brand" aria-labelledby="auth-title">
        <div className="auth__brand-top">
          <Wordmark markSize={34} />
        </div>

        <div className="auth__statement">
          <h1 className="auth__title" id="auth-title">
            Keep the tab honest.
          </h1>
          <p className="auth__support">
            BayadPo keeps shared expenses clear for friends, couples, and family: who paid, who
            owes, and what to settle next.
          </p>
        </div>

        <figure className="auth-example" aria-labelledby="auth-example-title">
          <div className="auth-example__top">
            <span className="auth-example__label" id="auth-example-title">
              Example split
            </span>
            <span className="auth-example__total money">₱1,240.00</span>
          </div>
          <div className="auth-example__rows">
            {examplePeople.map((person) => (
              <div className="auth-example__row" key={person.name}>
                <PersonAvatar name={person.name} palette={person.palette} size="sm" />
                <span className="auth-example__name">{person.name}</span>
                <span className="auth-example__amount money">{person.amount}</span>
              </div>
            ))}
          </div>
          <figcaption className="auth-example__caption">
            Dinner, split three ways. Every centavo is assigned; nobody rounds by hand.
          </figcaption>
        </figure>

        <p className="auth__note">BayadPo records payments. It never moves money.</p>
      </section>

      <section className="auth__panel">
        <div className="auth__form-card">
          <div className="auth__form-heading">
            <h2 className="auth__form-title">{formTitle}</h2>
            <p className="auth__form-support">{formSupport}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
