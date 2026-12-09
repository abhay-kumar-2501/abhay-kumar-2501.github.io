import { MINUS } from "@/lib/sentiment";

/** "-12.95%" -> "−12.95%" (real minus sign U+2212, the only dash allowed in visible text). Leaves everything else alone. */
export function formatSigned(value: string): string {
  return value.replace(/^[-\u2212\u2013]/, MINUS);
}
