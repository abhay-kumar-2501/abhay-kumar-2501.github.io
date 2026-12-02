/* =========================================================
   03 — The Record
   The spine draws itself with scroll; entries post to the
   ledger as the line reaches them; filter chips dim entries.
   ========================================================= */
(() => {
  const AK = window.AK;
  const reduce = AK ? AK.reduce : matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Résumé path comes from the shared runtime so it stays in sync.
  if (AK && AK.RESUME) document.querySelectorAll("[data-resume]").forEach((a) => (a.href = AK.RESUME));

  /* ---------- "Website ↗" on selected entries (JS-inserted; no dead buttons without JS) ----------
     Organisations that allow framing open in the live dialog; the rest open in a new tab, as before. */
  const SITES = {
    "r-thon": { name: "Penn State THON", url: "https://thon.org/", peek: true },
    "r-agents": { name: "Smeal College of Business", url: "https://smeal.psu.edu/", peek: true },
    "r-dining": { name: "Penn State Auxiliary & Business Services", url: "https://liveon.psu.edu/university-park/dining" },
    "r-leap": { name: "Learning Edge Academic Program", url: "https://success.psu.edu/leap" },
  };
  Object.entries(SITES).forEach(([id, s]) => {
    const org = document.querySelector(`#${id} .entry-org`);
    if (!org) return;
    let el;
    if (s.peek && AK && AK.openLive) {
      el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-haspopup", "dialog");
      el.setAttribute("aria-label", `${s.name} website (opens here, in a live window)`);
      el.addEventListener("click", () => AK.openLive({ title: s.name, url: s.url, openUrl: s.url, opener: el }));
      el.innerHTML = `Website <span aria-hidden="true">↗</span>`;
    } else if (!s.peek) {
      el = document.createElement("a");
      el.href = s.url; el.target = "_blank"; el.rel = "noopener noreferrer";
      el.setAttribute("aria-label", `${s.name} website (opens in a new tab)`);
      el.innerHTML = `Website <span aria-hidden="true">↗</span>`;
    } else return;
    el.className = "entry-site";
    el.dataset.noCurtain = "";
    org.append(" ", el);
  });

  // Entry bullets that point at a live tool get a "Website ↗" button of their own (the live dialog).
  document.querySelectorAll("li[data-peek-url]").forEach((li) => {
    if (!AK || !AK.openLive) return;
    const name = li.dataset.peekName, url = li.dataset.peekUrl;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "entry-site";
    el.dataset.noCurtain = "";
    el.setAttribute("aria-haspopup", "dialog");
    el.setAttribute("aria-label", `${name} website (opens here, in a live window)`);
    el.innerHTML = `Website <span aria-hidden="true">↗</span>`;
    el.addEventListener("click", () => AK.openLive({ title: name, url, openUrl: li.dataset.peekOpen || url, note: li.dataset.peekNote || li.dataset.peekKind === "streamlit", opener: el }));
    li.append(" ", el);
  });

  const tl = document.querySelector(".tl");
  if (!tl) return;
  const body = tl.querySelector(".tl-body");
  const spine = tl.querySelector(".spine");
  const entries = [...tl.querySelectorAll(".entry")];
  const yearBox = tl.querySelector(".tl-year-num");
  let year = yearBox.textContent.trim();

  /* ---------- Sticky year marker ---------- */
  const setYear = (y) => {
    if (y === year) return;
    year = y;
    const old = yearBox.querySelector("span:not(.leave)");
    const nu = document.createElement("span");
    nu.textContent = y;
    if (reduce) { yearBox.replaceChildren(nu); return; }
    nu.className = "enter";
    yearBox.append(nu);
    requestAnimationFrame(() => requestAnimationFrame(() => nu.classList.remove("enter")));
    if (old) { old.classList.add("leave"); setTimeout(() => old.remove(), 700); }
  };

  /* ---------- Spine geometry ---------- */
  let nodeY = [], H = 0;
  const measure = () => {
    H = spine.offsetHeight;
    nodeY = entries.map((e) => e.offsetTop + 7); // node centre, relative to the spine top (≈ body top)
  };

  const update = () => {
    const r = body.getBoundingClientRect();
    const reading = innerHeight * 0.62;                 // the "now" line in the viewport
    const fh = reduce ? H : clamp(reading - r.top, 0, H);
    spine.style.setProperty("--fill", (H ? fh / H : 0).toFixed(4));
    spine.style.setProperty("--fh", fh.toFixed(1) + "px");
    spine.classList.toggle("done", fh >= H - 1);

    let active = null, lastAny = null;
    // Entries show as soon as they are well inside the viewport, so the spine never runs on through empty space;
    // the line itself still fills at the reading line and marks the entry being read.
    const seenTop = innerHeight * 0.9 - r.top;
    entries.forEach((e, i) => {
      const on = fh >= nodeY[i] - 2;
      e.classList.toggle("is-reached", on);
      if (reduce || nodeY[i] <= seenTop) e.classList.add("is-seen");
      if (on) { lastAny = e; if (!e.classList.contains("is-dim")) active = e; }
    });
    active = active || lastAny;
    entries.forEach((e) => e.classList.toggle("is-active", e === active));
    setYear((active || entries[0]).dataset.year);
  };

  let ticking = false;
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };

  if (!reduce) tl.classList.add("js-tl");
  measure();
  update();
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { measure(); request(); });
  // Fonts / images can shift layout after load; re-measure once things settle.
  addEventListener("load", () => { measure(); request(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); request(); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { measure(); request(); }).observe(body);

  /* ---------- Filter: category chips AND the timeline window (ak:range from trajectory.js) ---------- */
  const chips = [...document.querySelectorAll(".chip[data-filter]")];
  const status = document.querySelector(".filter-status");
  const periodV = document.getElementById("rec-period-v"), entriesV = document.getElementById("rec-entries-v");
  const periodText = periodV ? periodV.textContent : "", entriesText = entriesV ? entriesV.textContent : "";
  const now = new Date();
  const mon = (s) => (s === "present" ? now.getFullYear() * 12 + now.getMonth() : (+s.slice(0, 4)) * 12 + (+s.slice(5, 7)) - 1);
  const span = entries.map((e) => (e.dataset.from ? [mon(e.dataset.from), mon(e.dataset.to || e.dataset.from)] : null));
  let cat = "all", range = null;   // range: [from, to] in months, inclusive; null = whole period

  // Dimmed entries: their controls leave the tab order (CSS also stops pointer input); an original tabindex comes back.
  const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";
  const gate = (e, on) => e.querySelectorAll(FOCUSABLE).forEach((a) => {
    if (!on) {
      if (!a.hasAttribute("data-dim-tab")) a.setAttribute("data-dim-tab", a.getAttribute("tabindex") ?? "");
      a.setAttribute("tabindex", "-1");
    } else if (a.hasAttribute("data-dim-tab")) {
      const t = a.getAttribute("data-dim-tab");
      if (t === "") a.removeAttribute("tabindex"); else a.setAttribute("tabindex", t);
      a.removeAttribute("data-dim-tab");
    }
  });
  const inRange = (i) => !range || !span[i] || (span[i][0] <= range[1] && span[i][1] >= range[0]);
  const apply = () => {
    let n = 0;
    entries.forEach((e, i) => {
      const match = (cat === "all" || e.dataset.cat.split(" ").includes(cat)) && inRange(i);
      e.classList.toggle("is-dim", !match);
      if (match) n++;
      gate(e, match);
    });
    // Chip counts follow the window.
    chips.forEach((c) => {
      const f = c.dataset.filter, fig = c.querySelector(".figure");
      if (fig) fig.textContent = entries.filter((e, i) => inRange(i) && (f === "all" || e.dataset.cat.split(" ").includes(f))).length;
    });
    if (status) status.textContent = `Showing ${n} of ${entries.length} entries${cat === "all" ? "" : " tagged " + cat}${range ? " in the chosen window" : ""}.`;
    update();
  };
  chips.forEach((chip) => chip.addEventListener("click", () => {
    cat = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    apply();
    arm();
  }));
  document.addEventListener("ak:range", (ev) => {
    const d = ev.detail || {};
    range = d.whole || !d.from ? null : [mon(d.from), mon(d.to)];
    if (periodV) periodV.textContent = range ? d.label : periodText;
    if (entriesV) entriesV.textContent = range ? String(entries.filter((e, i) => inRange(i)).length) : entriesText;
    apply();
    if (!resetting) arm();
  });

  /* ---------- Idle reset: a filter that someone walks away from drifts back to All ----------
     12 s after the last interaction, the page returns to All through the same paths a click on All /
     "Whole period" uses. Interaction means a press, a key, a wheel or mouse movement over the chips, the
     timeline or the ledger, or scrolling while the ledger is on screen; taps on entries count too. A thin
     accent line on the active chip drains meanwhile (CSS, keyed off data-idle). Leaving the whole filter area
     behind resets at once. It never resets while an entry that matches the filter is open (its detail
     expanded) or chosen for Compare: then the line pauses. */
  const IDLE = 12000;
  const filterEl = document.querySelector(".filter"), trajEl = document.querySelector(".traj"), wholeBtn = document.querySelector(".traj-whole");
  const allChip = chips.find((c) => c.dataset.filter === "all");
  const zones = [filterEl, trajEl, tl].filter(Boolean);
  const isFiltered = () => cat !== "all" || !!range;
  let timer = 0, resetting = false, lastArm = 0;
  // An entry the visitor is using: open, or in the compare tray, and not dimmed by the filter.
  const held = () => entries.some((e) => !e.classList.contains("is-dim") && (e.classList.contains("is-open") || e.classList.contains("is-pinned")));
  const mark = (v) => {
    [filterEl, wholeBtn].forEach((el) => { if (el) { if (v) el.dataset.idle = v; else delete el.dataset.idle; } });
  };
  const stop = () => { clearTimeout(timer); timer = 0; mark(""); };
  const arm = () => {
    clearTimeout(timer); timer = 0;
    lastArm = performance.now();
    if (!isFiltered()) { mark(""); return; }
    mark("");
    if (filterEl) void filterEl.offsetWidth;          // restart the drain animation from full
    if (held()) { mark("paused"); return; }
    mark("run");
    timer = setTimeout(idleReset, IDLE);
  };
  // Frequent signals (scroll, mouse movement) re-arm at most a few times a second.
  const nudge = () => { if (isFiltered() && performance.now() - lastArm > 250) arm(); };
  const resetAll = (why) => {
    if (!isFiltered()) return;
    resetting = true;
    stop();
    if (range) document.dispatchEvent(new CustomEvent("ak:range-reset"));   // trajectory.js clears its brackets → ak:range
    if (range) { range = null; if (periodV) periodV.textContent = periodText; if (entriesV) entriesV.textContent = entriesText; }
    if (allChip) allChip.click(); else { cat = "all"; apply(); }            // same path as clicking All
    resetting = false;
    stop();
    if (status && why) status.textContent += " " + why;
  };
  const idleReset = () => { timer = 0; if (held()) { arm(); return; } resetAll("Filter reset to All after a pause."); };

  zones.forEach((z) => {
    ["pointerdown", "keydown", "input", "wheel", "click"].forEach((t) => z.addEventListener(t, () => { if (isFiltered()) arm(); }, { passive: true }));
    z.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") nudge(); }, { passive: true });
    z.addEventListener("focusin", () => { if (isFiltered()) arm(); });
  });
  // Opening or closing a detail, or changing what is in Compare, can hold or release the reset.
  document.addEventListener("ak:pins", () => { if (isFiltered()) arm(); });
  document.addEventListener("ak:entry-open", () => { if (isFiltered()) arm(); });

  // Leaving the whole filter area (range control, chips, entries) behind resets immediately; scrolling the
  // ledger while it is on screen counts as reading it.
  let tlOnScreen = false;
  addEventListener("scroll", () => { if (tlOnScreen) nudge(); }, { passive: true });
  if ("IntersectionObserver" in window && zones.length) {
    const seen = new Set(zones);
    const io = new IntersectionObserver((list) => {
      list.forEach((en) => {
        if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target);
        if (en.target === tl) tlOnScreen = en.isIntersecting;
      });
      if (!seen.size) { if (held()) arm(); else resetAll("Filter reset to All."); }
    });
    zones.forEach((z) => io.observe(z));
  }
})();

