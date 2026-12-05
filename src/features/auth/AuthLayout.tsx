import type { ReactNode } from "react";
import { Wordmark } from "../../ui/primitives/BrandMark";

type AuthLayoutProps = {
  formTitle: string;
  formSupport: string;
  children: ReactNode;
};

export function AuthLayout({ formTitle, formSupport, children }: AuthLayoutProps) {
  return (
    <main className="auth">
      <section className="auth__card" aria-labelledby="auth-title">
        <header className="auth__header">
          <Wordmark markSize={30} />
          <h1 className="auth__title" id="auth-title">
            Keep the tab honest.
          </h1>
        </header>

        <div className="auth__form-heading">
          <h2 className="auth__form-title">{formTitle}</h2>
          <p className="auth__form-support">{formSupport}</p>
        </div>

        {children}

        <p className="auth__note">BayadPo records payments. It never moves money.</p>
      </section>
    </main>
  );
}
