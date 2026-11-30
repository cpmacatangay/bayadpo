import type { ReactNode } from "react";
import { Wordmark } from "../primitives/BrandMark";

type StandalonePageProps = {
  title: string;
  description: string;
  action?: ReactNode;
  children?: ReactNode;
};

export function StandalonePage({ title, description, action, children }: StandalonePageProps) {
  return (
    <main className="standalone">
      <section className="standalone__card">
        <Wordmark markSize={34} />
        <h1 className="standalone__title">{title}</h1>
        <p className="standalone__copy">{description}</p>
        {children}
        {action ? <div className="standalone__action">{action}</div> : null}
      </section>
    </main>
  );
}
