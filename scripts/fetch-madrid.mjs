#!/usr/bin/env node
// Fetches Real Madrid's La Liga matches from openfootball/football.json (https://github.com/openfootball/football.json,
// public domain, no key) and writes one candle per match to src/data/madrid-candles.json, for the background candles
// behind Home's Contact section. Run before `next build`.
//
// - Seasons: every es.1 file from 2012-13 (the first the repository has) to the current one. Matches without a
//   full-time score (not played yet) are left out.
// - The candle's price is Real Madrid's form: their goal difference over their last 10 league matches, rolling across
//   seasons (no reset). open = the form before kickoff; close = after full time, this match's goal difference added
//   and the one from 10 matches back dropped. The wicks know only the score line at kickoff (0-0), half time and full
//   time, applied to the open: `path` is [open, open + half time, close], high and low its best and worst. Where the
//   file has no half-time score, the path is [open, close]. Nothing is invented between them. The series starts at
//   the 11th match, the first with a full window.
// - Never breaks the build: on any failure it keeps the committed snapshot and exits 0 with a warning.
import { readFile, writeFile } from "node:fs/promises";

const OUT = new URL("../src/data/madrid-candles.json", import.meta.url);
const BASE = "https://raw.githubusercontent.com/openfootball/football.json/master";
const FIRST = 2012;
const RM = /^Real Madrid( CF)?$/;
const WINDOW = 10;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Short names, the same in every season (the files changed their naming in 2020-21). */
const ALIAS = {
  "Atlético de Madrid": "Atlético Madrid",
  "Real Sociedad de Fútbol": "Real Sociedad",
  "Real Betis Balompié": "Real Betis",
  "Rayo Vallecano de Madrid": "Rayo Vallecano",
  "Celta de Vigo": "Celta",
  "Espanyol de Barcelona": "Espanyol",
  "Espanyol Barcelona": "Espanyol",
  "Deportivo Alavés": "Alavés",
  "Deportivo La Coruña": "Deportivo",
  "CA Osasuna": "Osasuna",
  "Levante UD": "Levante",
};
const club = (name) => {
  if (RM.test(name)) return "Real Madrid";
  const short = name.replace(/^(FC|CF|Club|SD|UD|CD|RC|RCD)\s+/, "").replace(/\s+(FC|CF|SAD)$/, "");
  return ALIAS[short] ?? short;
};
const day = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
};

async function season(y) {
  const name = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  const res = await fetch(`${BASE}/${name}/es.1.json`, { signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const { matches } = await res.json();
  return { name, matches };
}

async function build() {
  const now = new Date().getUTCFullYear();
  const matches = [];
  let seasons = 0;
  const missing = [];
  for (let y = FIRST; y <= now; y++) {
    const s = await season(y);
    if (!s) {
      if (y === FIRST) throw new Error(`no file for ${FIRST}`);
      // Only the newest season may be missing (the next one, not published yet). A gap in the middle would make the
      // rolling form run across it, so it counts as a failed fetch and the committed snapshot stays.
      missing.push(y);
      continue;
    }
    if (missing.length) throw new Error(`season ${missing[0]} is missing but ${y} exists (a gap in the series)`);
    const played = s.matches
      .filter((m) => (RM.test(m.team1) || RM.test(m.team2)) && Array.isArray(m.score?.ft))
      .sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));
    if (played.length) seasons += 1;
    matches.push(...played);
  }
  const gds = [];
  const candles = [];
  let noHalfTime = 0;
  let form = 0;
  matches.forEach((m, i) => {
    const home = RM.test(m.team1);
    const diff = ([a, b]) => (home ? a - b : b - a);
    const ht = Array.isArray(m.score.ht) ? diff(m.score.ht) : null;
    const ft = diff(m.score.ft);
    gds.push(ft);
    const open = form;
    form += ft - (i >= WINDOW ? gds[i - WINDOW] : 0);
    if (i < WINDOW) return;
    if (ht === null) noHalfTime += 1;
    const path = ht === null ? [open, form] : [open, open + ht, form];
    const [g1, g2] = m.score.ft;
    candles.push({
      open,
      close: form,
      high: Math.max(...path),
      low: Math.min(...path),
      path,
      dropped: gds[i - WINDOW],
      label: `${day(m.date)}: ${club(m.team1)} ${g1}, ${club(m.team2)} ${g2}. Form ${open} to ${form}.`,
    });
  });
  return { candles, seasons, noHalfTime, latest: matches.at(-1)?.date ?? "" };
}

try {
  const { candles, seasons, noHalfTime, latest } = await build();
  if (candles.length < 300) throw new Error(`only ${candles.length} matches`);
  const data = {
    note: "Real Madrid's La Liga matches from openfootball/football.json (public domain). Written by scripts/fetch-madrid.mjs.",
    source: "https://github.com/openfootball/football.json",
    latest,
    candles,
  };
  await writeFile(OUT, `${JSON.stringify(data)}\n`);
  console.log(`fetch-madrid: ${candles.length} matches in ${seasons} seasons, the latest on ${latest} (${noHalfTime} without a half-time score).`);
} catch (err) {
  const old = JSON.parse(await readFile(OUT, "utf8").catch(() => "{}"));
  console.warn(`fetch-madrid: warning: ${err.message}; keeping the snapshot (${old.candles?.length ?? 0} matches, to ${old.latest ?? "none"}).`);
}
