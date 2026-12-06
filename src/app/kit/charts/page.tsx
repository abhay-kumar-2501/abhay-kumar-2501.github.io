import type { Metadata } from "next";

import { ChartsKit } from "./charts-kit";

// Temporary kit page for the chart layer. Not linked anywhere; remove before launch.
export const metadata: Metadata = {
  title: { absolute: "Charts kit" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ChartsKit />;
}
