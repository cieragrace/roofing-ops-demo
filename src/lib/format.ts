// Deterministic formatters (no Intl / locale / timezone dependence, so server
// HTML and client render always match). Money is integer cents. Dates are
// ISO "YYYY-MM-DD" strings.

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_MS = 86_400_000;

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 123456 -> "$1,234.56". Pass `{ cents: false }` for whole dollars ("$1,235"). */
export function formatMoney(cents: number, opts: { cents?: boolean } = {}): string {
  const showCents = opts.cents ?? true;
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  if (!showCents) return `${sign}$${group(Math.round(abs / 100))}`;
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, "0");
  return `${sign}$${group(dollars)}.${rem}`;
}

/** 123456789 -> "$1.23M", 4525000 -> "$45.3K", 98000 -> "$980". For tiles and charts. */
export function formatMoneyCompact(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const sign = cents < 0 ? "-" : "";
  if (dollars >= 1_000_000) return `${sign}$${(dollars / 1_000_000).toFixed(2)}M`;
  if (dollars >= 10_000) return `${sign}$${(dollars / 1000).toFixed(1)}K`;
  return `${sign}$${group(Math.round(dollars))}`;
}

/** 1234.5 -> "1,235"; formatNumber(1234.5, 1) -> "1,234.5". */
export function formatNumber(n: number, decimals = 0): string {
  const fixed = n.toFixed(decimals);
  const [whole, frac] = fixed.split(".");
  return frac ? `${group(Number(whole))}.${frac}` : group(Number(whole));
}

/** 0.6 -> "60%". */
export function formatPercent(ratio: number, decimals = 0): string {
  return `${(ratio * 100).toFixed(decimals)}%`;
}

function parts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

/** "2026-11-20" -> "Nov 20, 2026". Empty/undefined -> "—". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const { y, m, d } = parts(iso);
  return `${MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}

/** "2026-11-20" -> "Nov 20". */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const { m, d } = parts(iso);
  return `${MONTHS_SHORT[m - 1]} ${d}`;
}

/** "2026-11-20" or "2026-11" -> "Nov". */
export function formatMonthShort(iso: string): string {
  return MONTHS_SHORT[parts(iso).m - 1];
}

/** "2026-11-20" or "2026-11" -> "November 2026". */
export function formatMonth(iso: string): string {
  const { y, m } = parts(iso);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

function toUtc(iso: string): number {
  const { y, m, d } = parts(iso);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Add (or subtract) whole days to an ISO date. */
export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 1 -> "1 day", 3.25 -> "3.3 days". */
export function formatDays(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `${r} ${r === 1 ? "day" : "days"}`;
}
