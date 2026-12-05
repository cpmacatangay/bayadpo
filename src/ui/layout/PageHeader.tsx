import type { ReactNode } from "react";
import { Wordmark } from "../primitives/BrandMark";
import { ProfileMenu } from "./ProfileMenu";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  hideProfile?: boolean;
};

export function PageHeader({ title, subtitle, actions, hideProfile = false }: PageHeaderProps) {
  return (
    <header className="page-header">
      <span className="page-header__brand">
        <Wordmark markSize={24} />
      </span>
      <div className="page-header__copy">
        <h1 className="page-header__title">{title}</h1>
        {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
      </div>
      {actions || !hideProfile ? (
        <div className="page-header__actions">
          {actions}
          {hideProfile ? null : <ProfileMenu />}
        </div>
      ) : null}
    </header>
  );
}
