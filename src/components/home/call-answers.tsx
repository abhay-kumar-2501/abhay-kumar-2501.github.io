import Link from "next/link";

import { CALL, MINUS } from "./call-content";

/** "Make the call" without JS (rendered inside <noscript>): the answer, stated, with the link to the case. */
export function CallAnswer() {
  return (
    <p className="max-w-measure">
      Our strategy finished <b className="text-data-negative tabular">{MINUS}12.95%</b>, against +47.09% for
      buy-and-hold. In validation it had looked like skill. On days it hadn’t seen, it wasn’t.{" "}
      <Link href={CALL.link.href} className="link rounded-[2px] type-small whitespace-nowrap">
        {CALL.link.label}
      </Link>
    </p>
  );
}
