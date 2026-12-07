/** Shared id scheme so <FootnoteRef> and <FootnoteList> always agree. */
export function fnId(n: number, prefix = "") {
  return `${prefix}fn-${n}`;
}

export function fnRefId(n: number, prefix = "") {
  return `${prefix}fnref-${n}`;
}
