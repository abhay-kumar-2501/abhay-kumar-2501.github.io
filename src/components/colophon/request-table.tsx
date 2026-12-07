"use client";

import { useState, useSyncExternalStore } from "react";

import { FactRow } from "@/components/content/figures";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, TableSortButton } from "@/components/ui/table";

/**
 * The Colophon's measured part: four figures and one sortable table of this page's own requests, read from the
 * browser's Performance API (navigation + resource entries) on this visit, and kept up to date through a
 * PerformanceObserver. Nothing here is hard-coded. Before hydration (and without JS) it renders a plain sentence.
 */

type Kind = "page" | "script" | "stylesheet" | "font" | "image" | "data" | "other";
type SortKey = "name" | "kind" | "size" | "time";
type Dir = "ascending" | "descending";

type Entry = {
  id: number;
  name: string;
  host: string;
  url: string;
  kind: Kind;
  /** null when the browser reports no size (cross-origin without permission, or an empty body). */
  bytes: number | null;
  cached: boolean;
  took: number;
};

type Snapshot = { measured: boolean; entries: readonly Entry[]; ready: number | null; elements: number };

const KIND_LABEL: Record<Kind, string> = {
  page: "Page",
  script: "JS",
  stylesheet: "CSS",
  font: "Font",
  image: "Image",
  data: "Data",
  other: "Other",
};

