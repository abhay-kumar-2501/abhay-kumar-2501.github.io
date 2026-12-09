import Link from "next/link";

import { formatPercent } from "@/lib/sentiment-format";
import { CALL, type CallEnd } from "./call-content";

/** "Make the call" without JS (rendered inside <noscript>): the answer, stated, with the link to the case. */
export function CallAnswer({ end }: { end: CallEnd }) {
  return (
    <p className="max-w-measure">
      Our strategy finished <b className="text-data-negative tabular">{formatPercent(end.strategy)}</b>, against{" "}
      {formatPercent(end.buyHold)} for buy and hold. It had looked good in validation, but not on days it
      hadn&apos;t seen.{" "}
      <Link href={CALL.link.href} className="link rounded-[2px] type-small whitespace-nowrap">
        {CALL.link.label}
      </Link>
    </p>
  );
}
