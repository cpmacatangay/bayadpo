export const PHP = "PHP";
export const MANILA_TIME_ZONE = "Asia/Manila";

export type MoneyParts = {
  negative: boolean;
  symbol: string;
  integer: string;
  fraction: string;
  currency: string;
};

const moneyFormatterCache = new Map<string, Intl.NumberFormat>();

function moneyFormatter(locale: string, currency: string) {
  const key = `${locale}:${currency}`;
  const cached = moneyFormatterCache.get(key);
  if (cached) return cached;

  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  moneyFormatterCache.set(key, formatter);
  return formatter;
}

export function formatMoneyParts(minor: number, currency = PHP, locale = "en-PH"): MoneyParts {
  const negative = minor < 0;
  const formatted = moneyFormatter(locale, currency).format(Math.abs(minor) / 100);
  const decimalIndex = formatted.lastIndexOf(".");
  const head = decimalIndex >= 0 ? formatted.slice(0, decimalIndex) : formatted;
  const fraction = decimalIndex >= 0 ? formatted.slice(decimalIndex + 1) : "00";
  const symbolMatch = head.match(/^[^\d]*/);
  const symbol = symbolMatch?.[0] ?? "";
  const integer = head.slice(symbol.length);

  return { negative, symbol, integer, fraction, currency };
}

export function formatMoney(minor: number, currency = PHP, locale = "en-PH") {
  const parts = formatMoneyParts(minor, currency, locale);
  return `${parts.negative ? "-" : ""}${parts.symbol}${parts.integer}.${parts.fraction}`;
}

export function formatMoneyLabel(minor: number, currency = PHP) {
  const formatted = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    currencyDisplay: "name",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Math.abs(minor) / 100);

  return minor < 0 ? `minus ${formatted}` : formatted;
}

export function formatMinorInput(minor: number | null): string {
  if (minor === null) return "";
  return (minor / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function parseMoneyToMinor(value: string): number | null {
  const cleaned = value.replace(/[₱,\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d*(\.\d{0,2})?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}

export function formatRelativeTime(value: string, now = new Date()): string {
  const date = new Date(value);
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const minutes = Math.floor(diffMs / 60_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return formatManilaDate(date, { month: "short", day: "numeric" });
}

export function formatManilaDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: MANILA_TIME_ZONE,
    ...options
  }).format(date);
}

export function formatManilaDateTime(value: string | Date) {
  return formatManilaDate(value, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export function formatMemberCount(count: number) {
  return `${count} ${count === 1 ? "person" : "people"}`;
}

export function formatNameList(names: string[]) {
  if (names.length === 0) return "";
  return new Intl.ListFormat("en-PH", { style: "long", type: "conjunction" }).format(names);
}

export function todayManilaISO(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MANILA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

/** A spoken, currency-aware label for amounts that appear as money figures. */
export function spokenMoney(minor: number, currency = PHP) {
  return formatMoneyLabel(minor, currency);
}
