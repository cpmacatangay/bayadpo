import { useEffect, useRef, useState } from "react";
import { isInstalledPwa } from "../../lib/pwa";

const RELOAD_AT = 72;
const MAX_PULL = 96;

export function PullToReload() {
  const [distance, setDistance] = useState(0);
  const [reloading, setReloading] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pull = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    if (!isInstalledPwa()) return;

    const reset = () => {
      start.current = null;
      pull.current = 0;
      setDistance(0);
    };

    const onStart = (event: TouchEvent) => {
      if (busy.current || window.scrollY > 0) return;
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="menu"]')
      ) {
        return;
      }
      const touch = event.touches[0];
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    };

    const onMove = (event: TouchEvent) => {
      if (!start.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      const dy = touch.clientY - start.current.y;
      const dx = touch.clientX - start.current.x;
      if (dy <= 0 || dy < Math.abs(dx) || window.scrollY > 0) {
        reset();
        return;
      }
      event.preventDefault();
      const next = Math.min(dy, MAX_PULL);
      pull.current = next;
      setDistance(next);
    };

    const onEnd = () => {
      const released = pull.current;
      start.current = null;
      if (released < RELOAD_AT) {
        reset();
        return;
      }
      busy.current = true;
      setReloading(true);
      // shortcut: full reload, not a data refetch; swap to query invalidation for an in-place refresh.
      window.setTimeout(() => window.location.reload(), 120);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", reset);

    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, []);

  if (distance === 0 && !reloading) return null;

  return (
    <div
      className="pull-reload"
      aria-hidden="true"
      style={{
        opacity: Math.min(distance / 44, 1),
        transform: `translate(-50%, ${Math.min(distance, 72) - 44}px)`
      }}
    >
      {reloading ? "Reloading…" : distance >= RELOAD_AT ? "Release to reload" : "Pull to reload"}
    </div>
  );
}
