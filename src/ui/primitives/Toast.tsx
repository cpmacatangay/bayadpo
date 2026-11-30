import { useCallback, useState, type ReactNode } from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { Icon } from "./Icon";
import { ToastContext } from "./toastContext";

type ToastItem = {
  id: number;
  message: string;
};

let nextToastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback((message: string) => {
    nextToastId += 1;
    setToasts((current) => [...current, { id: nextToastId, message }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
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
            <ToastPrimitive.Description>{item.message}</ToastPrimitive.Description>
            <ToastPrimitive.Close className="toast__close" aria-label="Dismiss notification">
              <Icon name="close" size={15} />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="toast-viewport" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
