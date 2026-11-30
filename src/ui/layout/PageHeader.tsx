import type { ReactNode } from "react";
import { Wordmark } from "../primitives/BrandMark";
import { ProfileMenu } from "./ProfileMenu";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
};

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__copy">
        <span className="page-header__brand">
          <Wordmark markSize={24} />
        </span>
        <h1 className="page-header__title">{title}</h1>
        {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
      </div>
      <div className="page-header__actions">
        {actions}
        <ProfileMenu />
      </div>
    </header>
  );
}
