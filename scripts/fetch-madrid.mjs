#!/usr/bin/env node
// Fetches Real Madrid's La Liga matches from openfootball/football.json (https://github.com/openfootball/football.json,
// public domain, no key) and writes one candle per match to src/data/madrid-candles.json, for the background candles
// behind Home's Contact section. Run before `next build`.
//
// - Seasons: every es.1 file from 2012-13 (the first the repository has) to the current one. Matches without a
//   full-time score (not played yet) are left out.
// - The candle's price is Real Madrid's goal difference for the season so far: open = before kickoff, close = after
//   full time. The wicks know only three score lines, kickoff (0-0), half time and full time: high and low are the
//   best and worst of those, added to the open. Where the file has no half-time score, the wicks use kickoff and full
//   time only. `path` is the price at those moments, in order. Nothing is invented between them.
// - `mark` names the season on its first match ("2014-15"; goal difference starts again at 0 there).
// - Never breaks the build: on any failure it keeps the committed snapshot and exits 0 with a warning.
import { readFile, writeFile } from "node:fs/promises";

const OUT = new URL("../src/data/madrid-candles.json", import.meta.url);
const BASE = "https://raw.githubusercontent.com/openfootball/football.json/master";
const FIRST = 2012;
const RM = /^Real Madrid( CF)?$/;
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
  const candles = [];
  let seasons = 0;
  let noHalfTime = 0;
  let latest = "";
  for (let y = FIRST; y <= now; y++) {
    const s = await season(y);
    if (!s) {
      if (y === FIRST) throw new Error(`no file for ${FIRST}`);
      continue;
    }
    const played = s.matches
      .filter((m) => (RM.test(m.team1) || RM.test(m.team2)) && Array.isArray(m.score?.ft))
      .sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));
    if (!played.length) continue;
    seasons += 1;
    let gd = 0;
    played.forEach((m, i) => {
      const home = RM.test(m.team1);
      const diff = ([a, b]) => (home ? a - b : b - a);
      const ht = Array.isArray(m.score.ht) ? diff(m.score.ht) : null;
      const ft = diff(m.score.ft);
      if (ht === null) noHalfTime += 1;
      const lines = ht === null ? [0, ft] : [0, ht, ft];
      const open = gd;
      gd += ft;
      const [g1, g2] = m.score.ft;
      candles.push({
        open,
        close: gd,
        high: open + Math.max(...lines),
        low: open + Math.min(...lines),
        path: lines.map((v) => open + v),
        label: `${day(m.date)}: ${club(m.team1)} ${g1}, ${club(m.team2)} ${g2}. Goal difference ${open} to ${gd}.`,
        ...(i === 0 ? { mark: s.name } : {}),
      });
      latest = m.date;
    });
  }
  return { candles, seasons, noHalfTime, latest };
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
