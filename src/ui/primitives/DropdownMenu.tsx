import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

type DropdownMenuContentProps = {
  children: ReactNode;
  align?: "start" | "center" | "end";
  sideOffset?: number;
  label?: string;
};

export function DropdownMenuContent({
  children,
  align = "end",
  sideOffset = 8,
  label
}: DropdownMenuContentProps) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        className="menu"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
      >
        {label ? (
          <DropdownMenuPrimitive.Label className="menu__label">{label}</DropdownMenuPrimitive.Label>
        ) : null}
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
}

export const DropdownMenuItem = DropdownMenuPrimitive.Item;
export const DropdownMenuSeparator = DropdownMenuPrimitive.Separator;
