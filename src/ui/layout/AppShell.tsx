import { Outlet, ScrollRestoration } from "react-router-dom";
import { OfflineBanner } from "../primitives/Feedback";
import { useOnlineStatus } from "../useOnlineStatus";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { SkipLink } from "./SkipLink";

export function AppShell() {
  const online = useOnlineStatus();

  return (
    <div className="app-shell">
      <ScrollRestoration />
      <SkipLink />
      <Sidebar />
      <div className="app-shell__body">
        <OfflineBanner online={online} />
        <main className="app-main" id="main" tabIndex={-1}>
          <div className="app-main__inner">
            <Outlet />
          </div>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
