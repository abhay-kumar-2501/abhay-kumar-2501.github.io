"use client";

import { useSyncExternalStore } from "react";

/**
 * University Park's local time as plain text (plan §8: the status board's clock, toned down to text).
 * The server and the first client render show nothing, so there is no hydration mismatch; the time appears
 * after mount and refreshes within a few seconds of each new minute.
 */

const TIME_ZONE = "America/New_York";

let fmt: Intl.DateTimeFormat | null = null;
function format(): string {
  try {
    fmt ??= new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });
    // "9:22 PM" -> "9:22 pm" (plan wireframe).
    return fmt.format(new Date()).replace(/AM|PM/, (m) => m.toLowerCase());
  } catch {
    return "";
  }
}

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 15000);
  return () => clearInterval(id);
}

export function LocalTime() {
  const time = useSyncExternalStore(subscribe, format, () => "");
  if (!time) return null;
  return (
    <span>
      {" "}
      (local time <span className="tabular">{time}</span>)
    </span>
  );
}
