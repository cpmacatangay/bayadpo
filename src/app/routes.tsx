/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppShell } from "../ui/layout/AppShell";
import { RequireAuth, AuthLoadingScreen } from "./RequireAuth";
import { RouteErrorBoundary } from "./RouteErrorBoundary";
import { NotFoundPage } from "../pages/NotFoundPage";

const SignInPage = lazy(() =>
  import("../features/auth/SignInPage").then((module) => ({ default: module.SignInPage }))
);
const SignUpPage = lazy(() =>
  import("../features/auth/SignUpPage").then((module) => ({ default: module.SignUpPage }))
);
const DashboardPage = lazy(() =>
  import("../features/dashboard/DashboardPage").then((module) => ({
    default: module.DashboardPage
  }))
);
const FriendsPage = lazy(() =>
  import("../features/friends/FriendsPage").then((module) => ({ default: module.FriendsPage }))
);
const ActivityPage = lazy(() =>
  import("../features/activity/ActivityPage").then((module) => ({ default: module.ActivityPage }))
);
const SettingsPage = lazy(() =>
  import("../features/settings/SettingsPage").then((module) => ({ default: module.SettingsPage }))
);
const AddExpensePage = lazy(() =>
  import("../features/expenses/AddExpensePage").then((module) => ({
    default: module.AddExpensePage
  }))
);

function PageFallback({ label = "Loading your tab" }: { label?: string }) {
  return (
    <div className="route-loading" role="status">
      <span className="route-loading__line" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

function withSuspense(node: ReactNode, fallback: ReactNode) {
  return <Suspense fallback={fallback}>{node}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: withSuspense(<SignInPage />, <AuthLoadingScreen label="Loading sign in" />),
    errorElement: <RouteErrorBoundary />
  },
  {
    path: "/signup",
    element: withSuspense(<SignUpPage />, <AuthLoadingScreen label="Loading sign up" />),
    errorElement: <RouteErrorBoundary />
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            element: withSuspense(<DashboardPage />, <PageFallback />)
          },
          {
            path: "friends",
            element: withSuspense(<FriendsPage />, <PageFallback label="Loading friends" />)
          },
          {
            path: "activity",
            element: withSuspense(<ActivityPage />, <PageFallback label="Loading activity" />)
          },
          {
            path: "add",
            element: withSuspense(<AddExpensePage />, <PageFallback label="Loading expense form" />)
          },
          {
            path: "settings",
            element: withSuspense(<SettingsPage />, <PageFallback label="Loading settings" />)
          }
        ]
      }
    ]
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <RouteErrorBoundary />
  }
]);
