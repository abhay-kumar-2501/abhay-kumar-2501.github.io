/**
 * Plain-text formatting shared by every page. Ranges are written in words, never with a dash:
 * "Jan to May 2026", "Oct 2024 to present", "2019 to 2023", "$6M to $13M".
 */

/** Month names, short ("Jan") and long ("January"). The one copy for the site. */
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** The one range joiner. */
const RANGE_JOINER = " to ";

/**
 * "Jan 2026", "May 2026" -> "Jan to May 2026" (a shared trailing year is written once).
 * "Oct 2024", "present" -> "Oct 2024 to present"; "2019", "2023" -> "2019 to 2023"; "$6M", "$13M" -> "$6M to $13M".
 * Equal ends collapse to one value. Pair with keepRangesTogether (@/components/content/prose) where it must not wrap.
 */
export function formatRange(start: string | number, end: string | number): string {
  const a = String(start).trim();
  const b = String(end).trim();
  if (a === b) return a;
  const ya = a.match(/^(.+) (\d{4})$/);
  const yb = b.match(/^(.+) (\d{4})$/);
  if (ya && yb && ya[2] === yb[2]) return `${ya[1]}${RANGE_JOINER}${b}`;
  return `${a}${RANGE_JOINER}${b}`;
}