const fmtBytes = (b: number) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : b >= 1024 ? `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} kB` : `${Math.round(b)} B`;
const fmtMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`);
const middle = (s: string) => (s.length > 34 ? `${s.slice(0, 16)}…${s.slice(-14)}` : s);

function kindOf(r: PerformanceEntry, path: string): Kind {
  if (r.entryType === "navigation") return "page";
  const p = path.toLowerCase();
  const initiator = (r as PerformanceResourceTiming).initiatorType;
  if (/\.(woff2?|ttf|otf|eot)$/.test(p)) return "font";
  if (/\.css$/.test(p)) return "stylesheet";
  if (/\.m?js$/.test(p)) return "script";
  if (/\.(png|jpe?g|gif|svg|webp|avif|ico|bmp)$/.test(p)) return "image";
  if (/\.(json|xml|txt|csv)$/.test(p) || /^(fetch|xmlhttprequest|beacon)$/.test(initiator)) return "data";
  if (/\.html?$/.test(p) || p.endsWith("/")) return "page";
  if (initiator === "script") return "script";
  if (initiator === "img" || initiator === "image") return "image";
  return "other";
}

function build(): Snapshot {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const all: PerformanceEntry[] = [...(nav ? [nav] : []), ...performance.getEntriesByType("resource")];
  const entries = all.map((r, id): Entry => {
    let host = "";
    let path = r.name;
    let name = r.name;
    try {
      const u = new URL(r.name, location.href);
      host = u.host === location.host ? "" : u.host;
      path = u.pathname;
      name = decodeURIComponent(u.pathname.split("/").pop() || "") || (r.entryType === "navigation" ? "index" : u.host);
    } catch {
      // keep the raw name
    }
    const t = r as PerformanceResourceTiming;
    const end = Math.max(r.startTime, t.responseEnd || r.startTime + r.duration);
    // A server on another origin that sends no Timing-Allow-Origin gets its sizes and phases zeroed.
    const hidden = r.entryType === "resource" && !t.requestStart;
    const bytes = hidden ? 0 : t.encodedBodySize || t.decodedBodySize || 0;
    const cached = !hidden && t.transferSize === 0 && t.decodedBodySize > 0;
    return { id, name, host, url: r.name, kind: kindOf(r, path), bytes: bytes || null, cached, took: end - r.startTime };
  });
  return {
    measured: true,
    entries,
    ready: nav && nav.domContentLoadedEventEnd ? nav.domContentLoadedEventEnd : null,
    elements: document.getElementsByTagName("*").length,
  };
}

const SERVER: Snapshot = { measured: false, entries: [], ready: null, elements: 0 };
let cache: Snapshot = SERVER;
let cacheKey = "";

function getSnapshot(): Snapshot {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const key = `${performance.getEntriesByType("resource").length}|${nav?.domContentLoadedEventEnd ?? 0}|${document.getElementsByTagName("*").length}`;
  if (key !== cacheKey) {
    cacheKey = key;
    cache = build();
  }
  return cache;
}

function subscribe(onChange: () => void) {
  let po: PerformanceObserver | null = null;
  try {
    po = new PerformanceObserver(onChange);
    po.observe({ type: "resource" });
  } catch {
    po = null;
  }
  window.addEventListener("load", onChange);
  return () => {
    po?.disconnect();
    window.removeEventListener("load", onChange);
  };
}

/** Unknown values always sort last, whichever way the column runs. */
function compare(a: Entry, b: Entry, key: SortKey, dir: Dir): number {
  const sign = dir === "ascending" ? 1 : -1;
  if (key === "size") {
    if (a.bytes === null || b.bytes === null) return a.bytes === b.bytes ? a.id - b.id : a.bytes === null ? 1 : -1;
    return (a.bytes - b.bytes) * sign || a.id - b.id;
  }
  if (key === "time") return (a.took - b.took) * sign || a.id - b.id;
  if (key === "kind") return KIND_LABEL[a.kind].localeCompare(KIND_LABEL[b.kind], "en") * sign || a.id - b.id;
  return a.name.localeCompare(b.name, "en") * sign || a.id - b.id;
}

const COLUMNS: { key: SortKey; label: string; numeric?: boolean; first: Dir; phrase: [string, string] }[] = [
  { key: "name", label: "File", first: "ascending", phrase: ["A to Z", "Z to A"] },
  { key: "kind", label: "Kind", first: "ascending", phrase: ["A to Z", "Z to A"] },
  { key: "size", label: "Size", numeric: true, first: "descending", phrase: ["smallest first", "largest first"] },
  { key: "time", label: "Time", numeric: true, first: "descending", phrase: ["fastest first", "slowest first"] },
];

export function RequestTable() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const [sort, setSort] = useState<{ key: SortKey; dir: Dir }>({ key: "size", dir: "descending" });
  const [announce, setAnnounce] = useState("");

  if (!snap.measured) {
    return (
      <p className="max-w-measure text-muted-foreground">
        The figures and the table are read from your browser as the page loads, so they need JavaScript.
      </p>
    );
  }

  const { entries } = snap;
  const rows = entries.slice().sort((a, b) => compare(a, b, sort.key, sort.dir));
  const known = entries.filter((e) => e.bytes !== null);
  const unknown = entries.length - known.length;
  const total = known.reduce((s, e) => s + (e.bytes ?? 0), 0);

  function onSort(key: SortKey) {
    const col = COLUMNS.find((c) => c.key === key)!;
    const dir: Dir = sort.key === key ? (sort.dir === "ascending" ? "descending" : "ascending") : col.first;
    setSort({ key, dir });
    setAnnounce(`Sorted by ${col.label.toLowerCase()}, ${col.phrase[dir === "ascending" ? 0 : 1]}.`);
  }

  return (
    <div>
      <FactRow
        items={[
          { value: String(entries.length), label: "Requests, this page included" },
          {
            value: fmtBytes(total),
            label: unknown ? "Weight as delivered to this browser, at least" : "Weight as delivered to this browser",
          },
          { value: snap.ready === null ? "—" : fmtMs(snap.ready), label: "Ready in, until the page was parsed" },
          { value: snap.elements.toLocaleString("en-US"), label: "Elements in the page right now" },
        ]}
      />

      <div className="mt-12">
        <Table>
          <TableCaption>Every file this page loaded. The column headings sort the table.</TableCaption>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((c) => {
                const active = sort.key === c.key;
                return (
                  <TableHead
                    key={c.key}
                    aria-sort={active ? sort.dir : "none"}
                    className={c.numeric ? "px-2 text-right sm:px-3" : "px-2 sm:px-3"}
                  >
                    <TableSortButton direction={active ? sort.dir : "none"} onClick={() => onSort(c.key)}>
                      {c.label}
                    </TableSortButton>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="px-2 sm:px-3">
                  <span title={e.url} className="block max-w-32 truncate sm:max-w-none">
                    {middle(e.name)}
                  </span>
                  {e.host && <span className="block type-caption text-muted-foreground">{e.host}</span>}
                </TableCell>
                <TableCell className="px-2 sm:px-3">{KIND_LABEL[e.kind]}</TableCell>
                <TableCell className="px-2 text-right whitespace-nowrap sm:px-3">
                  {e.bytes === null ? (
                    <span title="The browser reports no size for this file">
                      <span aria-hidden>—</span>
                      <span className="sr-only">No size reported</span>
                    </span>
                  ) : (
                    <>
                      {fmtBytes(e.bytes)}
                      {e.cached && <span className="block type-caption text-muted-foreground">cached</span>}
                    </>
                  )}
                </TableCell>
                <TableCell className="px-2 text-right whitespace-nowrap sm:px-3">{fmtMs(e.took)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>
      </div>

      {unknown > 0 && (
        <p className="mt-3 max-w-caption type-caption text-muted-foreground">
          {unknown} {unknown === 1 ? "file reports" : "files report"} no size, usually because{" "}
          {unknown === 1 ? "it" : "they"} came from another server that doesn’t share it, so the total weight is a
          minimum.
        </p>
      )}
    </div>
  );
}
