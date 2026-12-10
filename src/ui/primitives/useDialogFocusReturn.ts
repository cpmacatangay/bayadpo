import { useRef } from "react";

// Controlled dialogs have no Trigger ref, so Radix would leave focus on <body>.
export function useDialogFocusReturn() {
  const openerRef = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      openerRef.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (event: Event) => {
      if (openerRef.current?.isConnected) {
        event.preventDefault();
        openerRef.current.focus();
      }
    }
  };
}
