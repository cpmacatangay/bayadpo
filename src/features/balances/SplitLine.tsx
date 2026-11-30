import type { CSSProperties } from "react";
import type { TilePalette } from "../../ui/people";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { Money } from "../../ui/primitives/Money";

type SplitLinePerson = {
  name: string;
  label?: string;
  palette: TilePalette;
};

type SplitLineProps = {
  debtor: SplitLinePerson;
  creditor: SplitLinePerson;
  amountMinor: number;
  label: string;
  lead?: boolean;
};

export function SplitLine({ debtor, creditor, amountMinor, label, lead = false }: SplitLineProps) {
  const style = lead
    ? ({
        "--tile-bg": debtor.palette.bg,
        "--tile-ink": debtor.palette.ink,
        "--tile-line": debtor.palette.line
      } as CSSProperties)
    : undefined;

  return (
    <div
      className={["split-line", lead ? "split-line--lead" : ""].filter(Boolean).join(" ")}
      style={style}
    >
      <div className="split-line__side">
        <PersonAvatar name={debtor.name} palette={debtor.palette} size={lead ? "md" : "sm"} />
        <span className="split-line__name">{debtor.label ?? debtor.name}</span>
      </div>
      <div className="split-line__middle">
        <span className="split-line__label">{label}</span>
        <Money minor={amountMinor} size={lead ? "lg" : "sm"} />
      </div>
      <div className="split-line__side split-line__side--right">
        <PersonAvatar name={creditor.name} palette={creditor.palette} size={lead ? "md" : "sm"} />
        <span className="split-line__name">{creditor.label ?? creditor.name}</span>
      </div>
    </div>
  );
}