/* =========================================================
   The Record, deeper layer
   Everything below reads the ledger above it; nothing here
   adds a fact the page does not already state.

     kit       springs and frame tasks on AK.detail's shared loop (AK.spring / rAF until it arrives),
               theme colours for canvases, number parsing, month maths
     metrics   bold figures in the bullets become chips that explain themselves with a tiny picture
     more      each entry opens into a detail card: its span, its figures counted up, the skills its words name
     pins      pin two entries and a tray compares them: spans, overlap, headline figures
     constel   Note 4, a constellation joining skills to the entries whose words name them
     honors    Note 1 becomes a shelf of cards that turn over (drag or press)
     curl      the résumé sheet's corner lifts toward the pointer and can be peeled back
     playhead  record.js side of the timeline playhead (trajectory.js owns the control)

   Motion: under prefers-reduced-motion every control still works; springs snap, counts land at once.
   Teardown: frame tasks, timers and observers stop on pagehide; bfcache restores simply resume.
   ========================================================= */
(() => {
  "use strict";
  const AK = window.AK;
  const tl = document.querySelector(".tl");
  if (!AK || !tl || window.__akRecordLayer) return;
  window.__akRecordLayer = true;

  /* =========================================================
     kit
     ========================================================= */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => (AK.detail ? AK.detail.core.reduce : mqReduce.matches);
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const own = (el) => (el ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim() : "");

  // One cleanup list for pagehide: frame tasks, timers, observers.
  const stops = new Set();
  // A page going into the bfcache (e.persisted) keeps its observers: it is frozen, and resumes as it was.
  addEventListener("pagehide", (e) => { if (e.persisted) return; stops.forEach((fn) => { try { fn(); } catch (er) {} }); });

  // A frame task: fn(dt) → true to keep going. Runs on AK.detail's loop when it is up, else on its own rAF.
  const run = (fn) => {
    let alive = true, raf = 0;
    const stop = () => { alive = false; if (AK.detail) AK.detail.sleep(task); cancelAnimationFrame(raf); stops.delete(stop); };
    const task = (dt, now) => { if (!alive) return false; const keep = fn(dt, now); if (!keep) stop(); return keep; };
    if (AK.detail) AK.detail.wake(task);
    else {
      let last = performance.now();
      const f = (now) => { const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000)); last = now; if (task(dt, now)) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    }
    stops.add(stop);
    return stop;
  };

  // A spring that lives on the shared loop (AK.detail.spring) once that exists; AK.spring before then.
  const mkSpring = (onFrame, o = {}) => {
    let s = null, x = o.from || 0, v = 0;
    const draw = (nx, nv) => { x = nx; v = nv || 0; onFrame(nx, v); };
    const get = () => {
      if (s) return s;
      s = AK.detail
        ? { d: AK.detail.spring({ k: o.k || 210, c: o.c || 24, from: x, eps: o.eps || 0.01, onFrame: draw }) }
        : { f: AK.spring(draw, { stiffness: o.k || 210, damping: o.c || 24, from: x, precision: o.eps || 0.01 }) };
      return s;
    };
    return {
      set(t, snap) { const q = get(); if (q.d) q.d.set(t, snap || reduced()); else q.f.set(t, snap || reduced()); },
      kick(dv) { const q = get(); if (q.d && !reduced()) q.d.kick(dv); },
      get x() { return x; },
      get v() { return v; },
    };
  };

  // Theme colours for canvas drawing; refreshed when the theme flips.
  let colours = null;
  const col = () => {
    if (colours) return colours;
    const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim();
    return (colours = { accent: g("--accent"), ink: g("--ink"), ink3: g("--ink-3"), rule: g("--rule"), play: g("--play"), mark: g("--mark"), paper2: g("--paper-2") });
  };
  const themeSubs = new Set();
  const mo = new MutationObserver(() => { colours = null; themeSubs.forEach((fn) => fn()); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  stops.add(() => mo.disconnect());

  // Figures as written: "~6.5M", "−12.95%", "2,500", "200+". Counting keeps sign, decimals, commas and suffix.
  const parseFig = (s) => {
    const m = /^([~−+\-$]*)([\d,]*\.?\d+)(.*)$/.exec(String(s).trim());
    if (!m) return null;
    const raw = m[2], dec = raw.includes(".") ? raw.split(".")[1].length : 0;
    return { pre: m[1], val: parseFloat(raw.replace(/,/g, "")), dec, comma: raw.includes(","), suf: m[3] };
  };
  const fmtFig = (p, x) => p.pre + (p.comma ? x.toLocaleString("en-US", { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) : x.toFixed(p.dec)) + p.suf;

  // Months: an absolute month count (year * 12 + month index).
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const today = new Date();
  const NOWM = today.getFullYear() * 12 + today.getMonth();
  const mon = (s) => (s === "present" ? NOWM : (+s.slice(0, 4)) * 12 + (+s.slice(5, 7)) - 1);
  const mname = (m) => MON[m % 12] + " " + Math.floor(m / 12);
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  /* ---------- The ledger, read once ---------- */
  const entries = [...tl.querySelectorAll(".entry")];
  const REC = entries.map((li) => {
    const fig = li.querySelector(".entry-fig");
    return {
      li, id: li.id,
      role: text(li.querySelector(".h3")), org: own(li.querySelector(".entry-org")),
      date: text(li.querySelector(".entry-date")), cat: text(li.querySelector(".entry-cat")),
      short: li.dataset.short || text(li.querySelector(".h3")),
      s: mon(li.dataset.from), e: mon(li.dataset.to || li.dataset.from),
      open: li.dataset.to === "present", point: li.hasAttribute("data-point"), approx: li.hasAttribute("data-approx"),
      figV: fig ? text(fig.querySelector(".figure")) : "", figL: fig ? text(fig.querySelector(".label")) : "",
    };
  });
  const recOf = (id) => REC.find((r) => r.id === id);
  const spanLine = (r) => {
    if (r.point) return "A single event: " + r.date + ".";
    const n = r.e - r.s + 1;
    if (r.approx) return "Dated " + r.date + " on the record; the months on the timeline are approximate.";
    if (r.open) return plural(n, "month") + " on the record so far, from " + mname(r.s) + ", and still running.";
    return plural(n, "month") + " on the record, " + mname(r.s) + " to " + mname(r.e) + ".";
  };

  /* =========================================================
     metrics: what each figure means, drawn small
     Values are copied from the bullets; "say" only restates the bullet beside the picture.
     ========================================================= */
  const toolNames = [...document.querySelectorAll("#r-shipped li[data-peek-name]")].map((li) => li.dataset.peekName);
  const METRICS = {
    "r-dining": [
      { v: "200+", of: "weekly shifts", vis: { kind: "grid", total: 200, lit: 200 }, say: "One square per shift. Labor spend is controlled across all 200+ of them, every week." },
      { v: "40+", of: "employees per shift", vis: { kind: "grid", total: 250, lit: 40 }, say: "40+ directed on one shift, out of a dining staff of about 250." },
      { v: "25+", of: "new hires trained", vis: { kind: "grid", total: 25, lit: 25 }, say: "25+ new hires through one standard onboarding: service, food safety and POS." },
    ],
    "r-thon": [
      { v: "28", of: "committee members", vis: { kind: "grid", total: 28, lit: 28 }, say: "Administrative lead for a 28-member committee." },
      { v: "700+", of: "dancers supported", vis: { kind: "grid", total: 700, lit: 700 }, say: "Supported engagement for 700+ dancers." },
    ],
    "r-nmaa": [
      { v: "100+", of: "members presented to", vis: { kind: "grid", total: 100, lit: 100 }, say: "100+ members at a general body meeting, hearing a market outlook." },
    ],
    "r-vita": [
      { v: "Fed + State", of: "returns prepared", vis: { kind: "pair", items: ["Federal", "State"] }, say: "Both returns, for students and low-income residents, with help for international filers." },
    ],
    "r-sentiment": [
      { v: "~6.5M", of: "news stories", vis: null, say: "Daily sentiment, read from about 6.5 million news stories." },
      { v: "15", of: "features kept", vis: { kind: "grid", total: 15, lit: 15 }, say: "The Elastic Net that was kept uses 15 features." },
      { v: "522", of: "unseen trading days", vis: { kind: "grid", total: 522, lit: 522 }, say: "522 trading days held out from the tuning, used only for the final test." },
      { v: "−12.95%", of: "strategy, against +47.09% buy-and-hold", vis: { kind: "bars", rows: [["Strategy", "−12.95%", -12.95], ["Buy-and-hold", "+47.09%", 47.09]] }, say: "On the unseen days the strategy lost money while holding the index gained." },
    ],
    "r-agents": [
      { v: "4", of: "AI agents", vis: { kind: "grid", total: 4, lit: 4 }, say: "Four agents stand in for the people in the original experiment." },
      { v: "20+", of: "trials", vis: { kind: "grid", total: 20, lit: 20 }, say: "Results went to faculty; the design was revised across 20+ trials." },
    ],
    "r-shipped": [
      { v: "6", of: "tools live", vis: { kind: "names", items: toolNames }, say: "Each one is live; the Website button beside it opens it here." },
    ],
    "r-leap": [
      { v: "~70", chip: "2,500", of: "mentees, of 2,500 first-years", vis: { kind: "grid", total: 2500, lit: 70 }, say: "About 70 mentored, out of 2,500 first-year students." },
    ],
  };

  // Grid picture on a canvas: `lit` of `total` squares, filled in reading order up to progress t.
  const drawGrid = (cv, o, t) => {
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const n = o.total;
    let cols = Math.max(1, Math.ceil(Math.sqrt((n * W) / H)));
    let rows = Math.ceil(n / cols);
    while (rows > 1 && Math.ceil(n / (cols + 1)) === rows) cols++;    // no ragged extra column
    const cell = Math.min(W / cols, H / rows, 26);
    const gap = cell > 10 ? 3 : cell > 5 ? 1.5 : cell > 3 ? 0.8 : 0.4;
    const ox = 0, oy = (H - rows * cell) / 2;
    const c = col(), shown = t * o.lit;
    for (let i = 0; i < n; i++) {
      const x = ox + (i % cols) * cell, y = oy + Math.floor(i / cols) * cell, s = cell - gap;
      if (i < o.lit) {
        const a = clamp(shown - i, 0, 1);
        if (a < 1) { ctx.globalAlpha = 1; ctx.fillStyle = c.rule; ctx.fillRect(x, y, s, s); }
        if (a > 0) { ctx.globalAlpha = a; ctx.fillStyle = c.accent; ctx.fillRect(x, y, s, s); }
      } else { ctx.globalAlpha = 0.9; ctx.fillStyle = c.rule; ctx.fillRect(x, y, s, s); }
    }
    ctx.globalAlpha = 1;
  };

  // Build a picture for a metric. Returns { el, draw(t) } (draw(1) is the finished state).
  const buildVis = (vis, size) => {
    if (!vis) return null;
    if (vis.kind === "grid") {
      const cv = document.createElement("canvas");
      cv.className = "mv-grid mv-grid--" + size;
      cv.setAttribute("aria-hidden", "true");
      let last = 1;
      const draw = (t) => { last = t; drawGrid(cv, vis, t); };
      themeSubs.add(() => { if (cv.isConnected) drawGrid(cv, vis, last); });
      return { el: cv, draw };
    }
    const box = document.createElement("div");
    box.className = "mv-" + vis.kind;
    box.setAttribute("aria-hidden", "true");
    if (vis.kind === "bars") {
      const max = Math.max(...vis.rows.map((r) => Math.abs(r[2])));
      const neg = Math.max(0, ...vis.rows.map((r) => -r[2])), zero = (neg / (neg + max)) * 100;
      box.style.setProperty("--zero", zero.toFixed(2) + "%");
      box.innerHTML = vis.rows.map((r) => {
        const w = (Math.abs(r[2]) / (neg + max)) * 100;
        return `<span class="mv-bl">${esc(r[0])}</span><span class="mv-bt"><i class="${r[2] < 0 ? "is-down" : "is-up"}" style="--w:${w.toFixed(2)}%"></i></span><span class="mv-bv figure ${r[2] < 0 ? "down" : "up"}">${esc(r[1])}</span>`;
      }).join("");
    } else {
      box.innerHTML = vis.items.map((s, i) => `<span style="--i:${i}">${esc(s)}</span>`).join("");
    }
    const draw = (t) => box.style.setProperty("--t", t.toFixed(3));
    return { el: box, draw };
  };

  // Count a figure up while its picture fills. Returns a stop function.
  const playMetric = (figEl, value, vis) => {
    const p = parseFig(value);
    if (reduced() || !p) { if (figEl) figEl.textContent = value; if (vis) vis.draw(1); return () => {}; }
    let t = 0;
    const dur = 1.1;
    if (figEl) figEl.textContent = fmtFig(p, 0);
    if (vis) vis.draw(0);
    return run((dt) => {
      t = Math.min(1, t + dt / dur);
      const k = ease(t);
      if (figEl) figEl.textContent = t >= 1 ? value : fmtFig(p, p.val * k);
      if (vis) vis.draw(k);
      return t < 1;
    });
  };

  /* ---------- Chips: a bold figure in a bullet explains itself ---------- */
  const pop = document.createElement("div");
  pop.className = "mpop";
  pop.id = "rec-mpop";
  pop.setAttribute("role", "note");
  pop.innerHTML = '<p class="mpop-v"><b class="figure"></b> <span class="label"></span></p><div class="mpop-vis"></div><p class="mpop-say" id="rec-mpop-say"></p>';
  const popV = pop.querySelector(".mpop-v b"), popOf = pop.querySelector(".mpop-v .label"), popVis = pop.querySelector(".mpop-vis"), popSay = pop.querySelector(".mpop-say");
  let popFor = null, popSticky = false, popStop = () => {}, popTimer = 0, popWatch = null;

  const placePop = () => {
    if (!popFor) return;
    const r = popFor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    const x = clamp(r.left + r.width / 2 - pw / 2, 8, Math.max(8, document.documentElement.clientWidth - pw - 8));
    const below = r.bottom + 10 + ph < innerHeight || r.top < ph + 20;
    pop.style.left = (x + scrollX).toFixed(0) + "px";
    pop.style.top = ((below ? r.bottom + 10 : r.top - ph - 10) + scrollY).toFixed(0) + "px";
    pop.classList.toggle("is-above", !below);
  };
  const closePop = () => {
    clearTimeout(popTimer);
    if (!popFor) return;
    popFor.setAttribute("aria-expanded", "false");
    popFor.removeAttribute("aria-describedby");
    popFor = null; popSticky = false;
    popStop();
    if (popWatch) { popWatch(); popWatch = null; }
    pop.classList.remove("is-open");
  };
  const openPop = (chip, sticky) => {
    clearTimeout(popTimer);
    if (popFor === chip) { popSticky = popSticky || sticky; return; }
    closePop();
    const m = chip.__metric;
    popFor = chip; popSticky = sticky;
    if (!pop.isConnected) document.body.append(pop);
    popV.textContent = m.v; popOf.textContent = m.of; popSay.textContent = m.say;
    const vis = buildVis(m.vis, "pop");
    popVis.replaceChildren(...(vis ? [vis.el] : []));
    popVis.hidden = !vis;
    chip.setAttribute("aria-expanded", "true");
    chip.setAttribute("aria-describedby", "rec-mpop-say");
    pop.classList.add("is-open");
    placePop();
    popStop = playMetric(popV, m.v, vis);
    // Follow the chip while open: a card opening, a filter or the timeline above can move it. If it vanishes, close.
    let lx = NaN, ly = NaN, lw = NaN;
    popWatch = run(() => {
      if (!popFor) return false;
      const r = popFor.getBoundingClientRect();
      if (!r.width && !r.height) { closePop(); return false; }
      if (popFor.closest(".is-dim")) { closePop(); return false; }   // a filter dimmed its entry: the popover goes with it
      const x = r.left + scrollX, y = r.top + scrollY, w = pop.offsetWidth;
      if (x !== lx || y !== ly || w !== lw) { lx = x; ly = y; lw = w; placePop(); }
      return true;
    });
  };

  const chips = [];
  REC.forEach((r) => {
    (METRICS[r.id] || []).forEach((m) => {
      const want = m.chip || m.v;
      const b = [...r.li.querySelectorAll(".entry-pts b.figure")].find((x) => text(x) === want && !x.querySelector("button"));
      if (!b) return;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "mchip";
      chip.textContent = want;
      chip.setAttribute("aria-expanded", "false");
      chip.setAttribute("aria-controls", "rec-mpop");
      chip.setAttribute("aria-label", `${want}: show what it means`);
      chip.__metric = m;
      b.replaceChildren(chip);
      chips.push(chip);
      chip.addEventListener("click", () => { if (popFor === chip && popSticky) closePop(); else openPop(chip, true); });
      chip.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(popTimer); popTimer = setTimeout(() => openPop(chip, false), 90); } });
      chip.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !popSticky) { clearTimeout(popTimer); popTimer = setTimeout(closePop, 180); } });
      chip.addEventListener("focus", () => { if (chip.matches(":focus-visible")) openPop(chip, false); });
      chip.addEventListener("blur", () => { if (!popSticky) closePop(); });
      chip.addEventListener("keydown", (e) => { if (e.key === "Escape" && popFor === chip) { e.stopPropagation(); closePop(); } });
    });
  });
  pop.addEventListener("pointerenter", () => clearTimeout(popTimer));
  pop.addEventListener("pointerleave", () => { if (!popSticky) popTimer = setTimeout(closePop, 180); });
  document.addEventListener("pointerdown", (e) => { if (popFor && !popFor.contains(e.target) && !pop.contains(e.target)) closePop(); });
  addEventListener("resize", () => { if (popFor) placePop(); });
  stops.add(closePop);

  /* =========================================================
     skills: data for the constellation and the detail cards
     A skill is linked to an entry only when one of its terms appears in that entry's own words
     (role, organisation and bullets; buttons excluded). Tools come from Note 2's table.
     ========================================================= */
  const scopeOf = (name) => {
    const row = [...document.querySelectorAll(".skills tbody tr")].find((tr) => text(tr.querySelector("th")) === name);
    return row ? text(row.querySelector("td")) : "";
  };
  const SKILLS = [
    { id: "excel", name: "Excel", tool: true, terms: ["Excel"] },
    { id: "python", name: "Python", tool: true, terms: ["Python"] },
    { id: "sql", name: "SQL", tool: true, terms: ["SQL"] },
    { id: "ppt", name: "PowerPoint", tool: true, terms: ["PowerPoint"] },
    { id: "bbg", name: "Bloomberg", tool: true, terms: ["Bloomberg"] },
    { id: "forecast", name: "Forecasting", terms: ["forecasts", "forecast"] },
    { id: "cost", name: "Labor cost analysis", terms: ["labor cost analysis", "labor spend"] },
    { id: "onboard", name: "Onboarding", terms: ["onboarding", "new hires"] },
    { id: "lead", name: "Leading people", terms: ["Direct", "lead"] },
    { id: "present", name: "Presenting", terms: ["Presented", "Took results to faculty"] },
    { id: "markets", name: "Market analysis", terms: ["market outlooks", "Macro and equity trend analysis"] },
    { id: "tax", name: "Tax preparation", terms: ["federal and state returns", "international filers"] },
    { id: "enet", name: "Elastic Net", terms: ["Elastic Net", "LASSO", "Ridge"] },
    { id: "cv", name: "Cross-validation", terms: ["cross-validation"] },
    { id: "holdout", name: "Holdout testing", terms: ["unseen", "holdout"] },
    { id: "sim", name: "Simulation", terms: ["simulation", "simulator", "simulated"] },
    { id: "exp", name: "Economics experiments", terms: ["economics experiment", "information asymmetry"] },
    { id: "mentor", name: "Mentoring", terms: ["Mentored", "study groups"] },
  ];
  // Text nodes that count as an entry's own words.
  const wordsOf = (li) => {
    const out = [];
    const main = li.querySelector(".entry-main");
    if (!main) return out;
    const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest("button, .entry-link, .entry-more, .note") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n);
    return out;
  };
  const WORDS = REC.map((r) => wordsOf(r.li));
  const sentenceAt = (s, i) => {
    let a = s.lastIndexOf(". ", i - 1); a = a < 0 ? 0 : a + 2;
    let b = s.indexOf(". ", i); b = b < 0 ? s.length : b + 1;
    const out = s.slice(a, b).trim();
    return out.length > 92 ? out.slice(0, 90).trim() + "…" : out;
  };
  SKILLS.forEach((sk) => {
    sk.scope = sk.tool ? scopeOf(sk.name) : "";
    sk.re = new RegExp("\\b(" + sk.terms.map(escRe).join("|") + ")\\b", "gi");
    sk.hits = [];                     // [{ k (entry index), quote, ranges[] }]
    REC.forEach((r, k) => {
      let quote = "", ranges = [];
      WORDS[k].forEach((n) => {
        const s = n.textContent;
        sk.re.lastIndex = 0;
        for (let m = sk.re.exec(s); m; m = sk.re.exec(s)) {
          const rg = document.createRange();
          rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
          ranges.push(rg);
          if (!quote) quote = sentenceAt(s, m.index);
        }
      });
      if (ranges.length) sk.hits.push({ k, quote, ranges });
    });
  });
  const skillsOf = (k) => SKILLS.filter((sk) => sk.hits.some((h) => h.k === k));

  // Ledger light-up, shared by the constellation, Note 2's table and the detail cards.
  const hl = "highlights" in CSS && typeof Highlight === "function" ? new Highlight() : null;
  if (hl) CSS.highlights.set("ak-skill", hl);
  const lightLedger = (sk) => {
    const lit = new Set(sk ? sk.hits.map((h) => h.k) : []);
    REC.forEach((r, k) => r.li.classList.toggle("is-lit", lit.has(k)));
    if (hl) { hl.clear(); if (sk) sk.hits.forEach((h) => h.ranges.forEach((rg) => hl.add(rg))); }
  };

  /* =========================================================
     more: each entry opens into a detail card
     ========================================================= */
  let constelSelect = null;     // set by the constellation: (skillId, {scroll, focus}) → void
  let constelPaint = null;      // set by the constellation: repaints its current state (hover or kept skill)
  // Where an entry sits on the whole record: every entry as a thin lane, this one in accent, and links to the
  // entries that ran alongside it.
  const A0 = Math.min(...REC.map((x) => x.s)), A1 = Math.max(NOWM, ...REC.map((x) => x.e)) + 1;
  const posHTML = (r, k) => {
    const W = A1 - A0, pct = (m) => (((m - A0) / W) * 100).toFixed(2) + "%";
    const lanes = REC.map((x) => {
      const style = x.point ? `left:calc(${pct(x.s)} + ${(50 / W).toFixed(2)}%)` : `left:${pct(x.s)};width:calc(${pct(x.e + 1)} - ${pct(x.s)})`;
      return `<i class="${x === r ? "is-me" : ""}${x.point ? " is-point" : ""}${x.approx ? " is-approx" : ""}" style="${style}"></i>`;
    }).join("");
    const with_ = REC.filter((x) => x !== r && x.s <= r.e && x.e >= r.s);
    const ends = `<span class="em-ends" aria-hidden="true"><span>${mname(A0)}</span><span>${A1 - 1 === NOWM ? "Now" : mname(A1 - 1)}</span></span>`;
    const along = with_.length
      ? `<p class="em-with"><span class="label">Alongside</span> ${with_.map((x) => `<a class="link-u" href="#${x.id}">${esc(x.short)}</a>`).join(", ")}${r.approx || with_.some((x) => x.approx) ? ' <span class="em-approx">(months approximate)</span>' : ""}</p>`
      : '<p class="em-with"><span class="label">Alongside</span> nothing else on the record at the time</p>';
    return `<div class="em-pos"><span class="label">On the timeline</span><span class="sr-only">Entry ${k + 1} of ${REC.length} in date order.</span>` +
      `<div class="em-axis" aria-hidden="true">${lanes}</div>${ends}${along}</div>`;
  };
  REC.forEach((r, k) => {
    const main = r.li.querySelector(".entry-main");
    if (!main) return;
    const pid = "more-" + r.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "entry-open";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", pid);
    btn.innerHTML = '<i class="entry-open-i" aria-hidden="true"></i><span class="entry-open-t">Dates, figures, skills</span><span class="sr-only">: ' + esc(r.role) + "</span>";
    const panel = document.createElement("div");
    panel.className = "entry-more";
    panel.id = pid;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "Detail: " + r.role);
    panel.inert = true;
    panel.innerHTML = '<div class="em-in"></div>';
    const bar = document.createElement("div");
    bar.className = "entry-acts";
    bar.append(btn);
    main.append(bar, panel);
    let built = false, tiles = [], stopsHere = [];

    const build = () => {
      built = true;
      const inner = panel.firstChild;
      // What the entry's bullets do not already say: its span, where it sits among the others,
      // its figures as pictures and the skills its words name. The bullets stay in the entry itself.
      const ms = METRICS[r.id] || [];
      const sks = skillsOf(k);
      inner.innerHTML =
        `<p class="em-span"><span class="label">Span</span> ${esc(spanLine(r))}</p>` +
        posHTML(r, k) +
        (ms.length ? '<div class="em-tiles"></div>' : "") +
        (sks.length ? '<div class="em-skills"><span class="label">Skills it mentions</span></div>' : "");
      const box = inner.querySelector(".em-tiles");
      ms.forEach((m) => {
        const tile = document.createElement("figure");
        tile.className = "em-tile";
        tile.setAttribute("aria-label", `${m.v} ${m.of}`);
        tile.innerHTML = `<p class="em-v figure" aria-hidden="true">${esc(m.v)}</p><p class="em-of label" aria-hidden="true">${esc(m.of)}</p><div class="em-vis"></div>`;
        const vis = buildVis(m.vis, "tile");
        if (vis) tile.querySelector(".em-vis").append(vis.el); else tile.querySelector(".em-vis").remove();
        box.append(tile);
        tiles.push({ fig: tile.querySelector(".em-v"), m, vis });
      });
      const sbox = inner.querySelector(".em-skills");
      sks.forEach((sk) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "em-skill";
        b.textContent = sk.name;
        b.setAttribute("aria-label", `${sk.name}: show it in the skills map (Note 4)`);
        b.addEventListener("pointerenter", () => lightLedger(sk));
        // Leaving hands the ledger back to whatever the skills map is showing (a kept skill stays lit).
        b.addEventListener("pointerleave", () => (constelPaint ? constelPaint() : lightLedger(null)));
        b.addEventListener("click", () => { if (constelSelect) constelSelect(sk.id, { scroll: true, focus: true }); });
        sbox.append(b);
      });
      // Built while the filter dims this entry: its new controls start out of the tab order, like the rest.
      if (r.li.classList.contains("is-dim")) inner.querySelectorAll("a[href], button").forEach((a) => { a.setAttribute("data-dim-tab", a.getAttribute("tabindex") ?? ""); a.setAttribute("tabindex", "-1"); });
    };
    const setOpen = (open) => {
      if (open && !built) build();
      btn.setAttribute("aria-expanded", String(open));
      btn.querySelector(".entry-open-t").textContent = open ? "Close details" : "Dates, figures, skills";
      panel.inert = !open;
      r.li.classList.toggle("is-open", open);
      document.dispatchEvent(new CustomEvent("ak:entry-open", { detail: { id: r.id, open } }));
      stopsHere.forEach((s) => s()); stopsHere = [];
      if (open) {
        // Let the card open, then count.
        const go = () => tiles.forEach((t, i) => {
          const tm = setTimeout(() => stopsHere.push(playMetric(t.fig, t.m.v, t.vis)), reduced() ? 0 : 120 + i * 140);
          stopsHere.push(() => clearTimeout(tm));
        });
        requestAnimationFrame(go);
      }
    };
    btn.addEventListener("click", () => setOpen(btn.getAttribute("aria-expanded") !== "true"));
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.focus(); } });
    stops.add(() => { stopsHere.forEach((s) => s()); stopsHere = []; });
  });

  /* =========================================================
     pins: compare two entries
     ========================================================= */
  // Two spans, offset: the comparison the tray draws.
  const PIN_SVG = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="1.5" y="4" width="9" height="2.6" rx="1" fill="currentColor"/><rect x="5.5" y="9.4" width="9" height="2.6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  const CMP_TIP = "Choose two entries to compare their dates side by side";
  let pins = [];                        // entry ids, oldest first, at most two
  const pinBtns = new Map();
  const tray = document.createElement("aside");
  tray.className = "cmp";
  tray.setAttribute("aria-label", "Compare two entries");
  tray.hidden = true;
  tray.innerHTML =
    '<div class="cmp-bar"><p class="cmp-status" aria-live="polite"></p><span class="cmp-acts">' +
    '<button type="button" class="cmp-min" aria-expanded="true">Fold</button><button type="button" class="cmp-clear">Clear</button></span></div>' +
    '<div class="cmp-body"><div class="cmp-axis" aria-hidden="true"></div><p class="cmp-verdict"></p><div class="cmp-cols"></div></div>';
  document.body.append(tray);
  // While the tray is up, the page gets bottom room equal to it (html.has-cmp, record.css) so it never covers
  // the last entries or the footer.
  const trayRoom = () => document.documentElement.style.setProperty("--cmp-h", (tray.hidden ? 0 : Math.ceil(tray.getBoundingClientRect().height)) + "px");
  if ("ResizeObserver" in window) { const tro = new ResizeObserver(trayRoom); tro.observe(tray); stops.add(() => tro.disconnect()); }
  else addEventListener("resize", trayRoom);
  const tStatus = tray.querySelector(".cmp-status"), tMin = tray.querySelector(".cmp-min"), tClear = tray.querySelector(".cmp-clear");
  const tBody = tray.querySelector(".cmp-body"), tAxis = tray.querySelector(".cmp-axis"), tVerdict = tray.querySelector(".cmp-verdict"), tCols = tray.querySelector(".cmp-cols");

  const verdict = (A, B) => {
    const [x, y] = A.s <= B.s ? [A, B] : [B, A];
    const s = Math.max(x.s, y.s), e = Math.min(x.e, y.e), ov = e - s + 1;
    const approx = x.approx || y.approx ? " (one of them is dated only by year, so treat the months as approximate)" : "";
    if (ov > 0) {
      if (y.point && !x.point) return `${y.short} fell inside ${x.short}'s run, in ${mname(y.s)}${approx}.`;
      if (x.point && !y.point) return `${x.short} fell inside ${y.short}'s run, in ${mname(x.s)}${approx}.`;
      if (x.s === y.s && x.e === y.e) return `Same span: both ran ${mname(s)} to ${mname(e)}${approx}.`;
      return `Side by side for ${plural(ov, "month")}, ${ov === 1 ? mname(s) : mname(s) + " to " + mname(e)}${approx}.`;
    }
    const gap = y.s - x.e - 1;
    // A one-day event "was in" its month; a run "ended" and "began".
    const ends = `${x.short} ${x.point ? "was in" : "ended"} ${mname(x.e)}, ${y.short} ${y.point ? "was in" : "began"} ${mname(y.s)}`;
    if (gap === 0) return `Back to back: ${ends}${approx}.`;
    return `${plural(gap, "month")} apart: ${ends}${approx}.`;
  };
  const renderTray = () => {
    const P = pins.map(recOf);
    tray.hidden = !P.length;
    document.documentElement.classList.toggle("has-cmp", P.length > 0);
    trayRoom();
    if (!P.length) { tStatus.textContent = ""; return; }
    if (P.length === 1) {
      tStatus.innerHTML = `Comparing <b>${esc(P[0].short)}</b> with… choose <i>Compare</i> on one more entry.`;
      tBody.hidden = true; tMin.hidden = true;
      return;
    }
    tMin.hidden = false;
    tBody.hidden = tMin.getAttribute("aria-expanded") === "false";
    tStatus.innerHTML = `Comparing <b>${esc(P[0].short)}</b> and <b>${esc(P[1].short)}</b>`;
    tVerdict.textContent = verdict(P[0], P[1]);
    // Shared axis: both spans, the overlap shaded.
    const a0 = Math.min(P[0].s, P[1].s), a1 = Math.max(P[0].e, P[1].e) + 1, W = a1 - a0;
    const pct = (m) => (((m - a0) / W) * 100).toFixed(2) + "%";
    const os = Math.max(P[0].s, P[1].s), oe = Math.min(P[0].e, P[1].e) + 1;
    tAxis.innerHTML =
      (oe > os ? `<i class="cmp-ov" style="left:${pct(os)};width:calc(${pct(oe)} - ${pct(os)})"></i>` : "") +
      P.map((r, i) => `<span class="cmp-row"><b class="${r.point ? "is-point" : ""}${r.approx ? " is-approx" : ""}" style="left:${pct(r.s)};width:calc(${pct(r.e + 1)} - ${pct(r.s)})"></b><em class="cmp-tag">${i ? "B" : "A"}</em></span>`).join("") +
      `<span class="cmp-ends"><span>${mname(a0)}</span><span>${mname(a1 - 1)}</span></span>`;
    tCols.innerHTML = P.map((r, i) => {
      const months = r.point ? "one event" : r.approx ? "dated " + r.date : plural(r.e - r.s + 1, "month") + (r.open ? ", running" : "");
      return `<div class="cmp-col"><p class="label"><em class="cmp-tag">${i ? "B" : "A"}</em> ${esc(r.date)}</p><p class="cmp-role">${esc(r.role)}</p><p class="cmp-org">${esc(r.org)}</p>` +
        `<dl><div><dt class="label">Kind</dt><dd>${esc(r.cat)}</dd></div><div><dt class="label">Span</dt><dd>${esc(months)}</dd></div>` +
        (r.figV ? `<div><dt class="label">Key figure</dt><dd><b class="figure">${esc(r.figV)}</b> ${esc(r.figL)}</dd></div>` : "") +
        `</dl><a class="cmp-go link-u" href="#${r.id}">Go to the entry <span aria-hidden="true">↑</span></a></div>`;
    }).join("");
  };
  const setPins = (next) => {
    pins = next;
    pinBtns.forEach((b, id) => {
      const on = pins.includes(id);
      b.setAttribute("aria-pressed", String(on));
      b.querySelector(".entry-pin-t").textContent = on ? "Comparing" : "Compare";
      recOf(id).li.classList.toggle("is-pinned", on);
    });
    renderTray();
    document.dispatchEvent(new CustomEvent("ak:pins", { detail: { ids: pins.slice() } }));
  };
  REC.forEach((r) => {
    // Compare sits with the entry's other actions, beside "Dates, figures, skills".
    const meta = r.li.querySelector(".entry-acts") || r.li.querySelector(".entry-meta");
    if (!meta) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "entry-pin";
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `Compare: ${r.role}`);
    b.title = CMP_TIP;
    b.dataset.tip = CMP_TIP;
    b.innerHTML = PIN_SVG + '<span class="entry-pin-t" aria-hidden="true">Compare</span>';
    b.addEventListener("click", () => {
      if (pins.includes(r.id)) setPins(pins.filter((x) => x !== r.id));
      else setPins([...pins, r.id].slice(-2));
      if (pins.length === 2) { tMin.setAttribute("aria-expanded", "true"); tMin.textContent = "Fold"; renderTray(); }
    });
    meta.append(b);
    pinBtns.set(r.id, b);
  });
  tClear.addEventListener("click", () => {
    const back = pins[pins.length - 1];
    setPins([]);
    const b = back && pinBtns.get(back);
    if (b) b.focus({ preventScroll: true });
  });
  tMin.addEventListener("click", () => {
    const open = tMin.getAttribute("aria-expanded") !== "true";
    tMin.setAttribute("aria-expanded", String(open));
    tMin.textContent = open ? "Fold" : "Unfold";
    renderTray();
  });
  tray.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && pins.length === 2 && tMin.getAttribute("aria-expanded") === "true") { e.stopPropagation(); tMin.click(); }
  });

  /* =========================================================
     constel: Note 4
     Ring layout on wide screens (entries on an ellipse in date order, skills inside near the entries
     that name them); two columns on narrow ones. Skills can be dragged with a mouse or pen and spring home.
     ========================================================= */
  (() => {
    const blk = document.querySelector(".constel-blk");
    if (!blk) return;
    const box = blk.querySelector(".constel"), svg = blk.querySelector(".constel-lines");
    const starsEl = blk.querySelector(".constel-stars"), skillsEl = blk.querySelector(".constel-skills");
    const looseEl = blk.querySelector(".constel-loose"), looseFoot = blk.querySelector(".constel-foot");
    const readEl = blk.querySelector(".constel-read"), liveEl = blk.querySelector(".constel-live");
    const countEl = blk.querySelector(".constel-count");
    const countN = countEl && countEl.querySelector("b");
    const NS = "http://www.w3.org/2000/svg";
    const linked = SKILLS.filter((sk) => sk.hits.length), loose = SKILLS.filter((sk) => !sk.hits.length);
    if (!loose.length) looseFoot.hidden = true;
    const nLinks = linked.reduce((n, sk) => n + sk.hits.length, 0);
    const restLine = `${linked.length} skills, ${REC.length} entries, ${nLinks} links. Each link is a word from an entry. ${matchMedia("(hover: none)").matches ? "Tap" : "Point at"} a skill or an entry.`;
    if (countEl) countEl.querySelector("span").textContent = String(nLinks);

    const stars = REC.map((r, k) => {
      const a = document.createElement("a");
      a.className = "cs-star";
      a.href = "#" + r.id;
      a.tabIndex = k ? -1 : 0;
      a.innerHTML = `<i aria-hidden="true"></i><span>${esc(r.short)}</span>`;
      a.setAttribute("aria-label", `${r.short}, ${r.date}: go to the entry`);
      starsEl.append(a);
      return { el: a, k, x: 0, y: 0, side: "r" };
    });
    const nodes = SKILLS.map((sk, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cs-skill" + (sk.tool ? " is-tool" : "") + (sk.hits.length ? "" : " is-loose");
      b.textContent = sk.name;
      b.setAttribute("aria-pressed", "false");
      const where = sk.hits.length ? `named in ${sk.hits.length === 1 ? "1 entry" : sk.hits.length + " entries"}` : "not named in an entry";
      b.setAttribute("aria-label", `${sk.name}${sk.scope ? " (" + sk.scope + ")" : ""}: ${where}`);
      b.tabIndex = i ? -1 : 0;
      (sk.hits.length ? skillsEl : looseEl).append(b);
      const n = { sk, el: b, hx: 0, hy: 0, w: 0, h: 0, ox: 0, oy: 0, paths: [] };
      n.sx = mkSpring((x) => { n.ox = x; put(n); }, { k: 170, c: 13, eps: 0.05 });
      n.sy = mkSpring((y) => { n.oy = y; put(n); }, { k: 170, c: 13, eps: 0.05 });
      return n;
    });
    const roving = nodes.map((n) => n.el);

    let W = 0, H = 0, ring = true;
    const mqRing = matchMedia("(min-width: 720px)");
    const put = (n) => {
      if (n.sk.hits.length) n.el.style.transform = `translate(${(n.hx + n.ox - n.w / 2).toFixed(1)}px, ${(n.hy + n.oy - n.h / 2).toFixed(1)}px)`;
      n.paths.forEach((p) => p.draw());
    };
    const curve = (x1, y1, x2, y2) => {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cx = W / 2, cy = H / 2;
      const bx = mx + (cx - mx) * 0.18, by = my + (cy - my) * 0.18;
      return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${bx.toFixed(1)} ${by.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    };

    const layout = () => {
      W = box.clientWidth; H = box.clientHeight;
      if (!W || !H) return;
      ring = mqRing.matches;      // same breakpoint as the CSS height, so nothing jumps
      box.classList.toggle("is-ring", ring);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      nodes.forEach((n) => { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; });
      const L = nodes.filter((n) => n.sk.hits.length);
      if (ring) {
        const cx = W / 2, cy = H / 2, rx = W / 2 - Math.min(150, W * 0.16), ry = H / 2 - 30;
        stars.forEach((s, k) => {
          const ang = Math.PI + (k / REC.length) * Math.PI * 2 + Math.PI / REC.length / 2;
          s.x = cx + Math.cos(ang) * rx; s.y = cy + Math.sin(ang) * ry;
          const c = Math.cos(ang);
          s.side = c < -0.25 ? "l" : c > 0.25 ? "r" : Math.sin(ang) < 0 ? "t" : "b";
        });
        // Skills start at the pull of their entries, then push apart.
        L.forEach((n) => {
          const hs = n.sk.hits;
          const mx = hs.reduce((a, h) => a + stars[h.k].x, 0) / hs.length, my = hs.reduce((a, h) => a + stars[h.k].y, 0) / hs.length;
          n.hx = cx + (mx - cx) * 0.58; n.hy = cy + (my - cy) * 0.58;
        });
        const ix = rx * 0.7, iy = ry * 0.74;
        for (let it = 0; it < 140; it++) {
          for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
            const A = L[i], B = L[j];
            const dx = B.hx - A.hx, dy = B.hy - A.hy;
            const px = (A.w + B.w) / 2 + 10 - Math.abs(dx), py = (A.h + B.h) / 2 + 8 - Math.abs(dy);
            if (px > 0 && py > 0) {
              if (px / (A.w + B.w) < py / (A.h + B.h)) { const s = (dx < 0 ? -1 : 1) * px / 2; A.hx -= s; B.hx += s; }
              else { const s = (dy < 0 ? -1 : 1) * (dy === 0 ? (i % 2 ? 1 : -1) : 1) * py / 2; A.hy -= s; B.hy += s; }
            }
          }
          L.forEach((n) => {
            const ex = (n.hx - cx) / ix, ey = (n.hy - cy) / iy, d = Math.hypot(ex, ey);
            if (d > 1) { n.hx = cx + (n.hx - cx) / d; n.hy = cy + (n.hy - cy) / d; }
            n.hx = clamp(n.hx, n.w / 2 + 4, W - n.w / 2 - 4); n.hy = clamp(n.hy, n.h / 2 + 4, H - n.h / 2 - 4);
          });
        }
      } else {
        // Two columns: entries on the left in date order; skills on the right, ordered by the entries they touch.
        const top = 16, pitchS = (H - top * 2) / Math.max(1, L.length);
        stars.forEach((s, k) => { s.x = 14; s.y = top + ((k + 0.5) / REC.length) * (H - top * 2); s.side = "r"; });
        L.slice().sort((A, B) => {
          const a = A.sk.hits.reduce((n, h) => n + h.k, 0) / A.sk.hits.length, b = B.sk.hits.reduce((n, h) => n + h.k, 0) / B.sk.hits.length;
          return a - b;
        }).forEach((n, i) => { n.hx = W - n.w / 2 - 2; n.hy = top + (i + 0.5) * pitchS; });
      }
      stars.forEach((s) => {
        s.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
        s.el.dataset.side = s.side;
      });
      // Lines, one per link.
      svg.replaceChildren();
      nodes.forEach((n) => (n.paths = []));
      L.forEach((n) => n.sk.hits.forEach((h) => {
        const p = document.createElementNS(NS, "path");
        p.setAttribute("class", "cs-line");
        const s = stars[h.k];
        const draw = () => {
          const x1 = ring ? n.hx + n.ox : n.hx + n.ox - n.w / 2, y1 = n.hy + n.oy;
          p.setAttribute("d", curve(x1, y1, s.x, s.y));
        };
        p.draw = draw; p.skill = n.sk.id; p.k = h.k;
        n.paths.push(p);
        svg.append(p);
      }));
      nodes.forEach(put);
      paint();
    };

    /* ---------- Focus state ---------- */
    let hoverSkill = null, hoverStar = -1, pinned = null;
    const findNode = (id) => nodes.find((n) => n.sk.id === id);
    const sayOf = (sk) => {
      const head = sk.name + (sk.scope ? ` (${sk.scope})` : "");
      if (!sk.hits.length) return `${head}: on the résumé, but no entry mentions it.`;
      return `${head}: named in ${sk.hits.map((h) => `${REC[h.k].short} (“${h.quote}”)`).join("; ")}.`;
    };
    const paint = () => {
      const sk = hoverSkill || (hoverStar < 0 ? pinned : null);
      const on = new Set(), lit = new Set();
      if (sk) { on.add(sk.id); sk.hits.forEach((h) => lit.add(h.k)); }
      if (hoverStar > -1) { lit.add(hoverStar); skillsOf(hoverStar).forEach((s) => on.add(s.id)); }
      const any = on.size > 0 || lit.size > 0;
      box.classList.toggle("has-focus", any);
      nodes.forEach((n) => {
        n.el.classList.toggle("is-on", on.has(n.sk.id));
        n.el.classList.toggle("is-kept", pinned === n.sk);
        n.el.setAttribute("aria-pressed", String(pinned === n.sk));
        n.paths.forEach((p) => p.classList.toggle("is-on", hoverStar > -1 ? p.k === hoverStar : on.has(p.skill)));
      });
      stars.forEach((s) => s.el.classList.toggle("is-on", lit.has(s.k)));
      if (countN) {
        const n = nodes.reduce((a, nd) => a + nd.paths.filter((p) => p.classList.contains("is-on")).length, 0);
        if (countN.textContent !== String(n)) {
          countN.textContent = String(n);
          countEl.classList.toggle("is-lit", n > 0);
          countEl.classList.remove("is-tick"); void countEl.offsetWidth; countEl.classList.add("is-tick");
        }
      }
      if (hoverStar > -1) {
        const r = REC[hoverStar], ss = skillsOf(hoverStar);
        readEl.textContent = ss.length ? `${r.short}, ${r.date}: it mentions ${ss.map((s) => s.name).join(", ")}.` : `${r.short}, ${r.date}: it doesn’t mention any of the listed skills.`;
        lightLedger(null);
        REC.forEach((x, k) => x.li.classList.toggle("is-lit", k === hoverStar));
      } else if (sk) { readEl.textContent = sayOf(sk); lightLedger(sk); }
      else { readEl.textContent = restLine; lightLedger(null); }
    };
    const announce = (sk) => { liveEl.textContent = sk ? sayOf(sk) : "No skill selected."; };
    const keep = (sk) => { pinned = pinned === sk ? null : sk; paint(); announce(pinned); };
    constelPaint = paint;
    constelSelect = (id, o = {}) => {
      const n = findNode(id);
      if (!n) return;
      pinned = n.sk; paint(); announce(pinned);
      if (o.scroll) box.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
      if (o.focus) { roving.forEach((el) => (el.tabIndex = el === n.el ? 0 : -1)); n.el.focus({ preventScroll: true }); }
    };

    /* ---------- Skills: hover, keep, drag (mouse / pen), keys ---------- */
    nodes.forEach((n, i) => {
      const el = n.el;
      let drag = null, moved = false;
      el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { hoverSkill = n.sk; paint(); } });
      el.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !drag) { hoverSkill = null; paint(); } });
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { hoverSkill = n.sk; paint(); } });
      el.addEventListener("blur", () => { hoverSkill = null; paint(); });
      el.addEventListener("pointerdown", (e) => {
        moved = false;
        if (e.pointerType === "touch" || e.button > 0 || !n.sk.hits.length) return;
        drag = { id: e.pointerId, x0: e.clientX - n.ox, y0: e.clientY - n.oy, sx: e.clientX, sy: e.clientY };
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        el.classList.add("is-dragging");
      });
      el.addEventListener("pointermove", (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
        moved = true;
        // Rubber band: the further it goes, the harder it pulls back.
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0, d = Math.hypot(dx, dy) || 1, lim = 140;
        const k = d > lim ? (lim + (d - lim) * 0.35) / d : 1;
        n.sx.set(dx * k, true); n.sy.set(dy * k, true);
      });
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        drag = null;
        el.classList.remove("is-dragging");
        n.sx.set(0); n.sy.set(0);
        if (!el.matches(":hover")) { hoverSkill = null; paint(); }
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      el.addEventListener("click", (e) => { if (moved) { moved = false; e.preventDefault(); return; } keep(n.sk); });
      el.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        let to = -1;
        if (step) to = (i + step + roving.length) % roving.length;
        else if (e.key === "Home") to = 0;
        else if (e.key === "End") to = roving.length - 1;
        else if (e.key === "Escape" && pinned) { e.preventDefault(); keep(pinned); return; }
        if (to < 0) return;
        e.preventDefault();
        roving.forEach((x, j) => (x.tabIndex = j === to ? 0 : -1));
        roving[to].focus();
      });
    });

    /* ---------- Entries ---------- */
    stars.forEach((s, k) => {
      const el = s.el;
      el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { hoverStar = k; paint(); } });
      el.addEventListener("pointerleave", () => { hoverStar = -1; paint(); });
      el.addEventListener("focus", () => { hoverStar = k; paint(); });
      el.addEventListener("blur", () => { hoverStar = -1; paint(); });
      el.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        let to = -1;
        if (step) to = (k + step + stars.length) % stars.length;
        else if (e.key === "Home") to = 0;
        else if (e.key === "End") to = stars.length - 1;
        if (to < 0) return;
        e.preventDefault();
        stars.forEach((x, j) => (x.el.tabIndex = j === to ? 0 : -1));
        stars[to].el.focus();
      });
    });

    /* ---------- Note 2's table rows light the same way ---------- */
    document.querySelectorAll(".skills tbody tr").forEach((tr) => {
      const sk = SKILLS.find((s) => s.tool && s.name === text(tr.querySelector("th")));
      if (!sk) return;
      tr.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { hoverSkill = sk; paint(); } });
      tr.addEventListener("pointerleave", () => { hoverSkill = null; paint(); });
    });

    // Tapping empty space lets go of a kept skill.
    document.addEventListener("pointerdown", (e) => {
      if (!pinned || blk.contains(e.target) || e.target.closest(".em-skill")) return;
      pinned = null; paint();
    });

    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if ("ResizeObserver" in window) {
      let lw = 0;
      const ro = new ResizeObserver(() => { if (box.clientWidth !== lw) { lw = box.clientWidth; layout(); } });
      ro.observe(box);
      stops.add(() => ro.disconnect());
    } else addEventListener("resize", layout);
    addEventListener("pageshow", (e) => { if (e.persisted) layout(); });
  })();

  /* =========================================================
     honors: Note 1 as a shelf of cards that turn over
     Press to turn; with a mouse or finger, a sideways drag turns it by hand (vertical scrolling is left alone).
     ========================================================= */
  (() => {
    const list = document.querySelector(".honors");
    if (!list) return;
    const gpa = text(document.querySelector(".stmt-gpa .figure"));
    const dean = text(document.querySelector(".deans-n"));
    const dining = recOf("r-dining");
    // Each back says only what the page can support: when, where on this page, and a link there.
    // The President Walker Award has nothing beyond its name on the record, so its card does not turn.
    const BACK = [
      { line: `Fall 2024 – Spring 2026, ${dean.replace(" / ", " of ")}. Under Education, beside the ${gpa} GPA.`, href: "#edu-h", go: "See Education" },
      null,
      { line: dining ? `Campus dining, ${dining.date}. In Experience, as ${dining.role}.` : "From Penn State campus dining.", href: "#r-dining", go: "Go to that entry" },
    ];
    list.classList.add("is-shelf");
    [...list.children].forEach((li, i) => {
      const b = BACK[i];
      const name = text(li.querySelector("span"));
      const fig = li.querySelector(".figure");
      if (!b) {
        li.innerHTML = `<div class="hon hon--still"><div class="hon-face hon-plain"><span class="hon-name">${esc(name)}</span>` +
          `<a class="hon-src link-u" href="${esc(AK.RESUME || "assets/docs/Abhay_Kumar_Resume.pdf")}" target="_blank" rel="noopener noreferrer" data-no-curtain>Listed on the résumé <span aria-hidden="true">↗</span><span class="sr-only"> (PDF, opens in a new tab)</span></a></div></div>`;
        return;
      }
      li.innerHTML = "";
      const card = document.createElement("div");
      card.className = "hon";
      card.innerHTML =
        `<button type="button" class="hon-face hon-front" aria-expanded="false" aria-controls="hon-b${i}"><span class="hon-name">${esc(name)}</span>` +
        (fig ? `<span class="figure hon-fig">${esc(text(fig))}</span>` : "") +
        `<span class="hon-turn" aria-hidden="true">Turn over</span><span class="sr-only">: turn over</span></button>` +
        `<div class="hon-face hon-back" id="hon-b${i}" inert><p>${esc(b.line)}</p><span class="hon-acts">` +
        `<a class="link-u" href="${esc(b.href)}"${b.ext ? ' target="_blank" rel="noopener noreferrer" data-no-curtain' : ""}>${esc(b.go)}${b.ext ? ' <span aria-hidden="true">↗</span>' : ""}</a>` +
        `<button type="button" class="hon-back-btn">Turn back</button></span></div>`;
      li.append(card);
      const front = card.querySelector(".hon-front"), back = card.querySelector(".hon-back"), backBtn = card.querySelector(".hon-back-btn");
      let side = 0;   // 0 front, 1 back
      const sp = mkSpring((deg) => {
        card.style.setProperty("--rot", deg.toFixed(2) + "deg");
        const showBack = Math.abs(((deg % 360) + 360) % 360 - 180) < 90;
        card.classList.toggle("show-back", showBack);
      }, { k: 230, c: 17, eps: 0.2 });
      const turn = (to, focus) => {
        side = to;
        // The nearest angle showing that face, so a card that went round once does not unwind.
        sp.set((Math.round((sp.x / 180 - to) / 2) * 2 + to) * 180);
        front.setAttribute("aria-expanded", String(!!to));
        front.inert = !!to; back.inert = !to;
        li.classList.toggle("is-turned", !!to);
        if (focus) (to ? backBtn : front).focus({ preventScroll: true });
      };
      // Sideways drag turns it by hand; on release it settles to the nearer face, helped by the flick.
      let d = null, swallowUntil = 0;
      const swallowed = () => performance.now() < swallowUntil;
      card.addEventListener("pointerdown", (e) => {
        if (e.button > 0 || e.target.closest("a, .hon-back-btn")) return;
        d = { id: e.pointerId, x: e.clientX, y: e.clientY, base: side * 180, live: false, lx: e.clientX, lt: e.timeStamp, v: 0 };
      });
      card.addEventListener("pointermove", (e) => {
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.live) {
          if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { d = null; return; }   // a scroll, not a turn
          if (Math.abs(dx) < 6) return;
          d.live = true;
          try { card.setPointerCapture(e.pointerId); } catch (_) {}
          card.classList.add("is-turning");
        }
        const dt = Math.max(1, e.timeStamp - d.lt);
        d.v = ((e.clientX - d.lx) / dt) * 1000; d.lx = e.clientX; d.lt = e.timeStamp;
        sp.set(d.base + (dx / Math.max(120, card.offsetWidth)) * 180, true);
      });
      const end = (e) => {
        if (!d || e.pointerId !== d.id) return;
        const was = d; d = null;
        card.classList.remove("is-turning");
        if (!was.live) return;
        swallowUntil = performance.now() + 400;
        const proj = sp.x + was.v * 0.12;
        const to = Math.round(proj / 180);
        side = ((to % 2) + 2) % 2;
        // The angle stays continuous (it may have gone all the way round); settle on the nearer face.
        sp.set(to * 180);
        front.setAttribute("aria-expanded", String(!!side));
        front.inert = !!side; back.inert = !side;
        li.classList.toggle("is-turned", !!side);
      };
      card.addEventListener("pointerup", end);
      card.addEventListener("pointercancel", end);
      front.addEventListener("click", (e) => { if (swallowed()) { e.preventDefault(); return; } turn(1, e.detail === 0); });
      backBtn.addEventListener("click", () => { if (!swallowed()) turn(0, true); });
      back.addEventListener("click", (e) => { if (!swallowed() && !e.target.closest("a, button")) turn(0, false); });
      back.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); turn(0, true); } });
    });
  })();

  /* =========================================================
     curl: the résumé sheet's corner lifts toward a nearby pointer, and can be peeled
     ========================================================= */
  (() => {
    const dl = document.querySelector(".rec-dl"), sheet = dl && dl.querySelector(".rdl-sheet");
    if (!sheet) return;
    const btn = dl.querySelector(".btn");
    const REST = 10, NEAR = 30, PEEL = 72;
    let near = 0, peel = null, focus = false, over = false;
    const sp = mkSpring((c) => sheet.style.setProperty("--c", Math.max(0, c).toFixed(1) + "px"), { k: 260, c: 15, from: REST, eps: 0.05 });
    sp.set(REST, true);
    const target = () => (peel ? peel.c : Math.max(REST, focus || over ? NEAR + 8 : 0, near));
    const settle = () => sp.set(target());
    // Proximity: within ~160px of the corner, the corner starts to lift.
    dl.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || peel) return;
      const r = sheet.getBoundingClientRect();
      const d = Math.hypot(e.clientX - r.right, e.clientY - r.bottom);
      near = d < 160 ? REST + (1 - d / 160) * (NEAR - REST) : 0;
      settle();
    });
    dl.addEventListener("pointerleave", () => { near = 0; settle(); });
    sheet.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { over = true; settle(); } });
    sheet.addEventListener("pointerleave", () => { over = false; settle(); });
    if (btn) { btn.addEventListener("pointerenter", () => { over = true; settle(); }); btn.addEventListener("pointerleave", () => { over = false; settle(); }); }
    sheet.addEventListener("focus", () => { focus = true; settle(); });
    sheet.addEventListener("blur", () => { focus = false; settle(); });
    // Peel: press near the corner and drag up-left. A peel that moved is not a click.
    let swallowUntil = 0;
    sheet.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      const r = sheet.getBoundingClientRect();
      if (e.clientX < r.right - r.width * 0.6 || e.clientY < r.bottom - r.height * 0.5) return;
      peel = { id: e.pointerId, x: e.clientX, y: e.clientY, c: sp.x, live: false, type: e.pointerType };
    });
    sheet.addEventListener("pointermove", (e) => {
      if (!peel || e.pointerId !== peel.id) return;
      const dx = peel.x - e.clientX, dy = peel.y - e.clientY;
      if (!peel.live) {
        if (peel.type === "touch" && Math.abs(dy) > Math.abs(dx) && dy < 0) { peel = null; return; }   // scrolling the page down
        if (Math.hypot(dx, dy) < 5) return;
        peel.live = true;
        try { sheet.setPointerCapture(e.pointerId); } catch (_) {}
        sheet.classList.add("is-peeling");
      }
      peel.c = clamp(REST + Math.max(0, (dx + dy) / Math.SQRT2), REST, PEEL);
      sp.set(peel.c, true);
    });
    const end = (e) => {
      if (!peel || e.pointerId !== peel.id) return;
      if (peel.live) swallowUntil = performance.now() + 400;
      peel = null;
      sheet.classList.remove("is-peeling");
      settle();
      sp.kick(-120);
    };
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
    sheet.addEventListener("click", (e) => { if (performance.now() < swallowUntil) e.preventDefault(); });
    sheet.addEventListener("dragstart", (e) => e.preventDefault());
  })();

  /* =========================================================
     edu: the statement's small things answer a touch
       · the "Expected May 2028" stamp presses on a spring and says how far off that is
       · each Dean's List square names its semester (hover, focus or tap)
       · coursework rows sweep an underline (CSS); the GPA can be scrubbed (data-scrub, detail.js)
     ========================================================= */
  (() => {
    const tip = document.createElement("div");
    tip.className = "rec-tip";
    tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = '<b class="rec-tip-v"></b><span class="rec-tip-m"></span>';
    const tipV = tip.firstChild, tipM = tip.lastChild;
    let tipFor = null, tipT = 0;
    const showTip = (el, v, m, ms) => {
      if (!tip.isConnected) document.body.append(tip);
      tipFor = el; tipV.textContent = v; tipM.textContent = m || "";
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = clamp(r.left + r.width / 2 - w / 2, 8, document.documentElement.clientWidth - w - 8).toFixed(0) + "px";
      tip.style.top = (r.top - h - 10 < 8 ? r.bottom + 10 : r.top - h - 10).toFixed(0) + "px";
      tip.classList.add("show");
      clearTimeout(tipT);
      if (ms) tipT = setTimeout(hideTip, ms);
    };
    const hideTip = (el) => { if (el && el !== tipFor) return; clearTimeout(tipT); tipFor = null; tip.classList.remove("show"); };
    addEventListener("scroll", () => hideTip(), { passive: true });
    stops.add(() => hideTip());
    // Hover with a mouse, focus from the keyboard, a tap for a moment.
    const tipOn = (el, read, onPress) => {
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { const t = read(); showTip(el, t[0], t[1]); } });
      el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(el); });
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { const t = read(); showTip(el, t[0], t[1]); } });
      el.addEventListener("blur", () => hideTip(el));
      el.addEventListener("click", () => { const t = read(); showTip(el, t[0], t[1], 2800); if (onPress) onPress(); });
    };

    // The stamp
    const stamp = document.querySelector(".stmt-stamp");
    if (stamp) {
      const END = 2028 * 12 + 4;          // May 2028, as stated
      const away = () => {
        const n = END - NOWM;
        if (n > 1) return `about ${n} months from now`;
        if (n === 1) return "next month";
        if (n === 0) return "this month";
        return "the expected date has passed";
      };
      const sp = mkSpring((x) => stamp.style.setProperty("--press", x.toFixed(4)), { k: 420, c: 14, from: 1, eps: 0.001 });
      const press = () => sp.set(0.88);
      const release = () => { sp.set(1); sp.kick(2.4); };
      stamp.addEventListener("pointerdown", (e) => { if (e.button === 0) press(); });
      ["pointerup", "pointercancel", "pointerleave"].forEach((t) => stamp.addEventListener(t, () => { if (sp.x < 0.999) release(); }));
      stamp.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) press(); });
      stamp.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") release(); });
      stamp.setAttribute("aria-label", `Expected graduation: May 2028, ${away()}`);
      tipOn(stamp, () => ["May 2028", "expected graduation, " + away()]);
    }

    // Dean's List squares
    document.querySelectorAll(".deans .dsq").forEach((b) => {
      tipOn(b, () => [b.textContent.trim(), b.dataset.sem + " · Dean’s List"], () => {
        b.classList.remove("is-tap"); void b.offsetWidth; b.classList.add("is-tap");
      });
    });
  })();

  /* =========================================================
     playhead: entries running at the timeline's playhead get a ring in the ledger
     ========================================================= */
  document.addEventListener("ak:playhead", (ev) => {
    const d = ev.detail || {};
    const ids = new Set(d.engaged ? d.running || [] : []);
    REC.forEach((r) => r.li.classList.toggle("is-playing", ids.has(r.id)));
  });

  AK.record = { REC, SKILLS, run, mkSpring };
})();
