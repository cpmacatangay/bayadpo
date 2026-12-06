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
          <p className="auth__title">Keep the tab honest.</p>
        </header>

        <div className="auth__form-heading">
          <h1 className="auth__form-title" id="auth-title">
            {formTitle}
          </h1>
          <p className="auth__form-support">{formSupport}</p>
        </div>

        {children}

        <p className="auth__note">BayadPo records payments. It never moves money.</p>
      </section>
    </main>
  );
}
