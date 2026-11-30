import { Slot } from "@radix-ui/react-slot";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "quiet" | "danger";
type ButtonSize = "md" | "sm";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  isLoading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
};

function buttonClassName({
  variant = "primary",
  size = "md",
  full = false,
  className
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  className?: string;
}) {
  return [
    "button",
    variant !== "primary" ? `button--${variant}` : "",
    size === "sm" ? "button--small" : "",
    full ? "button--full" : "",
    className ?? ""
  ]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  asChild = false,
  variant = "primary",
  size = "md",
  full = false,
  isLoading = false,
  loadingLabel,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = buttonClassName({ variant, size, full, className });

  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      className={classes}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <span className="button__spinner" aria-hidden="true" /> : null}
      {isLoading ? (loadingLabel ?? children) : children}
    </button>
  );
}
