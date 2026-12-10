import { useCallback, useMemo, useState, type ReactNode } from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { Icon } from "./Icon";
import { ToastContext } from "./toastContext";

type ToastItem = {
  id: number;
  message: string;
  hint?: boolean;
};

const MAX_TOASTS = 3;
const SWIPE_HINT_KEY = "bayadpo.toastSwipeHint";
let nextToastId = 0;

function shouldShowSwipeHint() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  if (!window.matchMedia("(pointer: coarse)").matches) return false;
  try {
    return !window.localStorage.getItem(SWIPE_HINT_KEY);
  } catch {
    return true;
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showHint, setShowHint] = useState(shouldShowSwipeHint);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (message: string) => {
      nextToastId += 1;
      setToasts((current) => {
        if (current.some((item) => item.message === message)) return current;
        return [
          ...current.slice(-(MAX_TOASTS - 1)),
          { id: nextToastId, message, hint: showHint && current.length === 0 }
        ];
      });
      if (showHint) {
        setShowHint(false);
        try {
          window.localStorage.setItem(SWIPE_HINT_KEY, "1");
        } catch {
          // Storage can be unavailable in private modes; the hint just repeats later.
        }
      }
    },
    [showHint]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      <ToastPrimitive.Provider swipeDirection="right" duration={5000}>
        {children}
        {toasts.map((item) => (
          <ToastPrimitive.Root
            key={item.id}
            className="toast"
            onOpenChange={(open) => {
              if (!open) remove(item.id);
            }}
          >
            <div className="toast__copy">
              <ToastPrimitive.Description>{item.message}</ToastPrimitive.Description>
              {item.hint ? (
                <p className="toast__hint" aria-hidden="true">
                  Swipe right to dismiss.
                </p>
              ) : null}
            </div>
            <ToastPrimitive.Close className="toast__close" aria-label={`Dismiss: ${item.message}`}>
              <Icon name="close" size={15} />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="toast-viewport" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
