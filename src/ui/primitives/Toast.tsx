import { useCallback, useMemo, useState, type ReactNode } from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { Icon } from "./Icon";
import { ToastContext } from "./toastContext";

type ToastItem = {
  id: number;
  message: string;
};

const MAX_TOASTS = 3;
let nextToastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback((message: string) => {
    nextToastId += 1;
    setToasts((current) => {
      if (current.some((item) => item.message === message)) return current;
      return [...current.slice(-(MAX_TOASTS - 1)), { id: nextToastId, message }];
    });
  }, []);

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
