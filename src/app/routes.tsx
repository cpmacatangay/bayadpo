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
const OAuthCallbackPage = lazy(() =>
  import("../features/auth/OAuthCallbackPage").then((module) => ({
    default: module.OAuthCallbackPage
  }))
);
const PrivacyPage = lazy(() =>
  import("../features/legal/PrivacyPage").then((module) => ({ default: module.PrivacyPage }))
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
const EditExpensePage = lazy(() =>
  import("../features/expenses/EditExpensePage").then((module) => ({
    default: module.EditExpensePage
  }))
);
const ExpenseDetailPage = lazy(() =>
  import("../features/expenses/ExpenseDetailPage").then((module) => ({
    default: module.ExpenseDetailPage
  }))
);
const GroupDetailPage = lazy(() =>
  import("../features/groups/GroupDetailPage").then((module) => ({
    default: module.GroupDetailPage
  }))
);
const CreateGroupPage = lazy(() =>
  import("../features/groups/CreateGroupPage").then((module) => ({
    default: module.CreateGroupPage
  }))
);
const JoinGroupPage = lazy(() =>
  import("../features/groups/JoinGroupPage").then((module) => ({
    default: module.JoinGroupPage
  }))
);
const FriendDetailPage = lazy(() =>
  import("../features/friends/FriendDetailPage").then((module) => ({
    default: module.FriendDetailPage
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
    path: "/auth/callback",
    element: withSuspense(<OAuthCallbackPage />, <AuthLoadingScreen label="Finishing sign in" />),
    errorElement: <RouteErrorBoundary />
  },
  {
    path: "/privacy",
    element: withSuspense(<PrivacyPage />, <AuthLoadingScreen label="Loading privacy" />),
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
            path: "expenses/:expenseId",
            element: withSuspense(<ExpenseDetailPage />, <PageFallback label="Loading expense" />)
          },
          {
            path: "expenses/:expenseId/edit",
            element: withSuspense(
              <EditExpensePage />,
              <PageFallback label="Loading expense form" />
            )
          },
          {
            path: "groups/new",
            element: withSuspense(<CreateGroupPage />, <PageFallback label="Opening the form" />)
          },
          {
            path: "groups/:groupId",
            element: withSuspense(<GroupDetailPage />, <PageFallback label="Loading group" />)
          },
          {
            path: "friends/:friendId",
            element: withSuspense(<FriendDetailPage />, <PageFallback label="Loading friend" />)
          },
          {
            path: "join/:token",
            element: withSuspense(<JoinGroupPage />, <PageFallback label="Checking invite" />)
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
