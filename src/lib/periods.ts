// Reporting periods for the demo year: year to date, a quarter, or one month.
// A period is a URL-safe key ("ytd", "q3", "2026-07") that maps to a date range.

import { DEMO_TODAY, type ISODate } from "@/data/types";
import { formatMonth } from "./format";

export const DEMO_YEAR = DEMO_TODAY.slice(0, 4);
export const QUARTERS = ["q1", "q2", "q3", "q4"] as const;

/** "YYYY-MM" keys from January of the demo year through the current month. */
export const PERIOD_MONTHS: string[] = Array.from({ length: Number(DEMO_TODAY.slice(5, 7)) }, (_, i) => `${DEMO_YEAR}-${String(i + 1).padStart(2, "0")}`);

export function isPeriodKey(v: string | null | undefined): v is string {
  return !!v && (v === "ytd" || (QUARTERS as readonly string[]).includes(v) || PERIOD_MONTHS.includes(v));
}

/** Inclusive ISO date range. Dates compare as text, so day 31 is a safe month end. */
export function periodRange(key: string): { from: ISODate; to: ISODate } {
  if ((QUARTERS as readonly string[]).includes(key)) {
    const first = (Number(key.slice(1)) - 1) * 3 + 1;
    const mm = (m: number) => String(m).padStart(2, "0");
    return { from: `${DEMO_YEAR}-${mm(first)}-01`, to: `${DEMO_YEAR}-${mm(first + 2)}-31` };
  }
  if (PERIOD_MONTHS.includes(key)) return { from: `${key}-01`, to: `${key}-31` };
  return { from: `${DEMO_YEAR}-01-01`, to: DEMO_TODAY };
}

/**
 * The same range with real calendar dates, for people to read: a June period ends "2026-06-30",
 * not the "-31" that `periodRange` uses for text comparison, and never runs past the demo date.
 * The month length comes from UTC date math on fixed inputs, so it is the same on every machine.
 */
export function periodDisplayRange(key: string): { from: ISODate; to: ISODate } {
  const { from, to } = periodRange(key);
  const [year, month] = to.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${to.slice(0, 8)}${String(Math.min(Number(to.slice(8)), lastDay)).padStart(2, "0")}`;
  return { from, to: end > DEMO_TODAY ? DEMO_TODAY : end };
}

/** "Year to date", "Q3 2026" or "July 2026". */
export function periodLabel(key: string): string {
  if ((QUARTERS as readonly string[]).includes(key)) return `${key.toUpperCase()} ${DEMO_YEAR}`;
  if (PERIOD_MONTHS.includes(key)) return formatMonth(key);
  return "Year to date";
}

/** The "YYYY-MM" months a period covers (up to the current month). */
export function periodMonths(key: string): string[] {
  const { from, to } = periodRange(key);
  return PERIOD_MONTHS.filter((m) => `${m}-01` >= from && `${m}-01` <= to);
}
