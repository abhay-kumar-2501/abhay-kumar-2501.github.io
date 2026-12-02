/* =========================================================
   colophon.js — the "How it's made" page.
   Nothing here is hard-coded: file sizes and timings come from the Performance API (and keep
   coming, through a PerformanceObserver), the last change from GitHub's public API (falling back
   to the page's Last-Modified), contrast ratios from the colours the browser is drawing, and the
   "moving right now" list from the shared animation loop in detail.js.

   Sections
     5.1  vitals · sortable, filterable file table · request waterfall with a crosshair
     5.2  last commit · what the site keeps in this browser
     5.3  swatches · compare any two (buttons, selects or drag) · WCAG 2 contrast checker
     5.4  type tester: only the axes and weights the font link actually downloads
     5.5  the playable spring (now stepped on the shared loop) · live list of awake loop tasks
     5.6  print / search
   Timers and observers stop on pagehide and come back if the page is restored from bfcache.
   ========================================================= */
(() => {
  "use strict";
  const AK = window.AK;
  if (!AK) return;
  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtBytes = (b) => (b >= 1048576 ? (b / 1048576).toFixed(2) + " MB" : b >= 1024 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + " kB" : Math.round(b) + " B");
  const fmtMs = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : Math.round(ms) + " ms");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  const copyText = async (t) => {
    if (AK.craft && AK.craft.copy) return AK.craft.copy(t);
    try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; }
  };
  const toast = (h) => { if (AK.craft && AK.craft.toast) AK.craft.toast(h); };

  /* ---------- lifecycle: things that tick or observe stop on pagehide ---------- */
  const starts = [], stops = [];
  const life = (start, stop) => { starts.push(start); stops.push(stop); start(); };
  addEventListener("pagehide", () => stops.forEach((f) => { try { f(); } catch (e) {} }));
  addEventListener("pageshow", (e) => { if (e.persisted) starts.forEach((f) => { try { f(); } catch (e) {} }); });

  /* =========================================================
     § 5.1 This visit
     ========================================================= */
  const KIND = { html: "Page", css: "Stylesheet", js: "Script", font: "Font", image: "Image", data: "Data", other: "Other" };
  const kindOf = (r, path, host) => {
    if (r.entryType === "navigation") return "html";
    const p = path.toLowerCase();
    if (/\.(woff2?|ttf|otf|eot)$/.test(p)) return "font";
    if (/\.css$/.test(p) || host === "fonts.googleapis.com") return "css";
    if (/\.m?js$/.test(p)) return "js";
    if (/\.(png|jpe?g|gif|svg|webp|avif|ico|bmp)$/.test(p)) return "image";
    if (/\.(json|xml|txt|csv)$/.test(p) || /^(fetch|xmlhttprequest|beacon)$/.test(r.initiatorType)) return "data";
    if (/\.html?$/.test(p) || p.endsWith("/")) return "html";
    if (r.initiatorType === "script") return "js";
    if (r.initiatorType === "img" || r.initiatorType === "image") return "image";
    return "other";
  };
  const FAMILY = { fraunces: "Fraunces", instrumentsans: "Instrument Sans", jetbrainsmono: "JetBrains Mono" };
  // Short names for a narrow screen, where "Stylesheet" would crowd the column.
  const KIND_S = { html: "Page", css: "CSS", js: "JS", font: "Font", image: "Image", data: "Data", other: "Other" };
  const PHASE = { wait: "queued", dns: "name lookup", con: "connecting", req: "waiting for the server", res: "downloading" };
  const readFiles = () => {
    const nav = performance.getEntriesByType("navigation")[0];
    const all = (nav ? [nav] : []).concat(performance.getEntriesByType("resource"));
    const out = all.map((r, i) => {
      let path = r.name, host = "", name = r.name;
      try {
        const u = new URL(r.name, location.href);
        host = u.host === location.host ? "" : u.host;
        path = u.pathname;
        name = decodeURIComponent(u.pathname.split("/").pop() || "") || "index.html";
      } catch (e) {}
      const start = r.startTime, end = Math.max(start, r.responseEnd || start + r.duration);
      // A server on another origin that doesn't send Timing-Allow-Origin gets its phases and sizes zeroed.
      const hidden = r.entryType === "resource" && !r.requestStart;
      const bytes = hidden ? 0 : r.encodedBodySize || r.decodedBodySize || 0;
      const cached = !hidden && r.transferSize === 0 && r.decodedBodySize > 0;
      const segs = [], ph = { wait: 0, dns: 0, con: 0, req: 0, res: 0 };
      if (hidden) segs.push(["hid", start, end]);
      else {
        const dS = r.domainLookupStart || r.fetchStart || start, dE = Math.max(dS, r.domainLookupEnd || dS);
        const cS = Math.max(dE, r.connectStart || dE), cE = Math.max(cS, r.connectEnd || cS);
        const qS = Math.max(cE, r.requestStart || cE), pS = Math.max(qS, r.responseStart || qS);
        [["wait", start, dS], ["dns", dS, dE], ["con", cS, cE], ["wait", cE, qS], ["req", qS, pS], ["res", pS, end]].forEach(([k, a, b]) => {
          if (b - a > 0.05) { segs.push([k, a, b]); ph[k] += b - a; }
        });
      }
      const kind = kindOf(r, path, host);
      // A font file is named by a hash; say which typeface it is instead (Google's path carries the family).
      if (kind === "font") {
        const fam = /\/s\/([a-z0-9]+)\//i.exec(path);
        if (fam) name = FAMILY[fam[1].toLowerCase()] || fam[1].replace(/^./, (c) => c.toUpperCase());
      } else if (host === "fonts.googleapis.com") name = "Font list (Google Fonts)";
      return { i, name, host, url: r.name, kind, bytes, cached, hidden, start, end, took: end - start, segs, ph };
    });
    // Several files of one typeface (its subsets and styles) are numbered in the order they arrived.
    const seen = {};
    out.filter((f) => f.kind === "font").forEach((f) => { seen[f.name] = (seen[f.name] || 0) + 1; });
    const nth = {};
    out.filter((f) => f.kind === "font" && seen[f.name] > 1).sort((a, b) => a.start - b.start).forEach((f) => { nth[f.name] = (nth[f.name] || 0) + 1; f.name = `${f.name} · file ${nth[f.name]}`; });
    return out;
  };

  const st = { files: [], k: "size", dir: -1, q: "", kind: "", until: null, hot: -1, focus: -1, t: null, T: 1000 };
  const tbody = $("#col-files"), wfRows = $("#col-wf-rows"), wfIn = $("#col-wf-in"), wfAxis = $("#col-wf-axis"), wfX = $("#col-wf-x");
  const wfT = $("#col-wf-t"), wfAt = $("#col-wf-at"), wfRead = $("#col-wf-read"), wfBox = $("#col-wf");
  const qIn = $("#col-q"), countOut = $("#col-count");
  const READ_HINT = wfRead ? wfRead.textContent : "";

  const matches = (f) => (!st.kind || f.kind === st.kind) && (st.until == null || f.start <= st.until) && (!st.q || (f.name + " " + f.host + " " + f.url).toLowerCase().includes(st.q));
  // A filter chosen by hand replaces the one a vitals tile set.
  const untile = () => { st.until = null; document.querySelectorAll(".col-vitals > div.is-on").forEach((t) => t.classList.remove("is-on")); };
  const cmp = {
    name: (a, b) => a.name.localeCompare(b.name, "en"),
    kind: (a, b) => KIND[a.kind].localeCompare(KIND[b.kind], "en") || b.bytes - a.bytes,
    size: (a, b) => a.bytes - b.bytes,
    start: (a, b) => a.start - b.start,
    took: (a, b) => a.took - b.took,
  };
  const niceStep = (T) => [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 30000, 60000, 120000, 300000].find((s) => T / s <= 6) || 600000;
  const pct = (ms) => ((ms / st.T) * 100).toFixed(3);

  const paintVitals = () => {
    const files = st.files, nav = performance.getEntriesByType("navigation")[0];
    const set = (k, t) => setText($(`[data-v="${k}"]`), t);
    if (!files.length) return;
    // The scrub effect animates these figures by rewriting them; leave them alone mid-scrub.
    if (document.body.classList.contains("ak-scrubbing")) return;
    set("requests", String(files.length));
    set("bytes", fmtBytes(files.reduce((s, f) => s + f.bytes, 0)));
    if (nav && nav.domContentLoadedEventEnd) set("ready", fmtMs(nav.domContentLoadedEventEnd));
    set("nodes", document.getElementsByTagName("*").length.toLocaleString("en-US"));
  };

  const paintMeta = () => {
    const files = st.files;
    const hid = files.filter((f) => f.hidden).length, none = files.filter((f) => !f.hidden && !f.bytes).length;
    const bits = [];
    if (hid) bits.push(`${hid} file${hid === 1 ? " came" : "s came"} from a server that keeps its timing and size to itself, so those rows show only when they started and finished, and the total weight is a minimum`);
    if (none) bits.push(`${none} reported no size at all`);
    setText($("#col-unmeasured"), bits.length ? bits.join("; ") + "." : "");
    const hosts = [...new Set(files.map((f) => f.host).filter(Boolean))];
    // Say what each outside host was for; anything unrecognised is listed as-is rather than explained away.
    const why = (h) => (/^fonts\.(googleapis|gstatic)\.com$/.test(h) ? `${h} (the typefaces)` : h === "api.github.com" ? `${h} (the latest commit: asked for on this page, and elsewhere only when you press the footer’s “updated” date)` : /(^|\.)apple\.com$/.test(h) ? `${h} (song previews)` : h);
    // Not on this load, but on the site: say so, and say when it happens.
    const elsewhere = " Elsewhere on the site, only when you ask: the About page’s 30-second song previews (The Weeknd) come from Apple’s iTunes servers (itunes.apple.com and audio-ssl.itunes.apple.com) when you press play; the live tool windows on Home and Work load those tools from streamlit.app and vercel.app; and the Website and THON windows on the Record and About pages load thon.org or smeal.psu.edu. Nothing from them loads until you open it.";
    setText($("#col-third"), (hosts.length ? `On this load: ${hosts.map(why).join(", ")}.` : "None on this load.") + elsewhere + " This site itself runs no analytics and no trackers.");
    // Counts on the kind buttons.
    $$(".col-kind").forEach((b) => {
      const k = b.dataset.kind, n = k ? files.filter((f) => f.kind === k).length : files.length;
      setText(b.querySelector(".figure"), String(n));
      b.classList.toggle("is-empty", !n);
    });
  };

  const sizeCell = (f) => (f.hidden ? '<span class="col-hid" title="The server didn’t share this file’s size">withheld</span>' : f.bytes ? fmtBytes(f.bytes) + (f.cached ? ' <span class="col-cache" title="Came from this browser’s cache">cache</span>' : "") : "n/a");

  const paintTable = (shown) => {
    if (!tbody) return;
    const rows = shown.slice().sort((a, b) => cmp[st.k](a, b) * st.dir || a.i - b.i);
    const max = Math.max(1, ...st.files.map((f) => f.bytes));
    tbody.innerHTML = rows.length ? rows.map((f) => {
      const name = f.name.length > 34 ? f.name.slice(0, 16) + "…" + f.name.slice(-14) : f.name;
      return `<tr data-i="${f.i}" id="col-f-${f.i}" tabindex="-1"${f.i === st.hot ? ' class="is-hot"' : ""}><th scope="row" title="${esc(f.url)}"><span class="col-fn">${esc(name)}</span>${f.host ? `<span class="col-host">${esc(f.host)}</span>` : ""}</th>
        <td class="col-k"><span class="col-k-l">${KIND[f.kind]}</span><span class="col-k-s" aria-hidden="true">${KIND_S[f.kind]}</span></td><td class="col-r figure">${sizeCell(f)}</td><td class="col-r figure">${fmtMs(f.start)}</td><td class="col-r figure">${fmtMs(f.took)}</td>
        <td class="col-bar" aria-hidden="true"><i style="--w:${(f.bytes / max).toFixed(4)}"></i></td></tr>`;
    }).join("") : `<tr><td colspan="6" class="note col-none">No file matches${st.q ? ` “${esc(st.q)}”` : ""}${st.kind ? ` among the ${esc(KIND[st.kind].toLowerCase())} files` : ""}.</td></tr>`;
    $$("thead th[data-k]").forEach((th) => {
      const on = th.dataset.k === st.k;
      if (on) th.setAttribute("aria-sort", st.dir > 0 ? "ascending" : "descending"); else th.removeAttribute("aria-sort");
      setText(th.querySelector("i"), on ? (st.dir > 0 ? " ↑" : " ↓") : "");
    });
  };

  const paintWaterfall = (shown) => {
    if (!wfRows) return;
    const hadFocus = wfRows.contains(document.activeElement);
    st.T = Math.max(50, ...st.files.map((f) => f.end)) * 1.03;
    const step = niceStep(st.T);
    let ticks = "";
    for (let t = 0; t <= st.T; t += step) ticks += `<span style="left:${pct(t)}%">${t ? fmtMs(t) : "0"}</span>`;
    wfAxis.innerHTML = ticks;
    const rows = shown.slice().sort((a, b) => a.start - b.start || a.i - b.i);
    if (!rows.some((f) => f.i === st.focus)) st.focus = rows.length ? rows[0].i : -1;
    wfRows.innerHTML = rows.map((f) => {
      const segs = f.segs.map(([k, a, b]) => `<i class="p-${k}" style="left:${(((a - f.start) / (f.took || 1)) * 100).toFixed(2)}%;width:${(((b - a) / (f.took || 1)) * 100).toFixed(2)}%"></i>`).join("");
      const lab = `${f.name}${f.host ? " from " + f.host : ""}, ${KIND[f.kind].toLowerCase()}, started at ${fmtMs(f.start)}, took ${fmtMs(f.took)}${f.hidden ? ", timing hidden by the server" : ""}`;
      return `<button type="button" class="col-wf-row${f.i === st.hot ? " is-hot" : ""}" data-i="${f.i}" tabindex="${f.i === st.focus ? 0 : -1}" aria-label="${esc(lab)}">
        <span class="col-wf-n">${esc(f.name)}</span><span class="col-wf-tr"><b class="col-wf-bar${f.hidden ? " is-hid" : ""}" style="left:${pct(f.start)}%;width:${pct(f.took)}%">${segs}</b></span></button>`;
    }).join("") || `<p class="note col-wf-none">Nothing to draw for this filter.</p>`;
    if (hadFocus) { const b = wfRows.querySelector(`[data-i="${st.focus}"]`); if (b) b.focus({ preventScroll: true }); }
    if (wfT) { wfT.max = String(Math.round(st.T)); }
    setCross(st.t, true);
  };

  const render = () => {
    st.files = readFiles();
    const shown = st.files.filter(matches);
    paintVitals(); paintMeta(); paintTable(shown); paintWaterfall(shown);
    setText(countOut, `Showing ${shown.length} of ${st.files.length} files${st.until != null ? `, the ones started before the page was ready at ${fmtMs(st.until)}` : ""} · ${fmtBytes(shown.reduce((s, f) => s + f.bytes, 0))}${shown.some((f) => f.hidden) ? " or more" : ""}`);
  };
  let renderT = 0;
  const schedule = (ms = 160) => { clearTimeout(renderT); renderT = setTimeout(render, ms); };

  // Crosshair: a moment in the load, set by pointer, tap or the slider below.
  const setCross = (t, quiet) => {
    if (!wfIn) return;
    if (t == null) { wfIn.classList.remove("has-x"); setText(wfAt, "Pick a moment to see what was in flight."); return; }
    st.t = clamp(t, 0, st.T);
    wfIn.classList.add("has-x");
    wfX.style.left = pct(st.t) + "%";
    let flying = 0, done = 0, got = 0;
    st.files.forEach((f) => { if (f.start <= st.t && f.end >= st.t) flying++; else if (f.end < st.t) { done++; got += f.bytes; } });
    $$(".col-wf-row", wfRows).forEach((b) => { const f = st.files[+b.dataset.i]; b.classList.toggle("is-flying", !!f && f.start <= st.t && f.end >= st.t); });
    setText(wfAt, `At ${fmtMs(st.t)}: ${flying} in flight, ${done} finished${got ? `, ${fmtBytes(got)} arrived` : ""}`);
    if (!quiet && wfT && +wfT.value !== Math.round(st.t)) wfT.value = String(Math.round(st.t));
  };
  const timeAt = (clientX) => {
    const plot = wfIn.querySelector(".col-wf-plot").getBoundingClientRect();
    return ((clientX - plot.left) / plot.width) * st.T;
  };

  const describe = (f) => {
    if (!f) return READ_HINT;
    const head = `${f.name}${f.host ? ` (${f.host})` : ""}: started at ${fmtMs(f.start)}, finished at ${fmtMs(f.end)}, ${fmtMs(f.took)} in all.`;
    if (f.hidden) return `${head} Timing hidden by the server: it shares when the file started and finished, but not where the time went or how big it was.`;
    const parts = Object.keys(PHASE).filter((k) => f.ph[k] >= 0.5).map((k) => `${PHASE[k]} ${fmtMs(f.ph[k])}`);
    return `${head} ${parts.length ? parts.join(" · ") + "." : "No network phases to speak of."}${f.cached ? " It came from this browser’s cache." : ""}`;
  };
  const hot = (i) => {
    st.hot = i;
    $$(".is-hot", tbody).forEach((r) => r.classList.remove("is-hot"));
    $$(".is-hot", wfRows).forEach((r) => r.classList.remove("is-hot"));
    if (i < 0) { setText(wfRead, READ_HINT); return; }
    const tr = tbody && tbody.querySelector(`tr[data-i="${i}"]`), b = wfRows && wfRows.querySelector(`[data-i="${i}"]`);
    if (tr) tr.classList.add("is-hot");
    if (b) b.classList.add("is-hot");
    setText(wfRead, describe(st.files[i]));
  };

  if (tbody && wfRows) {
    // Sorting: a fresh column starts in its most useful order (names A→Z, numbers biggest first).
    $$(".col-sort").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.k;
      if (st.k === k) st.dir *= -1; else { st.k = k; st.dir = k === "name" || k === "kind" || k === "start" ? 1 : -1; }
      // A new order means the table no longer matches a vitals tile. Only "Ready in" stays marked, since its
      // filter (files started before the page was ready) still applies.
      $$(".col-vitals > div.is-on").forEach((t) => { if (!(t.dataset.vt === "ready" && st.until != null)) t.classList.remove("is-on"); });
      render();
    }));
    // Typing a filter replaces whatever a vitals tile chose.
    qIn.addEventListener("input", () => { untile(); st.q = qIn.value.trim().toLowerCase(); schedule(60); });
    $$(".col-kind").forEach((b) => b.addEventListener("click", () => {
      untile();
      st.kind = b.dataset.kind;
      $$(".col-kind").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    }));
    // Table rows → their bar.
    tbody.addEventListener("pointerover", (e) => { const tr = e.target.closest("tr[data-i]"); if (tr && +tr.dataset.i !== st.hot) hot(+tr.dataset.i); });
    tbody.addEventListener("pointerleave", () => hot(-1));
    // Bars: point, focus, or choose one to find it in the table.
    wfRows.addEventListener("pointerover", (e) => { const b = e.target.closest(".col-wf-row"); if (b && +b.dataset.i !== st.hot) hot(+b.dataset.i); });
    wfRows.addEventListener("focusin", (e) => { const b = e.target.closest(".col-wf-row"); if (b) { st.focus = +b.dataset.i; hot(st.focus); } });
    wfRows.addEventListener("click", (e) => {
      const b = e.target.closest(".col-wf-row");
      if (!b) return;
      const i = +b.dataset.i;
      const tr = tbody.querySelector(`tr[data-i="${i}"]`);
      if (!tr) return;
      tr.scrollIntoView({ block: "nearest", behavior: mqReduce.matches ? "auto" : "smooth" });
      tr.focus({ preventScroll: true });
      tr.classList.remove("is-found"); void tr.offsetWidth; tr.classList.add("is-found");
      clearTimeout(tr._found); tr._found = setTimeout(() => tr.classList.remove("is-found"), 1600);
      hot(i);
    });
    wfRows.addEventListener("keydown", (e) => {
      const b = e.target.closest(".col-wf-row");
      if (!b) return;
      const all = $$(".col-wf-row", wfRows), at = all.indexOf(b);
      const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
      if (to == null) return;
      e.preventDefault();
      const n = all[clamp(to, 0, all.length - 1)];
      all.forEach((x) => (x.tabIndex = -1));
      n.tabIndex = 0; n.focus();
      n.scrollIntoView({ block: "nearest" });
    });
    wfIn.addEventListener("pointerleave", () => hot(-1));
    // Mouse and pen hover move the crosshair; a finger sets it with a tap, so vertical swipes still scroll.
    wfIn.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") setCross(timeAt(e.clientX)); });
    wfIn.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") setCross(timeAt(e.clientX)); });
    wfT.addEventListener("input", () => setCross(+wfT.value, true));
    setCross(null);

    render();
    if (document.readyState !== "complete") addEventListener("load", () => schedule(300), { once: true });
    addEventListener("ak:vitals", () => schedule(200));
    // New requests (a prefetch, the GitHub call, a late font) join the table as they finish.
    let po = null;
    life(() => {
      try {
        po = new PerformanceObserver(() => schedule());
        po.observe({ type: "resource" });
      } catch (e) { po = null; }
      schedule(400);
    }, () => { if (po) po.disconnect(); po = null; clearTimeout(renderT); });
  }

  // What this site keeps in the visitor's browser: read it rather than claim it.
  // Re-read when the theme flips (that saves a choice) or another tab changes storage.
  const paintStore = () => {
    try {
      const el = $("#col-store");
      if (!el) return;
      const keys = Object.keys(localStorage);
      const cookies = document.cookie ? document.cookie.split(";").length : 0;
      el.textContent = (keys.length
        ? `${keys.length} item${keys.length === 1 ? "" : "s"} in local storage right now: ${keys.join(", ")}.`
        : "Nothing in local storage yet; your theme choice is saved if you make one.") +
        (cookies ? ` ${cookies} cookie${cookies === 1 ? "" : "s"}.` : " No cookies.");
    } catch (e) {}
  };
  paintStore();
  addEventListener("storage", paintStore);

  /* =========================================================
     § 5.2 Last change
     ========================================================= */
  const ago = (d) => {
    const s = (Date.now() - d.getTime()) / 1000;
    const units = [[31536000, "year"], [2592000, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    for (const [n, u] of units) if (s >= n) { const v = Math.floor(s / n); return `${v} ${u}${v === 1 ? "" : "s"} ago`; }
    return "just now";
  };
  const fullDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  // GitHub's answer (or this visit's cached copy of it) is data: each field is checked and made a plain string,
  // and the link must be a commit on github.com, or the whole thing is refused. Same shape as detail.js keeps.
  const cleanCommit = (c) => {
    if (!c || typeof c !== "object") return null;
    const date = String(c.date || ""), at = +c.at;
    if (isNaN(Date.parse(date)) || !isFinite(at)) return null;
    const url = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/commit\/[0-9a-f]{7,40}$/i.test(String(c.url || "")) ? String(c.url) : `https://github.com/${AK.REPO}/commits`;
    return { sha: String(c.sha || "").replace(/[^0-9a-f]/gi, "").slice(0, 40), message: String(c.message || "").slice(0, 300), date, url, at };
  };
  const showCommit = (c) => {
    const d = new Date(c.date);
    $("#col-commit-k").textContent = "Latest commit";
    $("#col-commit-m").textContent = c.message;
    $("#col-commit-meta").innerHTML = `<span>${esc(c.sha.slice(0, 7))}</span><span>${esc(fullDate(d))}</span><span>${esc(ago(d))}</span>`;
    const a = $("#col-commit-a");
    a.href = c.url;
    a.innerHTML = 'Read this change on GitHub <span aria-hidden="true">↗</span>';
  };
  const fallback = () => {
    const lm = new Date(document.lastModified);
    const ok = !isNaN(lm) && Date.now() - lm.getTime() > 5000;
    $("#col-commit-k").textContent = "GitHub didn’t answer, so this is the file’s own date";
    $("#col-commit-m").textContent = ok ? `This page was last changed on ${fullDate(lm)}.` : "The full history is in the repository.";
    $("#col-commit-meta").textContent = "";
  };
  (async () => {
    const KEY = "ak-commit";
    try {
      const hit = cleanCommit(JSON.parse(sessionStorage.getItem(KEY) || "null"));
      if (hit && Date.now() - hit.at < 600000) { showCommit(hit); return; }
    } catch (e) {}
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
    try {
      const r = await fetch(`https://api.github.com/repos/${AK.REPO}/commits?per_page=1`, { headers: { Accept: "application/vnd.github+json" }, signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error(r.status);
      const arr = await r.json(), j = Array.isArray(arr) ? arr[0] : null;
      const c = cleanCommit(j && j.commit && {
        sha: j.sha, message: String(j.commit.message || "").split("\n")[0],
        date: (j.commit.committer || j.commit.author || {}).date, url: j.html_url, at: Date.now() });
      if (!c) throw new Error("unexpected answer");
      try { sessionStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
      showCommit(c);
    } catch (e) { try { fallback(); } catch (_) {} }
    finally { clearTimeout(t); }
  })();

  /* =========================================================
     § 5.3 Colour
     ========================================================= */
  const SW = [
    ["--paper", "Paper", "The background. Calm, so the work is what you notice.", 0],
    ["--paper-2", "Sheet", "Cards and panels: a brighter sheet laid on the paper.", 0],
    ["--paper-3", "Band", "Strips, tracks and quiet bands.", 0],
    ["--ink", "Ink", "Headings, figures and the rules that hold a page together.", 4.5],
    ["--ink-2", "Ink, second", "Body text.", 4.5],
    ["--ink-3", "Ink, third", "Labels and notes.", 4.5],
    ["--rule", "Rule", "Hairlines. Decoration, so no contrast target.", 0],
    ["--accent", "Blue", "Only things that respond to you: links, buttons, focus.", 4.5],
    ["--mark", "Ochre", "Emphasis that doesn’t respond: section numbers, an italic word.", 4.5],
    ["--up", "Green", "A result that went up. Never decoration.", 4.5],
    ["--down", "Red", "A result that went down. Never an error state.", 4.5],
    ["--play", "Plum", "Marks you make when you play, like the spring trace below.", 3],
  ];
  const nameOf = (v) => (SW.find((s) => s[0] === v) || [v, v])[1];

  // Resolve a custom property to sRGB the way the browser draws it: a probe element computes var(),
  // and anything that doesn't come back as rgb() (oklch, color-mix, color()) is painted into a
  // one-pixel canvas and read back.
  const probe = document.createElement("i");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none";
  document.body.append(probe);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext && cv.getContext("2d", { willReadFrequently: true });
  const parse = (str) => {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(str);
    if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : m[5] ? +m[4] / 100 : +m[4]];
    if (cx) {
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = str; cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    }
    return [0, 0, 0, 1];
  };
  const rawRGBA = (v) => { probe.style.color = ""; probe.style.color = `var(${v})`; return parse(getComputedStyle(probe).color); };
  const rgb = (v) => {
    const c = rawRGBA(v);
    if (c[3] >= 1 || v === "--paper") return c.slice(0, 3);
    const p = rawRGBA("--paper"); // see-through colours are judged as they land on the paper
    return [0, 1, 2].map((i) => c[i] * c[3] + p[i] * (1 - c[3]));
  };
  const hex = (c) => "#" + c.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
  const lum = (c) => { const [r, g, b] = c.map((n) => { n /= 255; return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // WCAG says a ratio may not be rounded up to pass, so show it truncated.
  const fmtRatio = (r) => (Math.floor(r * 100) / 100).toFixed(2);

  const list = $("#col-swatches");
  const live = $("#col-cmp-live");
  const fgSel = $("#col-cmp-fg"), bgSel = $("#col-cmp-bg");
  const cmpState = { pair: ["--ink", "--paper"], pending: null };
  const say = (t) => { if (live) { live.textContent = ""; setTimeout(() => (live.textContent = t), 30); } };

  if (list) {
    list.innerHTML = SW.map(([v, name]) => `<li class="col-sw-li" data-var="${v}">
      <button type="button" class="col-sw">
        <span class="col-chip" style="background:var(${v})" aria-hidden="true" title="Drag onto another color to compare"></span>
        <span class="col-sw-t"><span class="col-sw-n">${esc(name)}</span><span class="col-sw-v figure"></span></span>
        <span class="col-sw-role"></span>
        <span class="col-sw-c figure"></span>
      </button>
      <button type="button" class="col-sw-cmp" aria-pressed="false"><span class="col-sw-cmp-t">Compare</span></button>
    </li>`).join("");
    const opts = SW.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join("");
    if (fgSel) fgSel.innerHTML = opts;
    if (bgSel) bgSel.innerHTML = opts;
  }

  const paintSwatches = () => {
    if (!list) return;
    const paper = rgb("--paper");
    SW.forEach(([v, name, role, need]) => {
      const li = list.querySelector(`[data-var="${v}"]`), b = li.querySelector(".col-sw");
      const c = rgb(v), h = hex(c), r = ratio(c, paper);
      const verdict = !need ? "" : r >= need ? (need === 3 ? "passes AA for marks" : r >= 7 ? "passes AAA" : "passes AA") : "below AA";
      b.dataset.hex = h;
      b.setAttribute("aria-label", `${name}, ${h}. ${role}${need ? ` Contrast ${fmtRatio(r)} to 1 on paper, ${verdict}.` : ""} Copy the value.`);
      setText(b.querySelector(".col-sw-v"), h);
      setText(b.querySelector(".col-sw-role"), role);
      const cEl = b.querySelector(".col-sw-c");
      const html = need ? `${(Math.floor(r * 10) / 10).toFixed(1)} : 1 <span class="${r >= need ? "up" : "down"}">${verdict}</span>` : `<span class="col-sw-var">${v}</span>`;
      if (cEl.innerHTML !== html) cEl.innerHTML = html;
    });
    setText($("#col-theme-l"), doc.dataset.theme === "dark" ? "Dark theme" : "Light theme");
  };

  const paintCmpButtons = () => {
    if (!list) return;
    $$(".col-sw-li", list).forEach((li) => {
      const v = li.dataset.var, b = li.querySelector(".col-sw-cmp"), n = nameOf(v);
      const role = cmpState.pending === v ? "picked" : cmpState.pair[0] === v ? "text" : cmpState.pair[1] === v ? "ground" : "";
      li.dataset.role = role;
      b.setAttribute("aria-pressed", String(cmpState.pending === v));
      setText(b.querySelector(".col-sw-cmp-t"), role === "picked" ? "Picked" : role === "text" ? "Text" : role === "ground" ? "Background" : "Compare");
      b.setAttribute("aria-label", cmpState.pending === v ? `${n} is picked. Press Compare on another color, or press here again to cancel.`
        : cmpState.pending ? `Compare ${nameOf(cmpState.pending)} with ${n}` : `Compare ${n} with another color${role ? ` (now the ${role === "ground" ? "background" : role} color)` : ""}`);
    });
  };

  const paintCmp = (announce) => {
    const [fv, bv] = cmpState.pair;
    if (fgSel) fgSel.value = fv;
    if (bgSel) bgSel.value = bv;
    const box = $("#col-cmp-sample");
    if (!box) return;
    box.style.color = `var(${fv})`;
    box.style.background = `var(${bv})`;
    const r = ratio(rgb(fv), rgb(bv));
    setText($("#col-cmp-ratio"), `${fmtRatio(r)} : 1`);
    const passes = [];
    $$("#col-cmp td[data-need]").forEach((td) => {
      const need = +td.dataset.need, ok = r >= need;
      const html = ok ? '<span class="up"><b aria-hidden="true">✓</b> Pass</span>' : '<span class="down"><b aria-hidden="true">✕</b> Fail</span>';
      if (td.innerHTML !== html) td.innerHTML = html;
      if (ok) passes.push(need);
    });
    paintCmpButtons();
    if (announce) {
      const verdict = r >= 7 ? "passes AA and AAA for all text" : r >= 4.5 ? "passes AA for all text, and AAA for large text" : r >= 3 ? "passes AA for large text and interface marks only" : "fails every WCAG 2 level";
      say(`${nameOf(fv)} on ${nameOf(bv)}: ${fmtRatio(r)} to 1. It ${verdict}.`);
    }
  };
  const setPair = (fv, bv) => { cmpState.pair = [fv, bv]; cmpState.pending = null; paintCmp(true); };

  if (list) {
    paintSwatches();
    paintCmp(false);
    let swallowClick = false;
    list.addEventListener("click", async (e) => {
      const cb = e.target.closest(".col-sw-cmp");
      if (cb) {
        const v = cb.closest("li").dataset.var;
        if (cmpState.pending === v) { cmpState.pending = null; paintCmpButtons(); say("Comparison cancelled."); }
        else if (cmpState.pending) setPair(cmpState.pending, v);
        else { cmpState.pending = v; paintCmpButtons(); say(`${nameOf(v)} picked as the text color. Now press Compare on the background color.`); }
        return;
      }
      const b = e.target.closest(".col-sw");
      if (!b) return;
      if (swallowClick) { swallowClick = false; return; }
      const ok = await copyText(b.dataset.hex);
      toast(ok ? `Copied <b>${b.dataset.hex}</b>` : `The value is <b>${b.dataset.hex}</b>`);
    });
    if (fgSel) fgSel.addEventListener("change", () => setPair(fgSel.value, cmpState.pair[1]));
    if (bgSel) bgSel.addEventListener("change", () => setPair(cmpState.pair[0], bgSel.value));
    $("#col-cmp-swap").addEventListener("click", () => setPair(cmpState.pair[1], cmpState.pair[0]));

    /* Drag a dot onto another row. Mouse and pen start after a few pixels; a finger has to hold
       the dot first, so a swipe that begins on it still scrolls the page. */
    let drag = null, ghost = null;
    const endDrag = (drop) => {
      if (!drag) return;
      clearTimeout(drag.timer);
      const d = drag; drag = null;
      $$(".is-drop", list).forEach((x) => x.classList.remove("is-drop"));
      list.classList.remove("is-dragging");
      if (d.chip.hasPointerCapture && d.chip.hasPointerCapture(d.id)) try { d.chip.releasePointerCapture(d.id); } catch (e) {}
      if (ghost) { const g = ghost; ghost = null; g.classList.add("is-gone"); setTimeout(() => g.remove(), mqReduce.matches ? 0 : 220); }
      if (!d.on) return;
      swallowClick = true; setTimeout(() => (swallowClick = false), 400);
      if (drop && drop !== d.from) setPair(d.from, drop);
    };
    const begin = (x, y) => {
      if (!drag || drag.on) return;
      drag.on = true;
      list.classList.add("is-dragging");
      ghost = document.createElement("i");
      ghost.className = "col-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.background = `var(${drag.from})`;
      document.body.append(ghost);
      try { drag.chip.setPointerCapture(drag.id); } catch (e) {}
      moveGhost(x, y);
    };
    const targetAt = (x, y) => { const el = document.elementFromPoint(x, y); const li = el && el.closest && el.closest(".col-sw-li"); return li && list.contains(li) ? li : null; };
    const moveGhost = (x, y) => {
      if (!ghost) return;
      ghost.style.transform = `translate(${x - 18}px, ${y - 18}px)`;
      const li = targetAt(x, y);
      $$(".is-drop", list).forEach((n) => { if (n !== li) n.classList.remove("is-drop"); });
      if (li && li.dataset.var !== drag.from) li.classList.add("is-drop");
    };
    list.addEventListener("pointerdown", (e) => {
      const chip = e.target.closest(".col-chip");
      if (!chip || e.button) return;
      endDrag(null);
      drag = { id: e.pointerId, chip, from: chip.closest("li").dataset.var, x0: e.clientX, y0: e.clientY, on: false, touch: e.pointerType === "touch", timer: 0 };
      if (drag.touch) {
        const d = drag;
        d.timer = setTimeout(() => { if (drag === d) { begin(d.x0, d.y0); if (navigator.vibrate) try { navigator.vibrate(4); } catch (err) {} } }, 320);
      }
    });
    list.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) {
        const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5;
        if (drag.touch) { if (far) endDrag(null); return; } // moved before the hold: it's a scroll
        if (far) begin(e.clientX, e.clientY); else return;
      }
      moveGhost(e.clientX, e.clientY);
    });
    list.addEventListener("pointerup", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const li = drag.on ? targetAt(e.clientX, e.clientY) : null;
      endDrag(li ? li.dataset.var : null);
    });
    list.addEventListener("pointercancel", () => endDrag(null));
    // Once a finger drag has begun, the page stays put under it.
    list.addEventListener("touchmove", (e) => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
    list.addEventListener("contextmenu", (e) => { if (drag) e.preventDefault(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && drag) endDrag(null); });
  }
  const flip = $("#col-flip");
  if (flip) flip.addEventListener("click", (e) => AK.toggleTheme(e.currentTarget));
  // Recompute whenever the theme attribute changes, however it changed.
  let themeMO = null;
  life(() => {
    if (!("MutationObserver" in window)) return;
    themeMO = new MutationObserver(() => { paintSwatches(); paintCmp(false); paintStore(); });
    themeMO.observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
    paintSwatches(); paintCmp(false);
  }, () => { if (themeMO) themeMO.disconnect(); themeMO = null; });

  /* =========================================================
     § 5.4 Type tester
     Ranges match the font link in <head>: Fraunces roman opsz 9–144, wght 400–500, SOFT 0–100,
     WONK 0–1; Fraunces italic the same but wght 400 only; Instrument Sans 400/500/600 and
     JetBrains Mono 400/500 as fixed weights.
     ========================================================= */
  const FACES = {
    fr: { fam: '"Fraunces"', css: "var(--serif)", italic: false, w: [400, 500, 1, 400], axes: true, text: "Questions first, then the numbers.",
      note: "Fraunces is a variable font. This site downloads optical size 9 to 144, weight 400 to 500, softness 0 to 100 and wonk 0 or 1, so each slider stops where the downloaded font stops. Headings here use softness 40 and wonk 0." },
    fri: { fam: '"Fraunces"', css: "var(--serif)", italic: true, w: [400, 400, 1, 400], axes: true, text: "Questions first, then the numbers.",
      note: "The italic was downloaded at weight 400 only, so there is no weight to slide. Its optical size, softness and wonk still move." },
    is: { fam: '"Instrument Sans"', css: "var(--sans)", italic: false, w: [400, 600, 100, 400], axes: false, text: "What did the data say?",
      note: "Downloaded as three fixed weights, 400, 500 and 600. Nothing in between was fetched, so the weight steps rather than slides, and there are no other axes to set." },
    jb: { fam: '"JetBrains Mono"', css: "var(--mono)", italic: false, w: [400, 500, 100, 400], axes: false, text: "−12.95%  +47.09%  0123456789",
      note: "Downloaded at 400 and 500 only, so the weight steps between the two. Every digit is the same width." },
  };
  const tt = $("#col-tt");
  if (tt) {
    const sample = $("#col-tt-sample"), ctl = $("#col-tt-ctl"), cssOut = $("#col-tt-css"), noteOut = $("#col-tt-n");
    const S = { face: "fr", size: 64, w: 400, follow: true, opsz: 64, soft: 40, wonk: 0, edited: false };
    const ROWS = [
      ["size", "Size", 12, 160, 1],
      ["w", "Weight", 400, 500, 1],
      ["opsz", "Optical size", 9, 144, 1],
      ["soft", "Softness", 0, 100, 1],
      ["wonk", "Wonk", 0, 1, 1],
    ];
    ctl.innerHTML = ROWS.map(([k, lab, a, b, s]) => `<div class="col-tt-row" data-k="${k}">
      <div class="col-ctl-row"><label class="label" for="col-tt-${k}">${lab}</label><output class="figure" id="col-tt-${k}-o" for="col-tt-${k}"></output></div>
      <input type="range" id="col-tt-${k}" min="${a}" max="${b}" step="${s}" value="${a}">
      ${k === "opsz" ? `<label class="col-tt-follow"><input type="checkbox" id="col-tt-follow" checked> Follow the size, as the site does</label>` : ""}
    </div>`).join("");
    const inp = (k) => $(`#col-tt-${k}`), out = (k) => $(`#col-tt-${k}-o`);
    const follow = $("#col-tt-follow");
    try { sample.contentEditable = "plaintext-only"; } catch (e) { sample.contentEditable = "true"; }
    if (sample.contentEditable !== "plaintext-only") sample.contentEditable = "true";

    const fvs = () => `"wght" ${S.w}, "opsz" ${S.opsz}, "SOFT" ${S.soft}, "WONK" ${S.wonk}`;
    const apply = () => {
      const F = FACES[S.face];
      if (S.follow) S.opsz = clamp(Math.round(S.size), 9, 144);
      sample.style.fontFamily = F.css;
      sample.style.fontStyle = F.italic ? "italic" : "normal";
      sample.style.fontSize = S.size + "px";
      sample.style.fontWeight = String(S.w);
      sample.style.fontVariationSettings = F.axes ? fvs() : "normal";
      // Controls: the same five rows for every face, so nothing jumps; rows a face lacks say so.
      const set = (k, v, txt, on, range) => {
        const i = inp(k);
        if (range) { i.min = range[0]; i.max = range[1]; i.step = range[2]; }
        i.value = String(v); i.disabled = !on;
        i.closest(".col-tt-row").classList.toggle("is-off", !on);
        setText(out(k), txt);
      };
      set("size", S.size, `${S.size} px`, true);
      const wOn = F.w[0] !== F.w[1];
      set("w", S.w, wOn ? String(S.w) : `${S.w} only`, wOn, F.w);
      set("opsz", S.opsz, F.axes ? (S.follow ? `${S.opsz}, following` : String(S.opsz)) : "not in this face", F.axes && !S.follow);
      set("soft", F.axes ? S.soft : 0, F.axes ? String(S.soft) : "not in this face", F.axes);
      set("wonk", F.axes ? S.wonk : 0, F.axes ? (S.wonk ? "1, on" : "0, off") : "not in this face", F.axes);
      follow.disabled = !F.axes;
      follow.checked = S.follow;
      follow.closest("label").classList.toggle("is-off", !F.axes);
      setText(cssOut, `font-family: ${F.fam};${F.italic ? " font-style: italic;" : ""} font-size: ${S.size}px; ` +
        (F.axes ? `font-variation-settings: ${fvs()};` : `font-weight: ${S.w}; /* fixed weights, no axes downloaded */`));
      setText(noteOut, F.note);
      $$(".col-tt-face", tt).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.face === S.face)));
    };
    const reset = () => {
      const F = FACES[S.face];
      Object.assign(S, { size: innerWidth < 700 ? 40 : 64, w: F.w[3], follow: true, soft: 40, wonk: 0, edited: false });
      sample.textContent = F.text;
      apply();
    };
    $$(".col-tt-face", tt).forEach((b) => b.addEventListener("click", () => {
      S.face = b.dataset.face;
      const F = FACES[S.face];
      S.w = clamp(Math.round(S.w / F.w[2]) * F.w[2], F.w[0], F.w[1]);
      if (!S.edited) sample.textContent = F.text;
      apply();
    }));
    ROWS.forEach(([k]) => inp(k).addEventListener("input", (e) => { S[k] = +e.target.value; apply(); }));
    follow.addEventListener("change", () => { S.follow = follow.checked; apply(); });
    sample.addEventListener("input", () => { S.edited = true; });
    sample.addEventListener("paste", (e) => {
      if (sample.contentEditable === "plaintext-only") return;
      e.preventDefault();
      const t = (e.clipboardData || window.clipboardData).getData("text/plain");
      if (!document.execCommand || !document.execCommand("insertText", false, t)) sample.textContent += t;
    });
    $("#col-tt-reset").addEventListener("click", reset);
    $("#col-tt-copy").addEventListener("click", async () => {
      const ok = await copyText(cssOut.textContent);
      toast(ok ? "Copied the CSS" : "Select the line to copy it");
    });
    reset();
  }

  /* =========================================================
     § 5.5 The spring, playable. It steps on detail.js's shared loop when that is loaded,
     so it shows up in "Moving right now"; otherwise it keeps its own frame.
     ========================================================= */
  const knob = $("#col-knob"), track = $("#col-track"), path = $("#col-trace-p");
  const kIn = $("#col-k"), cIn = $("#col-c");
  if (knob && track && path) {
    const W = 600, H = 160, SPAN = 2.6; // seconds of trace across the chart
    let x = 0, v = 0, raf = 0, last = 0, t = 0, pts = [], amp = 1, dragging = false, k = 210, c = 12;
    const limit = () => Math.max(40, track.clientWidth / 2 - 22);
    const place = () => { knob.style.transform = `translateX(${x.toFixed(2)}px)`; };
    const drawTrace = () => {
      path.setAttribute("d", pts.map((p, i) => `${i ? "L" : "M"}${(p[0] / SPAN * W).toFixed(1)} ${(H / 2 - p[1] / amp * (H / 2 - 14)).toFixed(1)}`).join(""));
    };
    const params = () => {
      k = +kIn.value; c = +cIn.value;
      $("#col-k-out").textContent = k; $("#col-c-out").textContent = c;
      const z = c / (2 * Math.sqrt(k));
      $("#col-zeta").textContent = `Damping ratio ${z.toFixed(2)}: ${z < 0.45 ? "bouncy, it overshoots several times" : z < 0.95 ? "one soft overshoot, then rest" : "no overshoot, it eases home"}.`;
    };
    const stepSim = (dt) => { while (dt > 0) { const h = Math.min(dt, 0.004); v += (-k * x - c * v) * h; x += v * h; dt -= h; } };
    const settleMsg = (s) => { $("#col-settle").textContent = s; };
    // One frame of the release; false once it is at rest (the shared loop's contract).
    const frame = (dt) => {
      stepSim(Math.min(0.064, dt)); t += Math.min(0.064, dt);
      if (t <= SPAN) { pts.push([t, x]); drawTrace(); }
      place();
      if (Math.abs(x) < 0.3 && Math.abs(v) < 4) { x = 0; v = 0; place(); settleMsg(`At rest after ${t.toFixed(2)} s`); return false; }
      return true;
    };
    const rafTick = (now) => { const dt = (now - last) / 1000; last = now; raf = frame(dt) ? requestAnimationFrame(rafTick) : 0; };
    const loop = () => AK.detail && typeof AK.detail.wake === "function" && typeof AK.detail.sleep === "function" ? AK.detail : null;
    const halt = () => { cancelAnimationFrame(raf); raf = 0; const D = loop(); if (D) D.sleep(frame); };
    const run = () => {
      const D = loop();
      if (D) D.wake(frame, "Spring handle"); else { last = performance.now(); raf = requestAnimationFrame(rafTick); }
    };
    const release = (v0) => {
      halt();
      v = v0 || 0; t = 0; pts = [[0, x]];
      amp = Math.max(40, Math.abs(x) * 1.15, Math.abs(v) / Math.sqrt(k) * 1.1);
      settleMsg("");
      if (AK.reduce || mqReduce.matches || document.hidden) {
        // No animation: work the whole path out at once and show it, with the handle already at rest.
        let done = 0;
        for (let i = 0; i < SPAN / 0.004; i++) { stepSim(0.004); t += 0.004; if (i % 4 === 0) pts.push([t, x]); if (!done && Math.abs(x) < 0.3 && Math.abs(v) < 4) done = t; }
        x = 0; v = 0; place(); drawTrace();
        settleMsg(done ? `At rest after ${done.toFixed(2)} s` : "");
        return;
      }
      run();
    };
    let px = 0, pt = 0, pv = 0, grab = 0;
    knob.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      halt();
      dragging = true; grab = e.clientX - x; px = e.clientX; pt = e.timeStamp; pv = 0;
      try { knob.setPointerCapture(e.pointerId); } catch (_) {}
      knob.classList.add("is-held");
      e.preventDefault();
      knob.focus({ preventScroll: true });
    });
    knob.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const lim = limit(), raw = e.clientX - grab;
      // Past the end of the track the handle resists instead of stopping dead.
      x = Math.abs(raw) > lim ? Math.sign(raw) * (lim + (Math.abs(raw) - lim) * 0.25) : raw;
      const dt = Math.max(1, e.timeStamp - pt);
      pv = 0.6 * pv + 0.4 * ((e.clientX - px) / dt * 1000);
      px = e.clientX; pt = e.timeStamp;
      place();
    });
    const up = (e) => {
      if (!dragging) return;
      dragging = false;
      knob.classList.remove("is-held");
      release(e.timeStamp - pt > 80 ? 0 : Math.max(-4000, Math.min(4000, pv)));
    };
    knob.addEventListener("pointerup", up);
    knob.addEventListener("pointercancel", up);
    knob.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      halt();
      x = d * Math.min(limit(), 150);
      place();
      release(0);
    });
    kIn.addEventListener("input", params);
    cIn.addEventListener("input", params);
    params();
    stops.push(() => { halt(); x = 0; v = 0; place(); });
    // Draw one release on arrival so the chart isn't empty.
    let shown = false;
    const first = () => { if (shown) return; shown = true; x = Math.min(limit(), 150); place(); release(0); };
    const fig = knob.closest("figure");
    if ("IntersectionObserver" in window) new IntersectionObserver((en, io) => { if (en[0].isIntersecting) { io.disconnect(); setTimeout(first, 350); } }, { threshold: 0.4 }).observe(fig);
    else first();
  }

  /* =========================================================
     § 5.5 Moving right now: reads AK.detail.live() (named tasks) or, on an older detail.js,
     AK.detail.stats() (counts only), four times a second, only while the panel is on screen.
     ========================================================= */
  const now = $("#col-now");
  if (now) {
    const N = 40, hist = [];
    const listEl = $("#col-now-list"), stateEl = $("#col-now-state"), srcEl = $("#col-now-src"), figEl = $("#col-now-fig");
    const bars = $("#col-now-bars"), fpsLine = $("#col-now-fps");
    const meters = $("[data-ak-meters]");
    let timer = 0, vis = false, metersVis = false, prevF = null, prevT = 0, shownState = "", stateAt = 0, io = null;
    const age = (ms) => (ms < 1000 ? "under 1 s" : ms < 60000 ? (ms / 1000).toFixed(1) + " s" : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);
    const draw = () => {
      const maxA = Math.max(3, ...hist.map((h) => h.a)), maxF = Math.max(60, ...hist.map((h) => h.f));
      const w = 400 / N, off = N - hist.length;
      bars.innerHTML = hist.map((h, i) => h.a ? `<rect x="${((off + i) * w + 0.5).toFixed(1)}" y="${(80 - (h.a / maxA) * 72).toFixed(1)}" width="${(w - 1).toFixed(1)}" height="${((h.a / maxA) * 72).toFixed(1)}"/>` : "").join("");
      fpsLine.setAttribute("points", hist.map((h, i) => `${((off + i) * w + w / 2).toFixed(1)},${(78 - (Math.min(h.f, maxF) / maxF) * 72).toFixed(1)}`).join(" "));
    };
    const state = (t, force) => {
      const at = performance.now();
      if (t === shownState) return;
      if (!force && at - stateAt < 1200) return; // keep a screen reader from hearing every flicker
      shownState = t; stateAt = at; stateEl.textContent = t;
    };
    const poll = () => {
      const D = AK.detail;
      if (!D) { state("The motion layer hasn’t loaded yet.", true); setText(srcEl, "Waiting for detail.js"); return; }
      let info = null, named = false;
      if (typeof D.live === "function") { try { info = D.live(); named = !!(info && Array.isArray(info.tasks)); } catch (e) { info = null; } }
      if (!info && typeof D.stats === "function") info = D.stats();
      if (!info) return;
      const t = performance.now();
      const fps = typeof info.fps === "number" ? info.fps : prevF != null && t > prevT ? Math.max(0, ((info.frames - prevF) * 1000) / (t - prevT)) : 0;
      prevF = info.frames; prevT = t;
      const awake = named ? info.tasks.length : info.awake || 0;
      hist.push({ a: awake, f: fps }); if (hist.length > N) hist.shift();
      draw();
      setText(srcEl, named ? "Reading AK.detail.live()" : "Reading AK.detail.stats(): counts only, no names");
      setText(figEl, `now ${awake} awake · ${Math.round(fps)} fps · ${(info.frames || 0).toLocaleString("en-US")} frames this visit`);
      let rows = "";
      if (named) {
        const shown = info.tasks.slice().sort((a, b) => (b.age || 0) - (a.age || 0)).slice(0, 5);
        rows = shown.map((k) => `<tr><th scope="row">${esc(k.name || "unnamed")}</th><td>${esc(k.kind || "—")}</td><td class="col-r figure">${typeof k.age === "number" ? age(k.age) : "—"}</td></tr>`).join("");
        if (info.tasks.length > 5) rows += `<tr><td colspan="3" class="note">and ${info.tasks.length - 5} more</td></tr>`;
      } else if (awake) {
        rows = `<tr><th scope="row">${awake} task${awake === 1 ? "" : "s"}</th><td>—</td><td class="col-r figure">—</td></tr>`;
      }
      if (listEl.innerHTML !== rows) listEl.innerHTML = rows;
      const onlyMeter = named ? awake && info.tasks.every((k) => /meter/i.test((k.name || "") + " " + (k.kind || ""))) : awake === 1 && metersVis;
      state(!awake ? "Nothing is moving. The loop is asleep."
        : onlyMeter ? (named ? "Only the frame-rate chips above are awake: measuring the loop keeps it running."
          : "One task is awake, most likely the frame-rate chips above: measuring the loop keeps it running.")
        : `${awake} thing${awake === 1 ? " is" : "s are"} moving.`, !shownState);
    };
    const startPoll = () => { if (timer || !vis || document.hidden) return; prevF = null; poll(); timer = setInterval(poll, 250); };
    const stopPoll = () => { clearInterval(timer); timer = 0; };
    const onVis = () => (document.hidden ? stopPoll() : startPoll());
    life(() => {
      if ("IntersectionObserver" in window) {
        io = new IntersectionObserver((ens) => ens.forEach((en) => {
          if (en.target === now) { vis = en.isIntersecting; vis ? startPoll() : stopPoll(); }
          else metersVis = en.isIntersecting;
        }), { rootMargin: "160px 0px" });
        io.observe(now);
        if (meters) io.observe(meters);
      } else { vis = true; startPoll(); }
      document.addEventListener("visibilitychange", onVis);
    }, () => {
      stopPoll();
      if (io) io.disconnect(); io = null;
      document.removeEventListener("visibilitychange", onVis);
    });
  }

  /* ---------- § 5.6 ---------- */
  const mod = $(".col-kbd-mod");
  if (mod) mod.textContent = AK.isMac ? "⌘K" : "Ctrl K";
  const pr = $("#col-print");
  if (pr) pr.addEventListener("click", () => print());
  // Every shortcut as a key to press: each does what it says, through the same code the keyboard uses (AK.craft).
  $$(".col-kbd-m").forEach((k) => { k.textContent = AK.isMac ? "⌘" : "Ctrl"; });
  const keyRun = (what) => {
    const sc = AK.craft && AK.craft.shortcuts;
    if (!sc) return null;
    for (const g of sc) for (const r of g.rows) if (r.what === what && r.run) return r.run;
    return null;
  };
  $$(".col-key").forEach((b) => b.addEventListener("click", () => {
    const run = keyRun(b.dataset.what);
    b.classList.remove("is-hit"); void b.offsetWidth; b.classList.add("is-hit");
    if (run) run(); else toast("That one needs the page’s keyboard layer, which hasn’t loaded.");
  }));

  /* ---------- § 5.1 tiles: each vital shows its files in the table ----------
     Requests: every file, in the order asked for. Weight: heaviest first. Ready in: only what started before the
     page could be used, with the timeline's crosshair on that moment. Elements: the page itself, which they came in. */
  const VT = {
    requests: { kind: "", k: "start", dir: 1, until: null, say: "Every file, in the order it was asked for" },
    bytes: { kind: "", k: "size", dir: -1, until: null, say: "Every file, heaviest first" },
    ready: { kind: "", k: "start", dir: 1, until: "ready", say: "Only the files that started before the page was ready" },
    nodes: { kind: "html", k: "size", dir: -1, until: null, say: "The page itself: every element came in this file" },
  };
  const frameEl = $(".col-files-frame");
  $$(".col-vitals > div[data-vt]").forEach((tile) => tile.addEventListener("click", (e) => {
    const v = VT[tile.dataset.vt];
    if (!v || !tbody) return;
    const nav = performance.getEntriesByType("navigation")[0];
    st.kind = v.kind; st.k = v.k; st.dir = v.dir; st.q = ""; if (qIn) qIn.value = "";
    st.until = v.until === "ready" && nav ? nav.domContentLoadedEventEnd : null;
    $$(".col-kind").forEach((x) => x.setAttribute("aria-pressed", String((x.dataset.kind || "") === st.kind)));
    $$(".col-vitals > div[data-vt]").forEach((t) => t.classList.toggle("is-on", t === tile));
    render();
    if (st.until != null) setCross(st.until);
    toast(esc(v.say) + (st.until != null ? ` · <b>${esc(fmtMs(st.until))}</b>` : ""));
    if (frameEl) {
      frameEl.scrollIntoView({ block: "nearest", behavior: mqReduce.matches ? "auto" : "smooth" });
      frameEl.classList.remove("is-flash"); void frameEl.offsetWidth; frameEl.classList.add("is-flash");
    }
    if (e.detail === 0 && tbody.querySelector("tr[data-i]")) { const tr = tbody.querySelector("tr[data-i]"); tr.focus({ preventScroll: true }); }
  }));

  /* ---------- § 5.1 on a phone: the table scrolls sideways, and says so ---------- */
  const fwrap = $(".col-files-wrap");
  if (frameEl && fwrap) {
    const edge = () => {
      const more = fwrap.scrollWidth - fwrap.clientWidth - fwrap.scrollLeft > 4;
      frameEl.classList.toggle("has-more", more);
      frameEl.classList.toggle("has-less", fwrap.scrollLeft > 4);
    };
    let told = false;
    try { told = sessionStorage.getItem("ak-col-swipe") === "1"; } catch (e) {}
    const done = () => { if (told) return; told = true; frameEl.classList.remove("is-telling"); try { sessionStorage.setItem("ak-col-swipe", "1"); } catch (e) {} };
    fwrap.addEventListener("scroll", () => { edge(); if (fwrap.scrollLeft > 12) done(); }, { passive: true });
    addEventListener("resize", edge, { passive: true });
    new MutationObserver(edge).observe(tbody || fwrap, { childList: true });
    edge();
    // The label shows the first time the table comes into view, while there is more to the right.
    if (!told && "IntersectionObserver" in window) {
      const io2 = new IntersectionObserver((ens) => {
        if (!ens.some((en) => en.isIntersecting)) return;
        io2.disconnect();
        if (frameEl.classList.contains("has-more")) { frameEl.classList.add("is-telling"); setTimeout(done, 6000); }
      }, { threshold: 0.4 });
      io2.observe(frameEl);
    }
  }
})();
