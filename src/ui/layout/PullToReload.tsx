import { useEffect, useRef, useState } from "react";
import { Icon } from "../primitives/Icon";
import { isInstalledPwa } from "../../lib/pwa";

const RELOAD_AT = 72;
const MAX_PULL = 96;
const PAGE_PULL = 0.55;

function setPageOffset(value: number, animate: boolean) {
  document.documentElement.style.setProperty("--pull-offset", `${value}px`);
  document.documentElement.style.setProperty("--pull-transition", animate ? "220ms" : "0ms");
}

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
      setPageOffset(0, true);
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
      setPageOffset(next * PAGE_PULL, false);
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
      reset();
      // shortcut: full reload, not a data refetch; swap to query invalidation for an in-place refresh.
      window.setTimeout(() => window.location.reload(), 220);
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
      setPageOffset(0, false);
    };
  }, []);

  if (distance === 0 && !reloading) return null;

  const ready = distance >= RELOAD_AT;
  const progress = Math.min(distance / RELOAD_AT, 1);
  const offset = reloading ? 0 : Math.min(distance, 72) - 44;

  return (
    <>
      <div
        className={["pull-reload", reloading ? "pull-reload--spin" : ""].filter(Boolean).join(" ")}
        data-ready={ready}
        aria-hidden="true"
        style={{
          opacity: reloading ? 1 : Math.min(distance / 44, 1),
          transform: `translate(-50%, ${offset}px)`
        }}
      >
        <span
          className="pull-reload__icon"
          style={reloading ? undefined : { transform: `rotate(${progress * 180}deg)` }}
        >
          <Icon name="refresh" size={18} />
        </span>
      </div>
      <span className="visually-hidden" role="status">
        {reloading ? "Reloading" : ""}
      </span>
    </>
  );
}
