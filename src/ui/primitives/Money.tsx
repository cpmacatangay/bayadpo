import { formatMoneyLabel, formatMoneyParts } from "../../lib/format";

type MoneyProps = {
  minor: number;
  tone?: "default" | "positive" | "negative" | "zero";
  size?: "display" | "lg" | "md" | "sm";
  className?: string;
  currency?: string;
};

export function Money({
  minor,
  tone = "default",
  size = "md",
  className,
  currency = "PHP"
}: MoneyProps) {
  const parts = formatMoneyParts(minor, currency);
  const resolvedTone = minor === 0 ? "zero" : tone;
  const label = formatMoneyLabel(minor, currency);

  return (
    <span
      className={[
        "money",
        size === "display" ? "money--display" : "",
        size === "lg" ? "money--lg" : "",
        size === "sm" ? "money--sm" : "",
        resolvedTone === "positive" ? "money--positive" : "",
        resolvedTone === "negative" ? "money--negative" : "",
        resolvedTone === "zero" ? "money--zero" : "",
        className ?? ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="visually-hidden">{label}</span>
      <span aria-hidden="true">
        {parts.negative ? "−" : ""}
        {parts.symbol}
        {parts.integer}
        <span className="money__fraction">.{parts.fraction}</span>
      </span>
    </span>
  );
}
