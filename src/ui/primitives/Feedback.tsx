import type { ReactNode } from "react";
import { Icon } from "./Icon";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__copy">{description}</p>
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

type ErrorStateProps = {
  title: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondary?: ReactNode;
};

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  secondary
}: ErrorStateProps) {
  return (
    <div className="error-state" role="alert">
      <h3 className="error-state__title">{title}</h3>
      <p className="error-state__copy">{description}</p>
      <div className="error-state__action error-state__actions">
        {onRetry ? (
          <button className="button button--secondary" type="button" onClick={onRetry}>
            <Icon name="refresh" size={16} />
            {retryLabel}
          </button>
        ) : null}
        {secondary}
      </div>
    </div>
  );
}

type OfflineBannerProps = {
  online: boolean;
};

export function OfflineBanner({ online }: OfflineBannerProps) {
  if (online) return null;

  return (
    <div className="offline-banner" role="status">
      <Icon name="wifi-off" size={16} />
      <span>You're offline. Showing the last balances we have.</span>
    </div>
  );
}
