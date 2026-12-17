import * as Sentry from "@sentry/react";

let initialized = false;

export function redactInvitePaths<T>(value: T): T {
  if (typeof value === "string") {
    return value
      .replace(/\/join\/[^/?#\s]+/gi, "/join/[redacted]")
      .replace(/%2Fjoin%2F[^/?#\s&]+/gi, "%2Fjoin%2F[redacted]") as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactInvitePaths(item)) as T;
  }
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      output[key] = redactInvitePaths(item);
    }
    return output as T;
  }
  return value;
}

export function scrubBreadcrumb<T extends { message?: string; data?: Record<string, unknown> }>(
  breadcrumb: T
): T {
  return {
    ...breadcrumb,
    ...(breadcrumb.message === undefined ? {} : { message: redactInvitePaths(breadcrumb.message) }),
    ...(breadcrumb.data === undefined ? {} : { data: redactInvitePaths(breadcrumb.data) })
  };
}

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
    beforeBreadcrumb(breadcrumb) {
      return scrubBreadcrumb(breadcrumb);
    },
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
