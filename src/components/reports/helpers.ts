const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-03" -> "Mar" (or "March 2026" when `long`). */
export function monthLabel(key: string, long = false): string {
  const [y, m] = key.split("-").map(Number);
  return long ? `${LONG[m - 1]} ${y}` : SHORT[m - 1];
}
