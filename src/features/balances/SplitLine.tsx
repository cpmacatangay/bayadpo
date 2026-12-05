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
  onSelect?: () => void;
  selectLabel?: string;
};

export function SplitLine({
  debtor,
  creditor,
  amountMinor,
  label,
  lead = false,
  onSelect,
  selectLabel
}: SplitLineProps) {
  const className = ["split-line", lead ? "split-line--lead" : ""].filter(Boolean).join(" ");
  const content = (
    <>
      <span className="split-line__side">
        <PersonAvatar name={debtor.name} palette={debtor.palette} size={lead ? "md" : "sm"} />
        <span className="split-line__name">{debtor.label ?? debtor.name}</span>
      </span>
      <span className="split-line__middle">
        <span className="split-line__label">{label}</span>
        <Money minor={amountMinor} size={lead ? "lg" : "sm"} />
      </span>
      <span className="split-line__side split-line__side--right">
        <PersonAvatar name={creditor.name} palette={creditor.palette} size={lead ? "md" : "sm"} />
        <span className="split-line__name">{creditor.label ?? creditor.name}</span>
      </span>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        className={`${className} split-line--button`}
        onClick={onSelect}
        aria-label={selectLabel}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
