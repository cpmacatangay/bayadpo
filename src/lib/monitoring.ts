import * as Sentry from "@sentry/react";

let initialized = false;

export function initMonitoring() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!import.meta.env.PROD || !dsn || initialized) return;

  initialized = true;
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false
    },
    tracesSampleRate: 0,
    beforeSend(event) {
      // Keep invite tokens, auth headers, and account details out of error reports.
      delete event.request;
      delete event.user;
      return event;
    }
  });
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (!initialized) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}
