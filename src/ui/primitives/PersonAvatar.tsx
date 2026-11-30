import type { CSSProperties } from "react";
import { initials, type TilePalette } from "../people";

type PersonAvatarProps = {
  name: string;
  palette: TilePalette;
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function PersonAvatar({ name, palette, size = "md", className }: PersonAvatarProps) {
  return (
    <span
      className={[
        "avatar",
        size === "sm" ? "avatar--sm" : size === "lg" ? "avatar--lg" : "",
        className ?? ""
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          "--tile-bg": palette.bg,
          "--tile-ink": palette.ink,
          "--tile-line": palette.line
        } as CSSProperties
      }
      aria-hidden="true"
      title={name}
    >
      {initials(name)}
    </span>
  );
}
