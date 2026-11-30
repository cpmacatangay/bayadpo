type BrandMarkProps = {
  size?: number;
  className?: string;
};

/**
 * A receipt torn at the bottom and split into two halves: ink on the left, the
 * pale data tint on the right. The mark is drawn by hand so it stays ours.
 */
export function BrandMark({ size = 32, className }: BrandMarkProps) {
  return (
    <svg
      className={["brand-mark", className ?? ""].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className="brand-mark__ink" d="M16 3.5H9A2 2 0 0 0 7 5.5V28l3 2 3-2 3 2V3.5Z" />
      <path className="brand-mark__tint" d="M16 3.5h9a2 2 0 0 1 2 2V28l-3 2-3-2-3 2-2-1.4V3.5Z" />
      <path className="brand-mark__split" d="M16 3.5V30.2" />
    </svg>
  );
}

type WordmarkProps = {
  markSize?: number;
  className?: string;
};

export function Wordmark({ markSize = 30, className }: WordmarkProps) {
  return (
    <span className={["wordmark", className ?? ""].filter(Boolean).join(" ")}>
      <BrandMark size={markSize} />
      <span className="wordmark__text">
        Bayad<span className="wordmark__po">Po</span>
      </span>
    </span>
  );
}
