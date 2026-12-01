/* =========================================================
   work-index.js — Selected Work
   - Docked preview card (desktop; beside the hovered row, never over its title or description): the two case rows draw an animated mini chart; the six tool rows
     mount a small, live, interactive sample of the tool (SVG + HTML, built here from the page's own figures)
   - Expandable rows with the same chart / sample (touch, narrow, and keyboard on desktop)
   - Filter chips: a sliding ink pill, rolling counts, hover-to-preview what a chip would keep
   - Exhibit rows answer the pointer (a soft light where it is, an arrow that watches it); the column
     heads sort the table, with the rows gliding to their new places
   - Hero figures link to what they count, and count it out when you arrive
   - Shipped: a rotating 3D ring with flick-and-snap physics, pips, horizontal wheel; snap row on phones
   - "Also on file" cards tilt and catch the light; their tags can be flicked (detail.js, via [data-flick])
   The "sent" chart draws the study's real holdout curves (the instructor's daily results, loaded from assets/data/sentiment.json);
   the "agents" chart is synthetic and labelled illustrative. Tool samples use only figures stated on this
   page or the homepage; anything else is labelled illustrative. Riverbank's odds are computed honestly
   (a Monte Carlo of 3,000 deals with a full seven-card evaluator), in the visitor's browser.
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK) return;
  const { clamp, reduce } = AK;

  /* ---------- Springs: AK.detail's shared loop when it has loaded, an instant fallback until then ----------
     detail.js is injected by site.js and arrives after this file runs, so each spring resolves lazily. */
  const mkSpring = (o = {}) => {
    let real = null, x = o.from || 0, tgt = x;
    const get = () => real || (AK.detail && AK.detail.spring ? (real = AK.detail.spring({ ...o, from: x })) : null);
    return {
      set(t, snap) { tgt = t; const r = get(); if (r) r.set(t, snap); else { x = t; if (o.onFrame) o.onFrame(t, 0); } return this; },
      kick(v) { const r = get(); if (r) r.kick(v); return this; },
      jump(v) { const r = get(); if (r) r.jump(v); else { x = v; if (o.onFrame) o.onFrame(v, 0); } return this; },
      stop() { if (real) real.stop(); },
      get x() { return real ? real.x : x; },
      get target() { return real ? real.target : tgt; },
    };
  };
  const whenDetail = (fn) => { if (AK.detail) fn(AK.detail); else addEventListener("load", () => { if (AK.detail) fn(AK.detail); }, { once: true }); };
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const hoverDev = matchMedia("(hover: hover)").matches;
  const lastPtr = { type: "mouse" };
  addEventListener("pointerdown", (e) => { lastPtr.type = e.pointerType || "mouse"; }, { passive: true, capture: true });
  const buzz = (ms = 4) => { if (lastPtr.type === "touch" && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } };

  /* ---------- Seeded series ---------- */
  const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gaussFrom = (r) => () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

  const SERIES = {
    // Real holdout curves (Jan 2024 – Jan 2026), filled in from sentiment.json below.
    sent: { N: 2, split: null, label: "HOLDOUT · 2024 → 2026", lines: [] },
    agents: (() => {
      const r = mulberry32(77), g = gaussFrom(r);
      const N = 22, target = 0.55, starts = [0.95, 0.2, 0.75, 0.38];
      const cols = ["--accent", "--ink", "--ink-2", "--ink-3"];
      const lines = starts.map((s, j) => {
        const d = []; let p = s;
        for (let i = 0; i < N; i++) { d.push(p); p += (target - p) * (0.18 + 0.05 * j) + g() * 0.025; }
        return { d, c: cols[j], w: 1.5, step: true };
      });
      return { N, split: null, lines };
    })(),
  };

  /* ---------- Mini chart renderer ---------- */
  const fit = (cv) => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };

  const drawMini = (cv, kind, k) => {
    if (!cv || !SERIES[kind]) return;
    const f = fit(cv); if (!f) return;
    const { ctx, w, h } = f;
    const S = SERIES[kind];
    ctx.clearRect(0, 0, w, h);
    if (!S.lines.length) {   // data not loaded (e.g. file://): say so instead of drawing nothing
      ctx.fillStyle = AK.css("--ink-3"); ctx.font = `11px ${AK.css("--mono") || "monospace"}`; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("Holdout: −12.95% vs +47.09% B&H", 10, 10);
      return;
    }
    const pad = { l: 10, r: 10, t: 24, b: 12 };
    const all = S.lines.flatMap((l) => l.d);
    const lo = Math.min(...all), hi = Math.max(...all);
    const X = (i) => pad.l + (i / (S.N - 1)) * (w - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (h - pad.t - pad.b);
    const mono = AK.css("--mono") || "monospace";
    ctx.font = `11px ${mono}`;
    ctx.textBaseline = "top";

    // faint grid
    ctx.strokeStyle = AK.css("--rule"); ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = Math.round(pad.t + (i / 4) * (h - pad.t - pad.b)) + .5; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); }

    if (S.split != null) {
      const sx = Math.round(X(S.split)) + .5;
      ctx.globalAlpha = clamp((k - 0.55) / 0.15);
      ctx.fillStyle = AK.css("--accent-soft"); ctx.fillRect(sx, pad.t - 10, w - pad.r - sx, h - pad.t - pad.b + 10);
      ctx.strokeStyle = AK.css("--ink-3"); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(sx, pad.t - 12); ctx.lineTo(sx, h - pad.b); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = AK.css("--ink-3");
      ctx.textAlign = "right"; ctx.fillText("TRAIN", sx - 5, 6);
      ctx.textAlign = "left"; ctx.fillText("TEST", sx + 5, 6);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = AK.css("--ink-3"); ctx.textAlign = "left"; ctx.fillText(S.label || "ROUNDS →", pad.l, 6);
    }

    const upto = k * (S.N - 1);
    S.lines.forEach((l) => {
      ctx.strokeStyle = AK.css(l.c); ctx.lineWidth = l.w; ctx.lineJoin = "round";
      ctx.beginPath();
      let last = null;
      for (let i = 0; i <= Math.floor(upto); i++) {
        const x = X(i), y = Y(l.d[i]);
        if (i === 0) ctx.moveTo(x, y);
        else if (l.step) { ctx.lineTo(x, Y(l.d[i - 1])); ctx.lineTo(x, y); }
        else ctx.lineTo(x, y);
        last = [x, y];
      }
      const fi = Math.floor(upto), fr = upto - fi;
      if (fr > 0 && fi + 1 < S.N) {
        const x = X(fi + fr), y = l.step ? Y(l.d[fi]) : Y(l.d[fi] + (l.d[fi + 1] - l.d[fi]) * fr);
        ctx.lineTo(x, y); last = [x, y];
      }
      ctx.stroke();
      if (last) { ctx.fillStyle = AK.css(l.c); ctx.beginPath(); ctx.arc(last[0], last[1], 2.2, 0, 7); ctx.fill(); }
    });
  };

  const animate = (cv, kind, dur = 1100) => {
    if (!cv) return;
    if (cv._raf) cancelAnimationFrame(cv._raf);
    if (reduce) { drawMini(cv, kind, 1); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = clamp((t - t0) / dur);
      drawMini(cv, kind, 1 - Math.pow(1 - k, 3));
      if (k < 1) cv._raf = requestAnimationFrame(step);
    };
    cv._raf = requestAnimationFrame(step);
  };

  /* =========================================================
     TOOL SAMPLES
     Each sample is build(body, opt) → { destroy }. opt.floating is true inside the cursor card, where the
     controls are mouse-only duplicates (tabindex -1); the inline panel holds the keyboard-reachable copy.
     Colour roles: --accent answers the visitor, --play marks the visitor makes, --mark static emphasis.
     ========================================================= */
  const NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.append(el);
    return el;
  };
  const hx = (tag, cls, html, parent) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    if (parent) parent.append(el);
    return el;
  };
  const btn = (cls, html, parent, label) => {
    const b = hx("button", cls, html, parent);
    b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const fmtInt = (n) => Math.round(n).toLocaleString("en-US");
  const usd = (n) => "$" + fmtInt(n);
  let uid = 0;

  const SAMPLES = {
    /* ---------- MERIDIAN: one industry, a hundred squares ---------- */
    meridian: {
      cap: "Every US industry, county by county. Here is one of the 970, dentist offices, split by size.",
      note: "Figures from MERIDIAN’s dentist-office screen. Each square is 1% of the offices.", link: "MERIDIAN’s dentist-office screen",
      hint: "Point at a square · tap to switch group",
      build(body, opt) {
        const TOTAL = 135665, SMALL = 73;
        hx("div", "ws-read", `<b class="ws-big">${fmtInt(TOTAL)}</b><span class="ws-sub">dentist offices · 1 of 970 industries</span>`, body);
        const svg = sv("svg", { viewBox: "0 0 272 68", class: "ws-svg ws-waffle", role: "img",
          "aria-label": "One hundred squares, one per 1% of offices: 73 are offices with fewer than 10 employees, 27 have 10 or more." }, body);
        const cells = [];
        for (let i = 0; i < 100; i++) {
          const col = Math.floor(i / 5), row = i % 5;
          const r = sv("rect", { x: (col * 13.6 + 0.6).toFixed(1), y: (row * 13.6 + 0.6).toFixed(1), width: 12, height: 12, rx: 2.4,
            class: "ws-cell " + (i < SMALL ? "is-a" : "is-b"), "data-i": i }, svg);
          r.style.transitionDelay = reduce ? "0s" : (i * 5) + "ms";
          cells.push(r);
        }
        const line = hx("p", "ws-line", "", body);
        if (!opt.floating) line.setAttribute("aria-live", "polite");
        const seg = hx("div", "ws-seg", "", body);
        seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Highlight a group of offices");
        const bA = btn("ws-btn", "Fewer than 10 · 73%", seg), bB = btn("ws-btn", "10 or more · 27%", seg);
        let g = "a";
        const say = () => {
          line.textContent = g === "a"
            ? `73% have fewer than 10 employees: about ${fmtInt(TOTAL * 0.73)} offices.`
            : `27% have 10 or more employees: about ${fmtInt(TOTAL * 0.27)} offices.`;
        };
        const pick = (ng) => {
          g = ng; svg.dataset.g = g;
          bA.setAttribute("aria-pressed", g === "a"); bB.setAttribute("aria-pressed", g === "b");
          say();
        };
        bA.addEventListener("click", () => pick("a"));
        bB.addEventListener("click", () => pick("b"));
        let hot = null;
        const onMove = (e) => {
          const c = e.target.closest && e.target.closest(".ws-cell");
          if (c === hot) return;
          if (hot) hot.classList.remove("is-hot");
          hot = c;
          if (!c) { say(); return; }
          c.classList.add("is-hot");
          const i = +c.dataset.i;
          line.textContent = `Square ${i + 1}: about ${fmtInt(TOTAL / 100)} offices with ${i < SMALL ? "fewer than 10" : "10 or more"} employees.`;
        };
        svg.addEventListener("pointermove", onMove);
        svg.addEventListener("pointerleave", () => { if (hot) hot.classList.remove("is-hot"); hot = null; say(); });
        svg.addEventListener("click", (e) => { const c = e.target.closest && e.target.closest(".ws-cell"); if (c) { pick(+c.dataset.i < SMALL ? "a" : "b"); buzz(); } });
        pick("a");
        const t = requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add("is-in")));
        return { destroy() { cancelAnimationFrame(t); } };
      },
    },

    /* ---------- VERITAS: a page of text, three flags, a 0–100 gauge ---------- */
    veritas: {
      cap: "Reads what managers said against the company’s own numbers, flags the gaps and rolls them into a 0–100 consistency score.",
      note: "Illustrative document and score, not a real filing; the app reads real ones.", link: "the app",
      hint: "Tap a flag to clear it",
      build(body, opt) {
        const FLAGS = [
          { name: "Words vs numbers", line: 2, cost: 24 },
          { name: "Footnote change", line: 5, cost: 11 },
          { name: "Executive pay", line: 8, cost: 8 },
        ];
        const wrap = hx("div", "ws-veritas-grid", "", body);
        const svg = sv("svg", { viewBox: "0 0 272 118", class: "ws-svg", role: "img",
          "aria-label": "An illustrative filing with flagged lines beside a 0 to 100 consistency gauge." }, wrap);
        // the page
        sv("rect", { x: 1, y: 1, width: 150, height: 116, rx: 6, class: "ws-paper" }, svg);
        const W = [118, 132, 104, 126, 92, 128, 120, 84, 112, 70];
        const lines = W.map((w, i) => {
          const y = 12 + i * 10.4;
          const gL = sv("g", { class: "ws-docline" }, svg);
          sv("rect", { x: 8, y: y - 3.4, width: 136, height: 7.6, rx: 2, class: "ws-hl" }, gL);
          sv("rect", { x: 12, y: y - 1.4, width: w, height: 3, rx: 1.5, class: "ws-txt" }, gL);
          return gL;
        });
        const flagEls = FLAGS.map((f, j) => {
          const y = 12 + f.line * 10.4;
          lines[f.line].classList.add("is-flag");
          const fl = sv("g", { class: "ws-flag", transform: `translate(141 ${y - 5})` }, svg);
          sv("path", { d: "M0 0 V10 M0 0 H7 L5 2.5 L7 5 H0", class: "ws-flagpath" }, fl);
          fl.dataset.j = j;
          return fl;
        });
        // the gauge
        const cx = 214, cy = 82, R = 44;
        const arcD = `M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`;
        sv("path", { d: arcD, class: "ws-gauge-bg", pathLength: 100 }, svg);
        const val = sv("path", { d: arcD, class: "ws-gauge-v", pathLength: 100 }, svg);
        for (let t = 0; t <= 100; t += 25) {
          const a = Math.PI * (1 - t / 100);
          sv("line", { x1: (cx + Math.cos(a) * (R - 9)).toFixed(1), y1: (cy - Math.sin(a) * (R - 9)).toFixed(1), x2: (cx + Math.cos(a) * (R - 5)).toFixed(1), y2: (cy - Math.sin(a) * (R - 5)).toFixed(1), class: "ws-tick" }, svg);
        }
        const needle = sv("g", { class: "ws-needle" }, svg);
        sv("line", { x1: cx, y1: cy, x2: cx, y2: cy - R + 12 }, needle);
        sv("circle", { cx, cy, r: 3.2 }, needle);
        const num = sv("text", { x: cx, y: cy + 20, class: "ws-gauge-n", "text-anchor": "middle" }, svg);
        const lab = sv("text", { x: cx, y: cy + 31, class: "ws-gauge-l", "text-anchor": "middle" }, svg);
        lab.textContent = "CONSISTENCY";
        sv("text", { x: cx - R, y: cy + 11, class: "ws-gauge-l", "text-anchor": "middle" }, svg).textContent = "0";
        sv("text", { x: cx + R, y: cy + 11, class: "ws-gauge-l", "text-anchor": "middle" }, svg).textContent = "100";

        const chips = hx("div", "ws-seg ws-seg-wrap", "", body);
        chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Flags on this illustrative filing");
        const on = FLAGS.map(() => true);
        const line = hx("p", "ws-line", "", body);
        if (!opt.floating) line.setAttribute("aria-live", "polite");
        const score = () => 100 - FLAGS.reduce((s, f, j) => s + (on[j] ? f.cost : 0), 0);
        const g = mkSpring({ k: 120, c: 13, from: 100, eps: 0.05, onFrame: (v) => {
          const s = clamp(v, 0, 100);
          val.setAttribute("stroke-dasharray", `${s.toFixed(2)} 100`);
          needle.setAttribute("transform", `rotate(${(-90 + 180 * s / 100).toFixed(2)} ${cx} ${cy})`);
          num.textContent = Math.round(s);
        } });
        const bs = FLAGS.map((f, j) => {
          const b = btn("ws-btn ws-flagbtn", `<span class="ws-dot" aria-hidden="true"></span>${f.name}`, chips);
          b.addEventListener("click", () => { on[j] = !on[j]; sync(); buzz(); });
          b.addEventListener("pointerenter", () => lines[f.line].classList.add("is-hot"));
          b.addEventListener("pointerleave", () => lines[f.line].classList.remove("is-hot"));
          b.addEventListener("focus", () => lines[f.line].classList.add("is-hot"));
          b.addEventListener("blur", () => lines[f.line].classList.remove("is-hot"));
          return b;
        });
        flagEls.forEach((fl) => fl.addEventListener("click", () => { const j = +fl.dataset.j; on[j] = !on[j]; sync(); buzz(); }));
        const sync = () => {
          FLAGS.forEach((f, j) => {
            bs[j].setAttribute("aria-pressed", on[j]);
            bs[j].setAttribute("aria-label", `${f.name}: ${on[j] ? "flagged, tap to clear" : "cleared, tap to flag again"}`);
            lines[f.line].classList.toggle("is-cleared", !on[j]);
            flagEls[j].classList.toggle("is-cleared", !on[j]);
          });
          const n = on.filter(Boolean).length, s = score();
          line.textContent = n ? `${n} flag${n > 1 ? "s" : ""} open: illustrative score ${s} of 100.` : "No flags open: words and numbers agree. Score 100.";
          g.set(s);
        };
        g.set(100, true);
        const t = setTimeout(sync, reduce ? 0 : 160);
        return { destroy() { clearTimeout(t); g.stop(); } };
      },
    },

    /* ---------- Tie-Out: a waterfall from the quick estimate to what holds up ---------- */
    tieout: {
      cap: "Demo merger: a $32M quick estimate of purchasing savings, of which $6–13M holds up once every dollar is traced to a source row.",
      note: "Demo figures from the tool. Under the hood: vendor matching at 99.6% precision vs 3.3% for a naive baseline.", link: "the tool",
      hint: "Point at a bar · pick the low or high end",
      build(body, opt) {
        const Q = 32, LO = 6, HI = 13, base = 96, px = 2.5;   // $M → px
        const svg = sv("svg", { viewBox: "0 0 272 118", class: "ws-svg ws-tie", role: "img",
          "aria-label": "Waterfall: a $32M quick estimate, $19M to $26M that does not hold up, and $6M to $13M that does." }, body);
        for (let m = 0; m <= 32; m += 8) sv("line", { x1: 0, x2: 272, y1: base - m * px, y2: base - m * px, class: "ws-grid" }, svg);
        const mk = (x, cls) => sv("rect", { x, width: 62, y: base, height: 0, rx: 3, class: "ws-bar " + cls }, svg);
        const b1 = mk(10, "is-q"), b2 = mk(105, "is-gone"), b3s = mk(200, "is-keep"), b3r = mk(200, "is-range");
        const c1 = sv("line", { x1: 72, x2: 105, class: "ws-conn" }, svg), c2 = sv("line", { x1: 167, x2: 200, class: "ws-conn" }, svg);
        const t1 = sv("text", { x: 41, class: "ws-val", "text-anchor": "middle" }, svg);
        const t2 = sv("text", { x: 136, class: "ws-val", "text-anchor": "middle" }, svg);
        const t3 = sv("text", { x: 231, class: "ws-val", "text-anchor": "middle" }, svg);
        [["QUICK EST.", 41], ["DOESN’T HOLD", 136], ["HOLDS UP", 231]].forEach(([s, x]) => { sv("text", { x, y: 111, class: "ws-axis", "text-anchor": "middle" }, svg).textContent = s; });
        const hits = [b1, b2, b3s, b3r];
        const line = hx("p", "ws-line", "", body);
        if (!opt.floating) line.setAttribute("aria-live", "polite");
        const seg = hx("div", "ws-seg", "", body);
        seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Which end of the range");
        const bLo = btn("ws-btn", "Low end · $6M", seg), bHi = btn("ws-btn", "High end · $13M", seg);
        let end = HI, grow = 0;
        const Y = (m) => base - m * px;
        const paint = () => {
          const e = endS.x, k = grow;
          b1.setAttribute("y", Y(Q * k)); b1.setAttribute("height", Q * k * px);
          const top2 = Q, bot2 = Q - (Q - e) * k;
          b2.setAttribute("y", Y(top2) ); b2.setAttribute("height", Math.max(0, (top2 - bot2) * px));
          b3s.setAttribute("y", Y(LO * k)); b3s.setAttribute("height", LO * k * px);
          b3r.setAttribute("y", Y(e * k)); b3r.setAttribute("height", Math.max(0, (e - LO) * k * px));
          c1.setAttribute("y1", Y(Q * k)); c1.setAttribute("y2", Y(Q * k));
          c2.setAttribute("y1", Y(e * k)); c2.setAttribute("y2", Y(e * k));
          t1.setAttribute("y", Y(Q * k) - 5); t1.textContent = "$32M";
          t2.setAttribute("y", Y(Q) - 5); t2.textContent = "−$" + Math.round(Q - e) + "M";
          t3.setAttribute("y", Y(e * k) - 5); t3.textContent = "$" + Math.round(e) + "M";
          [b2, t2, c1].forEach((el) => el.setAttribute("opacity", clamp(k).toFixed(3)));
        };
        const endS = mkSpring({ k: 170, c: 18, from: HI, eps: 0.01, onFrame: paint });
        const growS = mkSpring({ k: 90, c: 15, from: 0, eps: 0.002, onFrame: (v) => { grow = clamp(v, 0, 1.08); paint(); } });
        const say = () => { line.textContent = end === HI ? "High end: $13M of the $32M holds up; $19M doesn’t." : "Low end: $6M of the $32M holds up; $26M doesn’t."; };
        const pick = (v) => { end = v; bLo.setAttribute("aria-pressed", v === LO); bHi.setAttribute("aria-pressed", v === HI); endS.set(v); say(); };
        bLo.addEventListener("click", () => { pick(LO); buzz(); });
        bHi.addEventListener("click", () => { pick(HI); buzz(); });
        const words = { "is-q": "Quick estimate: $32M, the first pass that matches nothing to a source.", "is-gone": "Doesn’t hold up: $19–26M that can’t be traced to a matched vendor row.",
          "is-keep": "Holds up: at least $6M, every dollar traced to a source row.", "is-range": "Holds up: $6–13M depending on the assumptions; the band is the range." };
        hits.forEach((b) => {
          b.addEventListener("pointerenter", () => { hits.forEach((o) => o.classList.toggle("is-dim", o !== b && !(o.classList.contains("is-keep") && b.classList.contains("is-range")) && !(o.classList.contains("is-range") && b.classList.contains("is-keep")))); line.textContent = words[[...b.classList].find((c) => words[c])]; });
          b.addEventListener("pointerleave", () => { hits.forEach((o) => o.classList.remove("is-dim")); say(); });
        });
        pick(HI);
        if (reduce) { grow = 1; paint(); } else { paint(); requestAnimationFrame(() => growS.set(1)); }
        return { destroy() { endS.stop(); growS.stop(); } };
      },
    },

    /* ---------- Lookthrough: a dollar, sixteen cents of it in six companies ---------- */
    lookthrough: {
      cap: "An S&P 500 fund holds 16 cents of each dollar in the six companies building AI’s data centers. Together they have promised $1.7 trillion.",
      note: "Figures from the tool. The dollar amount is simply your balance × 16¢.", link: "the tool",
      hint: "Drag the balance",
      build(body, opt) {
        const SHARE = 0.16;
        const read = hx("div", "ws-read", `<b class="ws-big" data-v></b><span class="ws-sub" data-s></span>`, body);
        const big = read.querySelector("[data-v]"), sub = read.querySelector("[data-s]");
        const svg = sv("svg", { viewBox: "0 0 272 40", class: "ws-svg ws-dollar", role: "img", "aria-label": "One dollar as 100 cents: 16 of them sit in the six companies." }, body);
        const cents = [];
        for (let i = 0; i < 100; i++) cents.push(sv("rect", { x: (i * 2.72).toFixed(2), y: 4, width: 2.1, height: 20, rx: .6, class: "ws-cent" }, svg));
        const tick = sv("line", { y1: 0, y2: 28, class: "ws-centtick" }, svg);
        const tl = sv("text", { y: 38, class: "ws-axis" }, svg);
        sv("text", { x: 272, y: 38, class: "ws-axis", "text-anchor": "end" }, svg).textContent = "$1.00";
        const id = "ws-bal-" + (++uid);
        const field = hx("div", "ws-field", `<label for="${id}" class="label">Your balance</label><input id="${id}" class="cs-range ws-range" type="range" min="1000" max="500000" step="1000" value="50000"><output for="${id}" class="ws-out"></output>`, body);
        const inp = field.querySelector("input"), out = field.querySelector("output");
        hx("p", "ws-line", "The six have promised $1.7 trillion in borrowing and leases, including leases signed but not started.", body);
        const fill = mkSpring({ k: 80, c: 14, from: 0, eps: 0.05, onFrame: (v) => {
          const n = clamp(v, 0, 16.6);
          cents.forEach((c, i) => c.classList.toggle("is-in", i < Math.round(n)));
          const x = Math.min(n, 16) * 2.72 - 0.3;
          tick.setAttribute("x1", x.toFixed(2)); tick.setAttribute("x2", x.toFixed(2));
          tl.setAttribute("x", Math.max(0, x - 1).toFixed(1)); tl.textContent = Math.round(Math.min(n, 16)) + "¢ IN THE SIX";
        } });
        const valS = mkSpring({ k: 220, c: 26, from: 50000 * SHARE, eps: 1, onFrame: (v) => { big.textContent = usd(Math.round(v / 10) * 10); } });
        const upd = (snap) => {
          const b = +inp.value;
          inp.style.setProperty("--fill", ((b - 1000) / (500000 - 1000) * 100).toFixed(2) + "%");
          out.textContent = usd(b);
          sub.textContent = `of a ${usd(b)} S&P 500 fund rides on the six`;
          valS.set(b * SHARE, snap);
          inp.setAttribute("aria-valuetext", `${usd(b)}: about ${usd(b * SHARE)} in the six companies`);
        };
        inp.addEventListener("input", () => upd(false));
        upd(true);
        if (reduce) fill.set(16, true); else requestAnimationFrame(() => fill.set(16));
        return { destroy() { fill.stop(); valS.stop(); } };
      },
    },

    /* ---------- Riverbank: two cards and an honest chance to win ---------- */
    riverbank: {
      cap: "Two cards and your chance to win, counted over 3,000 simulated deals against random hands.",
      note: "Computed here, in your browser, with a full hand evaluator. The real tool also reads the betting and says fold, call or raise.", link: "The real tool",
      hint: "Deal a new hand · change the table",
      build(body, opt) {
        const N = 3000;
        const top = hx("div", "ws-rb", "", body);
        const hand = hx("div", "ws-hand", "", top);
        const cardEls = [hx("span", "ws-card", "", hand), hx("span", "ws-card", "", hand)];
        const odds = hx("div", "ws-odds", `<div class="ws-odds-n"><b data-w>—</b><span class="label">to win</span></div>
          <div class="ws-meter" aria-hidden="true"><i data-mw></i><i data-mt></i></div>
          <span class="ws-odds-s note" data-s></span>`, top);
        const wEl = odds.querySelector("[data-w]"), mw = odds.querySelector("[data-mw]"), mt = odds.querySelector("[data-mt]"), sEl = odds.querySelector("[data-s]");
        const line = hx("p", "ws-line", "", body);
        if (!opt.floating) line.setAttribute("aria-live", "polite");
        const ctl = hx("div", "ws-seg", "", body);
        const deal = btn("ws-btn ws-btn-main", "Deal a new hand", ctl);
        const opp = hx("div", "ws-seg ws-seg-tight", "", ctl);
        opp.setAttribute("role", "group"); opp.setAttribute("aria-label", "Number of opponents");
        const ob = [1, 2, 3].map((k) => { const b = btn("ws-btn", "vs " + k, opp, `Against ${k} opponent${k > 1 ? "s" : ""}`); b.addEventListener("click", () => { nOpp = k; syncOpp(); run(); buzz(); }); return b; });
        let nOpp = 1, heroC = null, job = 0, gen = 0;
        const syncOpp = () => ob.forEach((b, i) => b.setAttribute("aria-pressed", i + 1 === nOpp));
        const wS = mkSpring({ k: 140, c: 18, from: 0, eps: 0.0005, onFrame: (v) => { mw.style.width = (clamp(v) * 100).toFixed(2) + "%"; } });
        const tS = mkSpring({ k: 140, c: 18, from: 0, eps: 0.0005, onFrame: (v) => { mt.style.width = (clamp(v) * 100).toFixed(2) + "%"; } });
        const RANKS = "23456789TJQKA", SUITS = ["♠", "♥", "♦", "♣"], SUITN = ["spades", "hearts", "diamonds", "clubs"], RANKN = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "jack", "queen", "king", "ace"];
        const showCard = (el, c, i) => {
          const r = c >> 2, s = c & 3;
          el.innerHTML = `<span class="r">${RANKS[r] === "T" ? "10" : RANKS[r]}</span><span class="s">${SUITS[s]}</span>`;
          el.classList.toggle("is-red", s === 1 || s === 2);
          el.setAttribute("aria-label", `${RANKN[r]} of ${SUITN[s]}`);
          el.setAttribute("role", "img");
          if (!reduce) { el.classList.remove("is-flip"); void el.offsetWidth; el.style.animationDelay = (i * 70) + "ms"; el.classList.add("is-flip"); }
        };
        const run = () => {
          const my = ++gen;
          cancelAnimationFrame(job);
          let win = 0, tie = 0, done = 0;
          const rest = []; for (let c = 0; c < 52; c++) if (c !== heroC[0] && c !== heroC[1]) rest.push(c);
          const need = 5 + 2 * nOpp, seven = new Int8Array(7);
          const chunk = (count) => {
            for (let d = 0; d < count; d++) {
              for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); const t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
              for (let i = 0; i < 5; i++) seven[i] = rest[i];
              seven[5] = heroC[0]; seven[6] = heroC[1];
              const me = ev7(seven);
              let best = -1, ties = 0;
              for (let o = 0; o < nOpp; o++) {
                seven[5] = rest[5 + 2 * o]; seven[6] = rest[6 + 2 * o];
                const v = ev7(seven);
                if (v > best) { best = v; ties = 0; }
                if (v === best) ties++;
              }
              if (me > best) win++; else if (me === best) tie++;
              done++;
            }
          };
          const paintOdds = (final) => {
            const pw = win / done, pt = tie / done;
            wEl.textContent = (pw * 100).toFixed(1) + "%";
            wS.set(pw); tS.set(pt);
            const moe = 1.96 * Math.sqrt(pw * (1 - pw) / done) * 100;
            sEl.textContent = `Tie ${(pt * 100).toFixed(1)}% · ${fmtInt(done)} deals · ±${moe.toFixed(1)} pts`;
            if (final) line.textContent = `${hName()}: wins ${(pw * 100).toFixed(1)}% against ${nOpp} random hand${nOpp > 1 ? "s" : ""} (95% margin ±${moe.toFixed(1)} points).`;
          };
          if (reduce) { chunk(N); paintOdds(true); return; }
          line.textContent = "Dealing…";
          const step = () => {
            if (my !== gen) return;
            chunk(Math.min(250, N - done));
            paintOdds(done >= N);
            if (done < N) job = requestAnimationFrame(step);
          };
          job = requestAnimationFrame(step);
        };
        const hName = () => {
          const [a, b] = heroC, ra = a >> 2, rb = b >> 2;
          const hi = Math.max(ra, rb), lo = Math.min(ra, rb), R = (r) => (RANKS[r] === "T" ? "10" : RANKS[r]);
          return ra === rb ? `Pair of ${R(hi)}s` : `${R(hi)}-${R(lo)} ${(a & 3) === (b & 3) ? "suited" : "offsuit"}`;
        };
        const newHand = () => {
          const a = Math.floor(Math.random() * 52); let b; do { b = Math.floor(Math.random() * 52); } while (b === a);
          heroC = [a, b];
          showCard(cardEls[0], a, 0); showCard(cardEls[1], b, 1);
          run();
        };
        deal.addEventListener("click", () => { newHand(); buzz(); });
        hand.addEventListener("click", () => { newHand(); buzz(); });
        hand.setAttribute("title", "Deal a new hand");
        syncOpp(); newHand();
        return { destroy() { gen++; cancelAnimationFrame(job); wS.stop(); tS.stop(); } };
      },
    },

    /* ---------- Flight Deck: an annunciator panel and an attitude indicator ---------- */
    flightdeck: {
      cap: "Aircraft electrical, hydraulic, fuel and engine systems in the browser. Fail one and the panel answers.",
      note: "Illustrative panel, not a specific aircraft. The simulator has six aircraft, with checkrides.", link: "The simulator",
      hint: "Fail a system · press the caution · tilt the horizon",
      build(body, opt) {
        const grid = hx("div", "ws-fd", "", body);
        const svg = sv("svg", { viewBox: "-50 -50 100 100", class: "ws-svg ws-ai", role: "img", "aria-label": "Attitude indicator. Point at it, or drag across it, to bank the wings." }, grid);
        const cid = "ws-ai-clip-" + (++uid);
        const defs = sv("defs", null, svg);
        sv("circle", { cx: 0, cy: 0, r: 44 }, sv("clipPath", { id: cid }, defs));
        const clipG = sv("g", { "clip-path": `url(#${cid})` }, svg);
        const horizon = sv("g", null, clipG);
        sv("rect", { x: -120, y: -120, width: 240, height: 120, class: "ws-sky" }, horizon);
        sv("rect", { x: -120, y: 0, width: 240, height: 120, class: "ws-ground" }, horizon);
        sv("line", { x1: -120, x2: 120, y1: 0, y2: 0, class: "ws-hz" }, horizon);
        [-20, -10, 10, 20].forEach((p) => sv("line", { x1: -(Math.abs(p) === 10 ? 8 : 14), x2: Math.abs(p) === 10 ? 8 : 14, y1: p, y2: p, class: "ws-pitch" }, horizon));
        sv("circle", { cx: 0, cy: 0, r: 44, class: "ws-ring" }, svg);
        sv("path", { d: "M-26 2 H-9 L-4 7 M26 2 H9 L4 7", class: "ws-plane" }, svg);
        sv("circle", { cx: 0, cy: 2, r: 1.8, class: "ws-plane-dot" }, svg);
        sv("path", { d: "M0 -44 L-3 -38 H3 Z", class: "ws-plane-dot" }, svg);
        const right = hx("div", "ws-fd-panel", "", grid);
        const mc = btn("ws-mc", "<span>Master</span><span>caution</span>", right, "Master caution");
        const sysWrap = hx("div", "ws-sys", "", right);
        sysWrap.setAttribute("role", "group"); sysWrap.setAttribute("aria-label", "Systems: press one to fail it, press again to restore it");
        const SYS = [["ELEC", "electrical"], ["HYD", "hydraulic"], ["FUEL", "fuel"], ["ENG", "engine"]];
        const failed = new Set();
        let caution = "off";   // off | flash | steady
        const line = hx("p", "ws-line", "", body);
        if (!opt.floating) line.setAttribute("aria-live", "polite");
        const sb = SYS.map(([k, name]) => {
          const b = btn("ws-ann", `<span class="k">${k}</span><span class="st">NORM</span>`, sysWrap);
          b.addEventListener("click", () => { if (failed.has(k)) failed.delete(k); else { failed.add(k); caution = "flash"; } sync(); buzz(failed.has(k) ? 12 : 4); });
          b._k = k; b._n = name;
          return b;
        });
        mc.addEventListener("click", () => { if (caution === "flash") { caution = "steady"; sync(); buzz(); } });
        const sync = () => {
          if (!failed.size) caution = "off";
          sb.forEach((b) => {
            const f = failed.has(b._k);
            b.setAttribute("aria-pressed", f);
            b.classList.toggle("is-fail", f);
            b.querySelector(".st").textContent = f ? "FAULT" : "NORM";
            b.setAttribute("aria-label", `${b._n} system: ${f ? "fault, press to restore" : "normal, press to fail"}`);
          });
          mc.dataset.state = caution;
          mc.setAttribute("aria-label", caution === "flash" ? "Master caution, flashing: press to acknowledge" : caution === "steady" ? "Master caution, acknowledged" : "Master caution, off");
          const names = SYS.filter(([k]) => failed.has(k)).map(([, n]) => n);
          line.textContent = !names.length ? "All systems normal." :
            `${names.join(", ").replace(/^./, (c) => c.toUpperCase())} fault${names.length > 1 ? "s" : ""}. ${caution === "flash" ? "Master caution: press it to acknowledge." : "Caution acknowledged."}`;
        };
        // attitude: bank + pitch on springs, from the pointer over the sample
        let bank = 0, pitch = 0;
        const paint = () => horizon.setAttribute("transform", `rotate(${(-bank).toFixed(2)}) translate(0 ${pitch.toFixed(2)})`);
        const bS = mkSpring({ k: 60, c: 9, from: 0, eps: 0.02, onFrame: (v) => { bank = v; paint(); } });
        const pS = mkSpring({ k: 60, c: 10, from: 0, eps: 0.02, onFrame: (v) => { pitch = v; paint(); } });
        const onMove = (e) => {
          const r = svg.getBoundingClientRect();
          if (e.pointerType !== "mouse" && !drag) return;
          const pxr = clamp((e.clientX - r.left) / r.width, -0.6, 1.6), pyr = clamp((e.clientY - r.top) / r.height, -0.6, 1.6);
          bS.set(clamp((pxr - 0.5) * 50, -35, 35));
          if (e.pointerType === "mouse") pS.set(clamp((pyr - 0.5) * 24, -14, 14));
        };
        let drag = false;
        svg.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") drag = true; });
        const up = () => { drag = false; };
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
        grid.addEventListener("pointermove", onMove);
        grid.addEventListener("pointerleave", () => { bS.set(0); pS.set(0); });
        svg.addEventListener("click", () => { bS.kick(reduce ? 0 : (Math.random() < .5 ? -60 : 60)); });
        sync();
        return { destroy() { bS.stop(); pS.stop(); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); } };
      },
    },
  };

  /* ---------- Seven-card hand evaluator (for Riverbank) ----------
     Returns an integer whose order is the order of poker hands: category << 20, then up to five
     tie-breaking ranks in 4-bit slots. Ranks 0..12 = 2..A; card = rank * 4 + suit. */
  const RC = new Int8Array(13), SC = new Int8Array(4), SM = new Int32Array(4);
  const straightHi = (m) => {
    const x = (m << 1) | ((m >> 12) & 1);   // bit r+1 = rank r, bit 0 = ace played low
    for (let hi = 12; hi >= 3; hi--) { const w = 0x1f << (hi - 3); if ((x & w) === w) return hi; }
    return -1;
  };
  const ev7 = (cs) => {
    RC.fill(0); SC.fill(0); SM.fill(0);
    let all = 0;
    for (let i = 0; i < 7; i++) { const c = cs[i], r = c >> 2, s = c & 3; RC[r]++; SC[s]++; SM[s] |= 1 << r; all |= 1 << r; }
    let fs = -1;
    for (let s = 0; s < 4; s++) if (SC[s] >= 5) fs = s;
    if (fs >= 0) { const sf = straightHi(SM[fs]); if (sf >= 0) return (8 << 20) | (sf << 16); }
    let q = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1, p3 = -1;
    const sg = [];
    for (let r = 12; r >= 0; r--) {
      const n = RC[r];
      if (n === 4) q = r;
      else if (n === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; }
      else if (n === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; else if (p3 < 0) p3 = r; }
      else if (n === 1) sg.push(r);
    }
    if (q >= 0) { let k = -1; for (let r = 12; r >= 0; r--) if (r !== q && RC[r]) { k = r; break; } return (7 << 20) | (q << 16) | (k << 12); }
    if (t1 >= 0 && (t2 >= 0 || p1 >= 0)) return (6 << 20) | (t1 << 16) | (Math.max(t2, p1) << 12);
    if (fs >= 0) {
      let v = 5 << 20, n = 0;
      for (let r = 12; r >= 0 && n < 5; r--) if (SM[fs] & (1 << r)) { v |= r << (16 - 4 * n); n++; }
      return v;
    }
    const st = straightHi(all);
    if (st >= 0) return (4 << 20) | (st << 16);
    if (t1 >= 0) return (3 << 20) | (t1 << 16) | (sg[0] << 12) | (sg[1] << 8);
    if (p2 >= 0) return (2 << 20) | (p1 << 16) | (p2 << 12) | (Math.max(p3, sg.length ? sg[0] : -1) << 8);
    if (p1 >= 0) return (1 << 20) | (p1 << 16) | (sg[0] << 12) | (sg[1] << 8) | (sg[2] << 4);
    return (sg[0] << 16) | (sg[1] << 12) | (sg[2] << 8) | (sg[3] << 4) | sg[4];
  };

  /* ---------- Opening the real tool ---------- */
  const openFromItem = (item, opener) => {
    const t = AK.TOOLS && AK.TOOLS.find((x) => x.name === item.dataset.liveName);
    if (t && AK.openTool) return AK.openTool(t, opener);
    if (AK.openLive) return AK.openLive({ title: item.dataset.liveName, url: item.dataset.live, openUrl: item.dataset.liveOpen || item.dataset.live,
      note: item.dataset.liveNote || item.dataset.liveKind === "streamlit", opener });
    window.open(item.dataset.liveOpen || item.dataset.live, "_blank", "noopener");
  };

  /* A sample's note names its source; that phrase links to the tool itself (AK.openTool, via the live dialog). */
  const fillNote = (el, item, S, floating) => {
    el.textContent = "";
    const at = S.link ? S.note.indexOf(S.link) : -1;
    if (at < 0) { el.textContent = S.note; return; }
    el.append(S.note.slice(0, at));
    const a = hx("a", "link-u ws-note-a", "", el);
    a.textContent = S.link;
    a.href = item.dataset.liveOpen || item.dataset.live;
    a.target = "_blank"; a.rel = "noopener";
    a.dataset.noCurtain = "";
    a.setAttribute("aria-haspopup", "dialog");
    if (floating) a.tabIndex = -1;
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      openFromItem(item, floating ? item.querySelector(".wi-row") : a);
    });
    el.append(S.note.slice(at + S.link.length));
  };

  /* Mount a sample (body + footer with its hint and "Try it live") into a host. */
  const mountSample = (item, host, floating) => {
    const key = item.dataset.sample, S = SAMPLES[key];
    if (!S) return null;
    host.innerHTML = "";
    host.className = (host.dataset.base || "") + ` ws ws-${key}`;
    const body = hx("div", "ws-body", "", host);
    const foot = hx("div", "ws-foot", "", host);
    // Touch screens have nothing to point with: drop a leading "Point at …" clause from the hint.
    const hint = hoverDev ? S.hint : S.hint.replace(/^Point at [^·]*·\s*/, "").replace(/^./, (c) => c.toUpperCase());
    hx("span", "ws-hint", hint, foot);
    const tb = btn("ws-try", `<span class="wi-try-dot" aria-hidden="true"></span>Try it live <span aria-hidden="true">↗</span>`, foot, `Try ${item.dataset.liveName} live`);
    tb.setAttribute("aria-haspopup", "dialog");
    tb.addEventListener("click", () => openFromItem(item, floating ? item.querySelector(".wi-row") : tb));
    let inst = null;
    try { inst = S.build(body, { floating }); } catch (e) { console.error(e); }
    if (floating) host.querySelectorAll("button, input, a").forEach((el) => { el.tabIndex = -1; });
    return { destroy() { try { if (inst) inst.destroy(); } catch (e) {} host.innerHTML = ""; } };
  };

  /* =========================================================
     FLOATING PREVIEW (fine pointer, wide screens)
     Case rows: the card follows the cursor and draws a chart. Tool rows: the same card, holding a sample.
     To let the pointer reach a tool card, the card stops following while the pointer heads toward it,
     waits a moment after the pointer leaves the row, and stays while the pointer is inside it.
     ========================================================= */
  const preview = document.getElementById("wi-preview");
  const pCanvas = preview && preview.querySelector("canvas");
  const pTool = preview && preview.querySelector('[data-p="tool"]');
  const pCard = preview && preview.querySelector(".wi-preview-card");
  const pKind = preview && preview.querySelector('[data-p="kind"]');
  const list = document.getElementById("wi-list");
  const cue = document.getElementById("wi-cue");
  const dropCue = () => { if (cue && !cue.classList.contains("is-gone")) { cue.classList.add("is-gone"); setTimeout(() => cue.remove(), 600); } };
  // Narrow window with a mouse: the summary toggle shouldn't say "Tap".
  if (hoverDev) document.querySelectorAll(".wi-toggle").forEach((b) => { if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.nodeValue = "Show summary "; });
  let current = null, tx = 0, ty = 0, x = 0, y = 0, running = false, held = false, grace = 0, killT = 0, pInst = null, pInstFor = null;
  let lmx = 0, lmy = 0, aimUntil = 0, heldScroll = 0;
  const kindOf = (item) => (item.dataset.preview ? "chart" : item.dataset.sample ? "tool" : null);

  /* Docking: the card never covers the hovered row's number, title or description, nor a tool row's "Try a sample here" pill.
     It sits in the strip to the right of the title column (over Type / Year, or in the page margin when that is wide enough),
     level with the row. If that would put it on the pill, it moves above the pill, else below it, else to the pill's left
     (when that still clears the title column). On a window too short for any of those, the card goes compact: its caption
     and note drop out and the sample is capped to the room on the larger side, so it still never lies on the pill.
     With no room on the right at all, the card goes below the row (or above it), with the same compact fallback. */
  const headH = () => parseFloat(AK.css("--header-h")) || 64;
  let fullH = 0;   // the card's natural height (measured with the compact mode off), so the choice never flips frame to frame
  const setCompact = (room) => {
    const on = room != null;
    if (on) preview.style.setProperty("--p-max", Math.max(160, Math.floor(room)) + "px");
    if (preview.classList.contains("is-compact") !== on) preview.classList.toggle("is-compact", on);
  };
  const measureFull = () => {
    const was = preview.classList.contains("is-compact");
    if (was) preview.classList.remove("is-compact");
    fullH = preview.offsetHeight || 240;
    if (was) preview.classList.add("is-compact");
  };
  const place = () => {
    if (!current) return [x, y];
    const pw = preview.offsetWidth || 300;
    if (!fullH) measureFull();
    const ph = fullH;
    const minY = headH() + 8, maxY = innerHeight - ph - 12;
    const row = current.querySelector(".wi-row");
    const rr = row.getBoundingClientRect();
    const ttl = row.querySelector(".ttl");
    const tl = rr.left + ttl.offsetLeft;   // layout box (offsetParent is the row), without the hover nudge
    const colR = tl + ttl.offsetWidth + 10;   // right edge of the title column, plus its 10px hover nudge
    const minX = colR + 12;
    let nx = null;
    if (innerWidth - 12 - pw >= rr.right + 16 && rr.right + 16 >= minX) nx = rr.right + 16;   // a real page margin
    else if (Math.max(minX, rr.right - pw) + pw <= innerWidth - 8) nx = Math.max(minX, rr.right - pw);
    const tg = current.querySelector(".wi-toggle-tool");
    const pr = tg && tg.offsetParent ? tg.getBoundingClientRect() : null;
    // compact fallback: cap the card to the larger free band above or below [top, bottom], and sit in it
    const squeeze = (top, bottom) => {
      const upRoom = top - 8 - minY, downRoom = innerHeight - 12 - (bottom + 8);
      const room = Math.max(upRoom, downRoom);
      setCompact(room);
      const h = Math.min(preview.offsetHeight || room, room);
      return upRoom >= downRoom ? top - 8 - h : bottom + 8;
    };
    if (nx != null) {
      let ny = rr.top;
      if (pr && pr.right > nx - 8 && pr.left < nx + pw + 8 && ny < pr.bottom + 8 && ny + ph > pr.top - 8) {
        const above = pr.top - 8 - ph, below = pr.bottom + 8, leftX = pr.left - 8 - pw;
        if (above >= minY) { setCompact(null); ny = above; }
        else if (below <= maxY) { setCompact(null); ny = below; }
        else if (leftX >= minX) { setCompact(null); nx = leftX; ny = Math.min(Math.max(rr.top, minY), Math.max(minY, maxY)); }
        else ny = squeeze(pr.top, pr.bottom);
      } else { setCompact(null); ny = Math.min(Math.max(ny, minY), Math.max(minY, maxY)); }
      return [nx, ny];
    }
    // No room on the right: under the row (past its pill), else above it, else compact in the larger band.
    const bottom = Math.max(rr.bottom, pr ? pr.bottom : 0);
    nx = Math.min(Math.max(8, tl), innerWidth - pw - 8);
    if (bottom + 8 <= maxY) { setCompact(null); return [nx, bottom + 8]; }
    if (rr.top - 8 - ph >= minY) { setCompact(null); return [nx, rr.top - 8 - ph]; }
    return [nx, squeeze(rr.top, bottom)];
  };
  const follow = () => {
    const [nx, ny] = place();
    x += (nx - x) * (reduce ? 1 : 0.16); y += (ny - y) * (reduce ? 1 : 0.16);
    preview.style.setProperty("--x", x.toFixed(1) + "px");
    preview.style.setProperty("--y", y.toFixed(1) + "px");
    if (current || Math.abs(nx - x) > .5) requestAnimationFrame(follow); else running = false;
  };
  const markRow = (item) => {
    document.querySelectorAll(".wi-item.is-previewing").forEach((i) => { if (i !== item) i.classList.remove("is-previewing"); });
    if (item) item.classList.add("is-previewing");
    if (list) list.classList.toggle("is-holding", !!item && held);
  };
  const hideNow = () => {
    clearTimeout(grace);
    current = null; held = false;
    preview.classList.remove("is-on", "is-held");
    markRow(null);
    clearTimeout(killT);
    killT = setTimeout(() => { if (!current && pInst) { pInst.destroy(); pInst = null; pInstFor = null; } }, 420);
  };

  if (preview && pCanvas && pTool) {
    pTool.dataset.base = "wi-preview-tool";
    const canFloat = () => fine.matches && innerWidth > 860;
    const show = (item, e) => {
      if (!canFloat() || item.classList.contains("is-inline") || item.classList.contains("is-out")) return;
      clearTimeout(grace);
      const row = item.querySelector(".wi-row");
      const first = !current;
      if (e && e.clientX != null) { tx = e.clientX; ty = e.clientY; }
      else { const r = row.getBoundingClientRect(); tx = r.left + r.width * .55; ty = r.top + 10; }
      if (current !== item) {
        const kind = kindOf(item);
        current = item; held = false;
        preview.dataset.kind = kind;
        preview.querySelector('[data-p="num"]').textContent = row.querySelector(".num").textContent;
        const pNote = preview.querySelector('[data-p="note"]');
        if (kind === "tool") {
          const S = SAMPLES[item.dataset.sample];
          preview.querySelector('[data-p="cap"]').textContent = S.cap;
          fillNote(pNote, item, S, true);
          if (pKind) pKind.textContent = "Sample · " + item.dataset.liveName;
          clearTimeout(killT);
          if (pInstFor !== item) { if (pInst) pInst.destroy(); pInst = mountSample(item, pTool, true); pInstFor = item; }
        } else {
          preview.querySelector('[data-p="cap"]').textContent = item.dataset.cap;
          if (item.dataset.note != null) pNote.textContent = item.dataset.note;
          if (pKind) pKind.textContent = "Preview";
          requestAnimationFrame(() => animate(pCanvas, item.dataset.preview));
        }
        preview.classList.remove("is-held");
        preview.classList.add("is-on");
        fullH = 0;   // new content: measure its natural height afresh (and again once the width change and sample build settle)
        clearTimeout(preview._mt); preview._mt = setTimeout(() => { fullH = 0; }, 400);
        markRow(item);
        dropCue();
        if (first || kind === "tool") { const [nx, ny] = place(); if (first) { x = nx; y = ny; } }
      }
      if (!running) { running = true; requestAnimationFrame(follow); }
    };
    // Heading for the card? Then hold still so it can be reached.
    const aiming = (e) => {
      const now = performance.now();
      const mx = e.clientX - lmx, my = e.clientY - lmy; lmx = e.clientX; lmy = e.clientY;
      if (now < aimUntil) return true;
      const r = pCard.getBoundingClientRect();
      const nx = clamp(e.clientX, r.left, r.right), ny = clamp(e.clientY, r.top, r.bottom);
      const toX = nx - e.clientX, toY = ny - e.clientY, d = Math.hypot(toX, toY), m = Math.hypot(mx, my);
      if (d < 150 && m > 1.5 && (mx * toX + my * toY) > 0.55 * m * d) { aimUntil = now + 240; return true; }
      return false;
    };
    document.querySelectorAll(".wi-item").forEach((item) => {
      if (!kindOf(item)) return;
      const row = item.querySelector(".wi-row");
      const tool = kindOf(item) === "tool";
      row.addEventListener("mouseenter", (e) => { lmx = e.clientX; lmy = e.clientY; aimUntil = 0; show(item, e); });
      row.addEventListener("mousemove", (e) => {
        if (current === item && tool && preview.classList.contains("is-on") && aiming(e)) return;
        tx = e.clientX; ty = e.clientY;
        if (current !== item) show(item, e);
      });
      row.addEventListener("mouseleave", () => {
        if (current !== item) return;
        if (tool && !held) { clearTimeout(grace); grace = setTimeout(hideNow, 420); }
        else if (!held) hideNow();
      });
      row.addEventListener("focus", () => show(item));
      row.addEventListener("blur", () => { if (current === item && !held) hideNow(); });
    });
    pCard.addEventListener("pointerenter", () => {
      if (!current || kindOf(current) !== "tool") return;
      clearTimeout(grace); held = true; heldScroll = scrollY;
      preview.classList.add("is-held"); markRow(current);
    });
    pCard.addEventListener("pointerleave", () => {
      if (!held) return;
      held = false; preview.classList.remove("is-held");
      clearTimeout(grace); grace = setTimeout(hideNow, 280);
    });
    addEventListener("scroll", () => {
      if (!current) return;
      if (!held || Math.abs(scrollY - heldScroll) > 160) hideNow();
    }, { passive: true });
    document.addEventListener("close", () => { if (current) hideNow(); }, true);   // live dialog closed: start clean
    addEventListener("blur", () => { if (current) hideNow(); });
    // Escape puts the floating card away (the live dialog handles its own Escape first).
    addEventListener("keydown", (e) => { if (e.key === "Escape" && current && !document.querySelector("dialog[open]")) hideNow(); });
  }

  /* ---------- Expandable rows: case summaries (touch / narrow) ---------- */
  document.querySelectorAll(".wi-toggle").forEach((b) => {
    const panel = document.getElementById(b.getAttribute("aria-controls"));
    if (!panel) return;
    const txt = b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild : null, showText = txt ? txt.nodeValue : "";
    b.addEventListener("click", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open);
      if (txt) txt.nodeValue = open ? "Hide summary " : showText;   // the label says what a press will do
      panel.classList.toggle("is-open", open);
      const cv = panel.querySelector("canvas[data-mini]");
      if (open && cv) setTimeout(() => animate(cv, cv.dataset.mini, 1300), reduce ? 0 : 180);
    });
  });

  /* ---------- Expandable rows: tool samples (touch / narrow; on desktop, a pill on the row and for keyboards) ---------- */
  document.querySelectorAll(".wi-item[data-sample]").forEach((item) => {
    const S = SAMPLES[item.dataset.sample];
    const inner = item.querySelector(".wi-inner");
    if (!S || !inner) return;
    const id = "wi-ds-" + item.dataset.sample;
    const showT = hoverDev ? "Try a sample here" : "Tap for a sample";
    const tg = btn("wi-toggle wi-toggle-tool", `<span class="wi-tt">${showT}</span><span class="pm" aria-hidden="true">+</span>`, inner);
    const ttEl = tg.querySelector(".wi-tt");
    const labelTg = (open) => { const t = open ? "Hide sample" : showT; ttEl.textContent = t; tg.setAttribute("aria-label", `${t}: ${item.dataset.liveName}`); };   // the name starts with the visible words
    tg.setAttribute("aria-expanded", "false");
    tg.setAttribute("aria-controls", id);
    labelTg(false);
    const panel = hx("div", "wi-detail wi-detail-tool", `<div><div class="wi-detail-in"><div class="wi-sample-host"></div><div class="wi-sample-txt"><p></p><span class="note"></span></div></div></div>`, inner);
    panel.id = id;
    panel.querySelector(".wi-sample-txt p").textContent = S.cap;
    fillNote(panel.querySelector(".wi-sample-txt .note"), item, S, false);
    const host = panel.querySelector(".wi-sample-host");
    host.dataset.base = "wi-sample-host";
    let inst = null, t = 0;
    tg.addEventListener("click", () => {
      const open = tg.getAttribute("aria-expanded") !== "true";
      tg.setAttribute("aria-expanded", open);
      labelTg(open);
      panel.classList.toggle("is-open", open);
      item.classList.toggle("is-inline", open);
      clearTimeout(t);
      if (open) {
        if (current === item) hideNow();
        if (!inst) inst = mountSample(item, host, false);
      } else {
        t = setTimeout(() => { if (inst && tg.getAttribute("aria-expanded") !== "true") { inst.destroy(); inst = null; } }, 600);
      }
    });
  });

  const redrawAll = () => {
    document.querySelectorAll(".wi-detail.is-open canvas[data-mini]").forEach((cv) => drawMini(cv, cv.dataset.mini, 1));
    if (current && pCanvas && current.dataset.preview) drawMini(pCanvas, current.dataset.preview, 1);
  };
  addEventListener("ak:theme", redrawAll);
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(redrawAll, 120); });

  /* =========================================================
     ODOMETER: digits that roll to a new value. The real number stays in the text for screen readers.
     ========================================================= */
  const odometer = (el, value, digits) => {
    const width = digits || String(value).length;
    el.textContent = "";
    el.classList.add("odo");
    const sr = hx("span", "sr-only", String(value), el);
    const vis = hx("span", "odo-v", "", el);
    vis.setAttribute("aria-hidden", "true");
    const cols = [];
    for (let i = 0; i < width; i++) {
      const d = hx("span", "odo-d", "", vis);
      const s = hx("span", "odo-s", "", d);
      for (let k = 0; k <= 9; k++) hx("span", "", String(k), s);
      s.style.transitionDelay = reduce ? "0s" : ((width - 1 - i) * 60) + "ms";
      cols.push({ d, s });
    }
    let now = null;
    const set = (v) => {
      v = Math.max(0, Math.round(v));
      const str = String(v).padStart(width, " ");
      cols.forEach(({ d, s }, i) => {
        const ch = str[i];
        d.classList.toggle("is-blank", ch === " ");
        s.style.transform = `translateY(${-(ch === " " ? 0 : +ch) * 10}%)`;
      });
      sr.textContent = String(v);
      now = v;
      return api;
    };
    const api = { set, get value() { return now; } };
    return set(value);
  };

  /* =========================================================
     FILTERS: a sliding ink pill, rolling counts, hover to preview a chip's result
     ========================================================= */
  const chips = [...document.querySelectorAll(".wi-chip")];
  const items = [...document.querySelectorAll(".wi-item")];
  const emptyMain = document.getElementById("wi-empty-main");
  const fWrap = document.querySelector(".wi-filters");
  // Each card grid is its own FLIP group with its own empty message.
  const groups = [["wi-ship", "wi-empty-ship"], ["wi-also", "wi-empty-also"]].map(([g, e]) => {
    const grid = document.getElementById(g);
    return { grid, cards: grid ? [...grid.querySelectorAll(".wi-card")] : [], empty: document.getElementById(e) };
  }).filter((g) => g.cards.length);
  const has = (el, f) => f === "all" || el.dataset.cat.split(" ").includes(f);
  let filterNow = "all";

  const apply = (f) => {
    filterNow = f;
    if (current) hideNow();
    // Rows collapse in place via grid-template-rows.
    items.forEach((it) => {
      const on = has(it, f);
      it.classList.toggle("is-out", !on);
      it.setAttribute("aria-hidden", on ? "false" : "true");
      it.querySelectorAll("a, button, input").forEach((el) => {
        if (el.closest(".wi-preview")) return;
        if (on) { if (el.dataset.tiWas != null) { if (el.dataset.tiWas) el.setAttribute("tabindex", el.dataset.tiWas); else el.removeAttribute("tabindex"); delete el.dataset.tiWas; } }
        else { if (el.dataset.tiWas == null) el.dataset.tiWas = el.getAttribute("tabindex") || ""; el.setAttribute("tabindex", "-1"); }
      });
    });
    emptyMain.hidden = true;   // every chip has rows; the message stays as a safety net only
    if (items.every((it) => !has(it, f))) emptyMain.hidden = false;

    // Cards: FLIP so the survivors glide into their new slots.
    groups.forEach((g) => {
      const { grid, cards, empty } = g;
      // A quick second press must not let the first press's pending hide land late: cancel it, and let the
      // hide (whenever it runs) work from the filter that is current then.
      clearTimeout(g.t); g.t = 0;
      // Shelf / snap row lay cards out themselves: no FLIP, just show, hide and re-seat.
      if (grid.classList.contains("is-ring") || grid.classList.contains("is-row")) {
        cards.forEach((c) => { c.hidden = !has(c, f); c.classList.remove("is-out"); });
        empty.hidden = true; grid.closest("section").hidden = !cards.some((c) => !c.hidden);
        if (grid._shelf) grid._shelf.refresh();
        return;
      }
      const before = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
      const leaving = cards.filter((c) => !has(c, f) && !c.hidden);
      cards.forEach((c) => { if (has(c, f) && !c.hidden) c.classList.remove("is-out"); });   // was fading out for an earlier press: back in
      const finish = () => {
        g.t = 0;
        const fz = filterNow;
        const entering = cards.filter((c) => has(c, fz) && c.hidden);
        cards.forEach((c) => { if (!has(c, fz)) { c.hidden = true; c.classList.remove("is-out"); } });
        entering.forEach((c) => { c.hidden = false; c.classList.add("is-out"); });
        const shown = cards.filter((c) => !c.hidden);
        empty.hidden = true; grid.closest("section").hidden = shown.length === 0;
        if (!reduce) {
          shown.forEach((c) => {
            const a = before.get(c), b = c.getBoundingClientRect();
            if (!a || entering.includes(c)) return;
            const dx = a.left - b.left, dy = a.top - b.top;
            if (!dx && !dy) return;
            c.style.transition = "none";
            c.style.transform = `translate(${dx}px, ${dy}px)`;
            requestAnimationFrame(() => { c.style.transition = ""; c.style.transform = ""; });
          });
        }
        requestAnimationFrame(() => requestAnimationFrame(() => entering.forEach((c) => c.classList.remove("is-out"))));
      };
      if (reduce || !leaving.length) finish();
      else { leaving.forEach((c) => c.classList.add("is-out")); g.t = setTimeout(finish, 320); }
    });
    if (shownOdo) shownOdo.set(items.filter((it) => has(it, f)).length);
    if (shownWhy) shownWhy.textContent = "";
  };

  // Chip counts are the rows in the exhibit table, so they always match what is shown.
  const countFor = (f) => items.filter((it) => has(it, f)).length;
  const chipOdos = chips.map((chip) => { const c = chip.querySelector(".c"); if (!c) return null; const n = countFor(chip.dataset.filter); c.textContent = n; return { o: odometer(c, n, String(n).length), n }; });   // final value from the start: never caught at 0
  // Each chip says what it means and exactly which pieces it keeps (built from the rows, so it can't drift).
  chips.forEach((chip) => {
    const f = chip.dataset.filter, tip = chip.dataset.tip || "";
    const names = items.filter((it) => has(it, f)).map((it) => it.querySelector(".ttl strong").textContent.trim());
    chip.title = f === "all" ? `${tip}: all ${names.length} rows in the table, and every card below.`
      : `${tip}. ${names.length} rows: ${names.join(", ")}. The cards below follow the same filter.`;
  });
  let shownOdo = null, shownWhy = null;
  if (fWrap) {
    // "Showing N of 11"
    const shown = hx("span", "wi-shown label", "", fWrap);
    shown.innerHTML = `<span class="wi-shown-a">Showing</span> <span class="wi-shown-n"></span> <span class="wi-shown-b">of ${items.length}</span><span class="wi-shown-why"></span>`;
    shown.setAttribute("role", "status");
    shownOdo = odometer(shown.querySelector(".wi-shown-n"), items.length, String(items.length).length);
    shownWhy = shown.querySelector(".wi-shown-why");

    // The ink pill slides (and stretches a little) between chips.
    const ink = hx("span", "wi-chip-ink", "", null);
    ink.setAttribute("aria-hidden", "true");
    fWrap.prepend(ink);
    fWrap.classList.add("has-ink");
    let ixv = 0, iyv = 0, iwv = 0, ihv = 34;
    const paintInk = () => { ink.style.transform = `translate(${ixv.toFixed(2)}px, ${iyv.toFixed(2)}px)`; ink.style.width = Math.max(0, iwv).toFixed(2) + "px"; ink.style.height = ihv + "px"; };
    const sX = mkSpring({ k: 230, c: 22, eps: 0.1, onFrame: (v) => { ixv = v; paintInk(); } });
    const sY = mkSpring({ k: 230, c: 24, eps: 0.1, onFrame: (v) => { iyv = v; paintInk(); } });
    const sW = mkSpring({ k: 170, c: 15, eps: 0.1, onFrame: (v) => { iwv = v; paintInk(); } });
    const target = () => chips.find((c) => c.getAttribute("aria-pressed") === "true") || chips[0];
    const moveInk = (snap) => {
      const c = target(); if (!c) return;
      ihv = c.offsetHeight;
      sX.set(c.offsetLeft, snap); sY.set(c.offsetTop, snap); sW.set(c.offsetWidth, snap);
      if (!snap && !reduce) sW.kick(-180);   // a small squash as it sets off
    };
    moveInk(true);
    let rr; addEventListener("resize", () => { clearTimeout(rr); rr = setTimeout(() => moveInk(true), 80); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveInk(true));
    whenDetail(() => moveInk(true));
    fWrap._moveInk = moveInk;

    // Hover or focus a chip: rows it would hide fade back, and the readout says what you'd see.
    const peek = (f) => {
      const n = countFor(f);
      items.forEach((it) => it.classList.toggle("is-ghost", f !== filterNow && !has(it, f) && has(it, filterNow)));
      if (f === filterNow) { shownWhy.textContent = ""; shownOdo.set(countFor(filterNow)); return; }
      shownOdo.set(n);
      shownWhy.textContent = " · preview";
    };
    const unpeek = () => { items.forEach((it) => it.classList.remove("is-ghost")); shownWhy.textContent = ""; shownOdo.set(countFor(filterNow)); };
    chips.forEach((chip) => {
      chip.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") peek(chip.dataset.filter); });
      chip.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") unpeek(); });
      chip.addEventListener("focus", () => { try { if (chip.matches(":focus-visible")) peek(chip.dataset.filter); } catch (err) {} });
      chip.addEventListener("blur", unpeek);
    });
  }
  chips.forEach((chip) => chip.addEventListener("click", () => {
    chips.forEach((c) => c.setAttribute("aria-pressed", c === chip ? "true" : "false"));
    items.forEach((it) => it.classList.remove("is-ghost"));
    apply(chip.dataset.filter);
    if (fWrap && fWrap._moveInk) fWrap._moveInk(false);
    const co = chipOdos[chips.indexOf(chip)];
    if (co && !reduce) { co.o.set(0); setTimeout(() => co.o.set(co.n), 90); }   // the count re-tallies itself
  }));
  const setFilter = (f) => { const c = chips.find((x) => x.dataset.filter === f); if (c && c.getAttribute("aria-pressed") !== "true") c.click(); };

  /* =========================================================
     ROWS THAT ANSWER THE POINTER: a soft light where the pointer is, an arrow that watches it
     ========================================================= */
  items.forEach((item) => {
    const row = item.querySelector(".wi-row");
    const go = row && row.querySelector(".go");
    if (!row || !go) return;
    const aim = mkSpring({ k: 160, c: 15, eps: 0.05, onFrame: (a) => { go.style.rotate = Math.abs(a) < 0.05 ? "" : a.toFixed(2) + "deg"; } });
    let rect = null;
    row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") rect = row.getBoundingClientRect(); });
    row.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (!rect) rect = row.getBoundingClientRect();
      row.style.setProperty("--mx", (e.clientX - rect.left).toFixed(0) + "px");
      row.style.setProperty("--my", (e.clientY - rect.top).toFixed(0) + "px");
      const g = go.getBoundingClientRect(), cy = g.top + g.height / 2;
      const near = clamp(1 - (g.left - e.clientX) / rect.width, 0.25, 1);
      aim.set(clamp(((e.clientY - cy) / (rect.height / 2)) * 22 * near, -22, 22));
    });
    row.addEventListener("pointerleave", () => { rect = null; aim.set(0); });
    addEventListener("scroll", () => { rect = null; }, { passive: true });
  });

  /* =========================================================
     SORTABLE COLUMN HEADS: No. · Exhibit · Type · Year. Rows glide to their new places (FLIP).
     ========================================================= */
  const colhead = document.querySelector(".wi-colhead");
  if (colhead && list) {
    const spans = [...colhead.children];
    const KEYS = [["num", "number"], ["ttl", "name"], ["type", "type"], ["yr", "year"]];
    const order0 = new Map(items.map((it, i) => [it, i]));
    const val = (it, k) => {
      if (k === "num") return order0.get(it);
      const el = it.querySelector(k === "ttl" ? ".ttl strong" : "." + k);
      const t = el ? el.textContent.trim() : "";
      if (k === "yr") return /live/i.test(t) ? 9999 : parseInt(t, 10) || 0;
      return t.toLowerCase();
    };
    let sk = "num", sd = 1;
    colhead.removeAttribute("aria-hidden");
    colhead.setAttribute("role", "group");
    colhead.setAttribute("aria-label", "Sort the exhibits");
    const status = hx("span", "sr-only", "", colhead);
    status.setAttribute("role", "status");
    const bs = KEYS.map(([k, name], i) => {
      const sp = spans[i];
      if (!sp) return null;
      const b = btn("wi-sort", `<span>${sp.textContent}</span><span class="wi-sort-ar" aria-hidden="true"></span>`, null);
      b.dataset.k = k; b._name = name;
      sp.replaceWith(b);
      b.addEventListener("click", () => {
        if (sk === k) sd = -sd; else { sk = k; sd = 1; }
        sortRows(); sync();
        status.textContent = `Sorted by ${name}, ${sd > 0 ? (k === "ttl" || k === "type" ? "A to Z" : "ascending") : (k === "ttl" || k === "type" ? "Z to A" : "descending")}.`;
      });
      return b;
    }).filter(Boolean);
    const sync = () => bs.forEach((b) => {
      const on = b.dataset.k === sk;
      b.setAttribute("aria-pressed", on);
      b.querySelector(".wi-sort-ar").textContent = on ? (sd > 0 ? "↑" : "↓") : "↕";
      b.setAttribute("aria-label", `Sort by ${b._name}${on ? (sd > 0 ? ", ascending" : ", descending") : ""}`);
    });
    const sortRows = () => {
      if (current) hideNow();
      const first = new Map(items.map((it) => [it, it.getBoundingClientRect().top]));
      const sorted = [...items].sort((a, b) => {
        const va = val(a, sk), vb = val(b, sk);
        const c = typeof va === "number" ? va - vb : va.localeCompare(vb);
        return (c || order0.get(a) - order0.get(b)) * (c ? sd : 1);
      });
      sorted.forEach((it) => list.append(it));
      if (reduce) return;
      sorted.forEach((it, i) => {
        const dy = first.get(it) - it.getBoundingClientRect().top;
        if (!dy) return;
        it.style.transition = "none";
        it.style.transform = `translateY(${dy}px)`;
        it.style.zIndex = String(20 - i);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          it.style.transition = `transform ${0.55 + i * 0.03}s var(--ease), grid-template-rows .6s var(--ease), opacity .45s var(--ease)`;
          it.style.transform = "";
          setTimeout(() => { it.style.transition = ""; it.style.zIndex = ""; }, 900);
        }));
      });
    };
    sync();
  }

  /* ---------- Real holdout curves for the sentiment chart ---------- */
  fetch(AK.root + "assets/data/sentiment.json?v=2")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const rows = d.holdout.rows;
      SERIES.sent.N = rows.length;
      SERIES.sent.lines = [
        { d: rows.map((r) => r[2]), c: "--accent", w: 1.5 },
        { d: rows.map((r) => r[1]), c: "--ink", w: 1.5 },
      ];
      document.querySelectorAll('canvas[data-mini="sent"]').forEach((cv) =>
        cv.setAttribute("aria-label", "Holdout, Jan 2024 to Jan 2026: buy-and-hold rises to +47.09%; the sentiment strategy ends at −12.95%."));
      document.querySelectorAll('.wi-detail.is-open canvas[data-mini="sent"]').forEach((cv) => drawMini(cv, "sent", 1));
      if (current && pCanvas && current.dataset.preview === "sent") drawMini(pCanvas, "sent", 1);
    })
    .catch(() => {});

  /* ---------- Shipped: a rotating 3D ring of cards (desktop) / snap row (phones) ----------
     The ul is the ring (preserve-3d); card i sits at rotateY(i*step) translateZ(R) and one custom
     property, --angle, turns the whole ring. Time-based rAF turns it slowly and continuously; the speed
     eases to zero (and the ring settles on a card) while hovered, focused, off-screen, hidden, while the
     live dialog is open, and for a few seconds after the visitor turns it by hand.
     A flick carries momentum: on release the ring projects where that momentum would take it, rounds to
     the nearest card, and a spring lands it there with a small settle. Horizontal wheel/trackpad turns it too.
     Pips jump straight to a tool. Cards stay a real list in DOM order; dimming is visual only.
     Under 700px: native scroll-snap row. */
  const shipGrid = document.getElementById("wi-ship");
  /* Each shipped card shows its title, one line and "Try it live"; the longer description, the under-the-hood note, the tags
     and the other links sit behind a "Details" toggle. Without JS the card stays whole. */
  if (shipGrid) shipGrid.querySelectorAll(".wi-card").forEach((card, i) => {
    const one = card.querySelector(".wi-one");
    if (!one) return;
    const act = hx("div", "wi-act", "", null);
    one.after(act);
    const more = hx("div", "wi-more", "<div></div>", null);
    more.id = "wi-more-" + (i + 1);
    act.after(more);
    const inner = more.firstChild;
    [...card.children].filter((el) => el !== act && el !== more && el !== one && !el.matches(".top, .h3")).forEach((el) => inner.append(el));
    if (AK.openLive && card.dataset.live) {
      const b = btn("wi-try", `<span class="wi-try-dot" aria-hidden="true"></span>Try it live`, act, `Try ${card.dataset.liveName} live`);
      b.setAttribute("aria-haspopup", "dialog");
      b.addEventListener("click", () => AK.openLive({
        title: card.dataset.liveName || "App", url: card.dataset.live, openUrl: card.dataset.liveOpen || card.dataset.live,
        note: card.dataset.liveNote || card.dataset.liveKind === "streamlit", opener: b }));
    }
    const t = btn("wi-more-t", `<span class="wi-more-l">Details</span><span class="pm" aria-hidden="true">+</span>`, act);
    t.setAttribute("aria-expanded", "false");
    t.setAttribute("aria-controls", more.id);
    const cardName = card.querySelector(".h3").textContent, moreL = t.querySelector(".wi-more-l");
    t.setAttribute("aria-label", `Details: ${cardName}`);
    t.addEventListener("click", () => {
      const open = t.getAttribute("aria-expanded") !== "true";
      t.setAttribute("aria-expanded", String(open));
      moreL.textContent = open ? "Hide details" : "Details";
      t.setAttribute("aria-label", `${open ? "Hide details" : "Details"}: ${cardName}`);
      more.classList.toggle("is-open", open);
      buzz();
      if (shipGrid._shelf && shipGrid._shelf.relayout) shipGrid._shelf.relayout();
    });
  });
  if (shipGrid) {
    const cards = [...shipGrid.querySelectorAll(".wi-card")];
    const stage = document.createElement("div");
    stage.className = "wi-stage";
    shipGrid.before(stage); stage.append(shipGrid);
    const ctl = document.createElement("div");
    ctl.className = "wi-shelf-ctl";
    ctl.innerHTML = `<button type="button" class="wi-shelf-btn" data-dir="-1" aria-label="Previous tool"><span aria-hidden="true">←</span></button>
      <span class="label wi-shelf-n"></span>
      <button type="button" class="wi-shelf-btn" data-dir="1" aria-label="Next tool"><span aria-hidden="true">→</span></button>
      <div class="wi-pips" role="group" aria-label="Jump to a tool"></div>
      <button type="button" class="wi-shelf-pause label"><span class="wi-pp" aria-hidden="true"></span><span class="wi-pp-t">Pause rotation</span></button>
      <span class="wi-shelf-hint">Drag or flick it, or use ← → on a card</span>`;
    stage.after(ctl);
    const nEl = ctl.querySelector(".wi-shelf-n");
    const pipsEl = ctl.querySelector(".wi-pips");
    const [bPrev, bNext] = ctl.querySelectorAll(".wi-shelf-btn");
    const bPause = ctl.querySelector(".wi-shelf-pause"), ppT = bPause.querySelector(".wi-pp-t"), ppI = bPause.querySelector(".wi-pp");
    if (reduce) bPause.hidden = true;   // nothing moves by itself, so nothing to pause

    const CYCLE = 96;                    // seconds per full turn: slow enough to read a card as it passes
    const K = 42, C = 12.3, TAU = 1.1;   // spring stiffness/damping for snaps; ease time for speed changes
    const HOLD = 8000;                   // ms the ring waits after any touch, turn or scroll on it before it drifts again
    let mode = "", vis = [], n = 0, idx = 0, pos = 0, v = 0, snap = null, raf = 0, last = 0, prevRun = false;
    let cw = 380, R = 520, step = 72, pitch = 340, holdUntil = 0, holdT = 0, pips = [];
    let hoverP = false, focusP = false, userP = false, onScreen = true, down = null, dragged = false, touched = false, progUntil = 0;
    const wrap = (d) => (n < 2 ? 0 : d - n * Math.round(d / n));
    const dialogOpen = () => !!document.querySelector("dialog[open]");
    const autoV = () => (n > 1 ? n / CYCLE : 0);                  // cards per second
    const shouldRun = () => !reduce && n > 1 && !userP && !hoverP && !focusP && onScreen && !document.hidden && !dialogOpen() && performance.now() > holdUntil;
    const hold = () => { holdUntil = performance.now() + HOLD; clearTimeout(holdT); holdT = setTimeout(() => wake(), HOLD + 40); };

    const label = () => {
      nEl.textContent = n ? `${String(idx + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}${vis[idx] ? " · " + vis[idx].querySelector(".h3").textContent : ""}` : "";
      pips.forEach((p, j) => { if (j === idx) p.setAttribute("aria-current", "true"); else p.removeAttribute("aria-current"); });
    };
    const buildPips = () => {
      pipsEl.textContent = "";
      pips = vis.map((c, j) => {
        const name = c.querySelector(".h3").textContent;
        const p = btn("wi-pip", "<i></i>", pipsEl, `Show ${name}`);
        p.addEventListener("click", () => { go(j); hold(); });
        return p;
      });
    };
    const landed = () => {
      const c = vis[idx];
      if (!c || reduce) return;
      c.classList.remove("is-landed"); void c.offsetWidth; c.classList.add("is-landed");
      buzz(5);
    };
    const render = () => {
      shipGrid.style.setProperty("--angle", (-pos * step).toFixed(3) + "deg");
      vis.forEach((c, j) => {
        const d = Math.abs(wrap(j - pos));
        const o = d < 1 ? 1 - 0.58 * d : 0.42 - 0.2 * Math.min(1, d - 1);
        const bl = Math.min(d, 1) * 2.6;
        c.style.opacity = o.toFixed(3);
        c.style.filter = bl < 0.05 ? "none" : `blur(${bl.toFixed(2)}px)`;
        c.style.zIndex = String(10 - Math.round(d * 2));
        c.classList.toggle("is-front", d < 0.5);
      });
      if (n) { const j = ((Math.round(pos) % n) + n) % n; if (j !== idx) { idx = j; label(); } }
    };
    // Where would this momentum carry the ring? Round that to a card.
    const startSnap = () => { snap = Math.round(pos + clamp(v, -3, 3) * 0.45); };
    const tick = (t) => {
      raf = 0;
      if (mode !== "ring" || !onScreen || document.hidden) { prevRun = false; return; }
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000 || 0.016)); last = t;
      const run = shouldRun();
      if (prevRun && !run && !down && snap == null) startSnap();   // pause: settle on a card instead of stopping mid-turn
      prevRun = run;
      if (!down) {
        if (snap != null) {
          v += (K * (snap - pos) - C * v) * dt; pos += v * dt;
          if (Math.abs(snap - pos) < 0.0006 && Math.abs(v) < 0.006) { pos = snap; v = 0; snap = null; render(); landed(); }
        } else {
          v += ((run ? autoV() : 0) - v) * (1 - Math.exp(-dt / TAU)); pos += v * dt;
        }
        if (n > 0) { if (pos >= n) { pos -= n; if (snap != null) snap -= n; } else if (pos < 0) { pos += n; if (snap != null) snap += n; } }
      }
      render();
      if (down || snap != null || run || Math.abs(v) > 0.002) raf = requestAnimationFrame(tick);
      else v = 0;
    };
    const wake = () => { if (mode === "ring" && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const rowLeft = (c) => shipGrid.scrollLeft + c.getBoundingClientRect().left - shipGrid.getBoundingClientRect().left - parseFloat(getComputedStyle(shipGrid).paddingLeft || 0);
    const go = (i, focus, raw) => {
      if (!n) return;
      const j = ((Math.round(i) % n) + n) % n;
      if (mode === "ring") {
        const base = snap != null ? snap : pos;
        const tgt = raw != null ? raw : base + wrap(j - base);
        if (reduce) { pos = ((tgt % n) + n) % n; snap = null; v = 0; render(); } else { snap = tgt; wake(); }
      } else if (mode === "row") {
        idx = j; label();
        progUntil = performance.now() + 900;
        shipGrid.scrollTo({ left: rowLeft(vis[j]), behavior: reduce ? "auto" : "smooth" });
      }
      if (focus) { const l = vis[j].querySelector("a[href], button"); if (l) l.focus({ preventScroll: true }); }
    };
    const currentCard = () => (snap != null ? Math.round(snap) : Math.round(pos));
    const setPaused = (p) => {
      userP = p;
      ppT.textContent = p ? "Resume rotation" : "Pause rotation";
      ppI.dataset.state = p ? "play" : "pause";
      wake();
    };
    setPaused(false);

    const layout = () => {
      const next = innerWidth < 700 ? "row" : "ring";
      if (next !== mode) {
        mode = next;
        [stage, shipGrid].forEach((el) => { el.classList.toggle("is-ring", mode === "ring"); el.classList.toggle("is-row", mode === "row"); });
        ctl.dataset.mode = mode;
        cancelAnimationFrame(raf); raf = 0;
        cards.forEach((c) => { c.style.transform = ""; c.style.zIndex = ""; c.style.opacity = ""; c.style.filter = ""; c.classList.remove("is-front"); });
        shipGrid.style.removeProperty("--angle");
        if (mode === "row") { idx = 0; shipGrid.scrollLeft = 0; }
        else { pos = idx; v = 0; snap = null; }
        if (!reduce) bPause.hidden = false;
      }
      vis = cards.filter((c) => !c.hidden);
      n = vis.length;
      idx = clamp(idx, 0, Math.max(0, n - 1));
      buildPips();
      if (mode === "ring") {
        const W = stage.clientWidth;
        cw = clamp(W * 0.36, 290, 430);
        step = n ? 360 / n : 0;
        const rMin = n > 2 ? cw / (2 * Math.tan(Math.PI / n)) : 0;
        R = Math.max(cw * 1.4, rMin * 1.08);
        pitch = cw * 0.9;
        shipGrid.style.setProperty("--ring-w", cw.toFixed(0) + "px");
        shipGrid.style.setProperty("--ring-r", R.toFixed(0) + "px");
        shipGrid.style.setProperty("--ring-h", "auto");
        let h = 0;
        vis.forEach((c) => { c.style.position = "relative"; c.style.inset = "auto"; c.style.height = "auto"; h = Math.max(h, c.offsetHeight); c.style.position = ""; c.style.inset = ""; c.style.height = ""; });
        shipGrid.style.setProperty("--ring-h", Math.ceil(h) + "px");
        vis.forEach((c, j) => { c.style.transform = `rotateY(${(j * step).toFixed(3)}deg) translateZ(${R.toFixed(0)}px)`; });
        if (snap != null) snap = null;
        pos = Math.round(pos); v = 0;
        render(); label(); wake();
      } else label();
    };
    shipGrid._shelf = {
      relayout: () => { if (mode === "ring") layout(); },
      refresh: () => { idx = 0; pos = 0; v = 0; snap = null; if (mode === "row") shipGrid.scrollLeft = 0; layout(); },
      // "Tools built": count them by turning the ring once all the way round, landing where it started.
      tour: () => {
        if (!n) return;
        if (mode === "ring" && !reduce) { hold(); holdUntil += 1500; go(0, false, (snap != null ? Math.round(snap) : Math.round(pos)) + n); }
        else if (mode === "row" && !reduce) {
          let j = 0; const stepT = () => { go(j); j++; if (j < n) setTimeout(stepT, 260); else setTimeout(() => go(0), 420); };
          lastAdv = performance.now() + n * 260 + 420; stepT();
        }
        pips.forEach((p, j) => { p.classList.remove("is-count"); setTimeout(() => { p.classList.add("is-count"); setTimeout(() => p.classList.remove("is-count"), 900); }, reduce ? 0 : j * 160); });
      },
    };

    bPrev.addEventListener("click", () => { go(currentCard() - 1); hold(); });
    bNext.addEventListener("click", () => { go(currentCard() + 1); hold(); });
    bPause.addEventListener("click", () => setPaused(!userP));

    /* Pause conditions */
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) wake(); }, { threshold: 0.05 }).observe(stage);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    document.addEventListener("close", wake, true);          // live dialog closed
    stage.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hoverP = true; wake(); } });
    stage.addEventListener("pointerleave", () => { hoverP = false; wake(); });
    const kbFocus = (el) => { try { return el.matches(":focus-visible"); } catch (err) { return lastPtr.type !== "mouse" && lastPtr.type !== "touch" && lastPtr.type !== "pen"; } };
    shipGrid.addEventListener("focusin", (e) => {
      // Keyboard focus on a card holds the ring still (and brings that card to the front). Focus that comes from a click
      // or tap (or is handed back by the live dialog after a click) does not: the pointer's own hover/hold rules cover it,
      // so the ring never stays stopped while the button still says "Pause rotation".
      focusP = kbFocus(e.target);
      if (!focusP && mode === "ring") hold();   // pointer focus: rest a few seconds on the card, then drift on as usual
      if (mode === "ring") {
        const j = vis.indexOf(e.target.closest(".wi-card"));
        if (j > -1 && ((j - currentCard()) % n + n) % n) go(j);   // tabbing into a card rotates it to the front
      }
      wake();
    });
    shipGrid.addEventListener("focusout", (e) => { if (!shipGrid.contains(e.relatedTarget)) { focusP = false; wake(); } });
    // A pointer press inside the ring ends a keyboard hold (the focused element may stay focused without :focus-visible).
    shipGrid.addEventListener("pointerdown", () => { if (focusP) { focusP = false; wake(); } }, { passive: true });
    shipGrid.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const c = e.target.closest(".wi-card");
      if (!c || !vis.includes(c)) return;
      e.preventDefault();
      go(vis.indexOf(c) + (e.key === "ArrowRight" ? 1 : -1), true);
    });

    /* Row mode: counter follows native scrolling; auto-advance stops on first touch. */
    /* The row must never rest between two cards: when scrolling stops (and no finger is down), it settles on the nearest
       card. Programmatic scrolls (pips, auto-advance) don't count as the visitor touching it. */
    let st, fingers = 0, lastTouch = 0, lastAdv = 0, fullSince = 0;
    const nearest = () => {
      let best = 0, bd = Infinity;
      vis.forEach((c, j) => { const d = Math.abs(rowLeft(c) - shipGrid.scrollLeft); if (d < bd) { bd = d; best = j; } });
      return [best, bd];
    };
    const settleRow = () => {
      if (mode !== "row" || fingers || !n) return;
      const [best, bd] = nearest();
      idx = best; label();
      const maxL = shipGrid.scrollWidth - shipGrid.clientWidth;
      if (bd > 2 && shipGrid.scrollLeft < maxL - 2) shipGrid.scrollTo({ left: rowLeft(vis[best]), behavior: reduce ? "auto" : "smooth" });
    };
    shipGrid.addEventListener("scroll", () => {
      if (mode !== "row") return;
      if (performance.now() > progUntil) lastTouch = performance.now();
      clearTimeout(st);
      st = setTimeout(settleRow, 160);
    }, { passive: true });
    if ("onscrollend" in window) shipGrid.addEventListener("scrollend", () => { clearTimeout(st); st = setTimeout(settleRow, 40); });
    shipGrid.addEventListener("touchstart", () => { fingers++; lastTouch = performance.now(); }, { passive: true });
    const lift = (e) => { fingers = Math.max(0, e.touches ? e.touches.length : 0); lastTouch = performance.now(); clearTimeout(st); st = setTimeout(settleRow, 160); };
    shipGrid.addEventListener("touchend", lift, { passive: true });
    shipGrid.addEventListener("touchcancel", lift, { passive: true });
    ["pointerdown", "wheel"].forEach((ev) => shipGrid.addEventListener(ev, () => { lastTouch = performance.now(); }, { passive: true }));
    // Once the visitor has touched, scrolled, clicked or typed inside the row, it is theirs: auto-advance stops for good.
    let rowMine = false;
    const mine = () => { if (mode === "row") rowMine = true; };
    ["touchstart", "pointerdown", "wheel", "click", "keydown"].forEach((ev) => shipGrid.addEventListener(ev, mine, { passive: true }));
    // Auto-advance (phones): only while the whole row is in view, nobody has touched it for 6 s, and no card has its
    // Details open (iOS does not focus a tapped button, so focus alone cannot tell us someone is reading).
    const autoT = setInterval(() => {
      const now = performance.now();
      if (mode !== "row" || reduce || rowMine || userP || focusP || !onScreen || document.hidden || dialogOpen() || n < 2 || fingers
        || shipGrid.querySelector('.wi-more-t[aria-expanded="true"]')) { fullSince = 0; return; }
      const r = shipGrid.getBoundingClientRect();
      if (r.top < headH() - 1 || r.bottom > innerHeight + 1) { fullSince = 0; return; }
      if (!fullSince) fullSince = now;
      if (now - Math.max(fullSince, lastTouch, lastAdv) < 6000) return;
      lastAdv = now;
      go((idx + 1) % n);
    }, 500);
    addEventListener("pagehide", (e) => { if (!e.persisted) clearInterval(autoT); });

    /* Drag with inertia (ring mode). Capture only once it is really a drag, so taps on links still click. */
    stage.addEventListener("pointerdown", (e) => { if (mode === "ring" && e.pointerType !== "mouse") hold(); }, { passive: true });
    stage.addEventListener("wheel", () => { if (mode === "ring") hold(); }, { passive: true });
    stage.addEventListener("pointerdown", (e) => {
      if (mode !== "ring" || e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, p: pos, id: e.pointerId, vx: 0, lx: e.clientX, lt: performance.now(), drag: false };
      dragged = false;
    });
    stage.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 10) down = null; return; }
        down.drag = true; dragged = true; snap = null; v = 0;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        stage.classList.add("is-dragging");
        wake();
      }
      const now = performance.now(), dt = Math.max(1, now - down.lt);
      down.vx = 0.8 * ((e.clientX - down.lx) / dt) + 0.2 * down.vx;
      down.lx = e.clientX; down.lt = now;
      pos = down.p - dx / pitch;
      render();
    });
    const release = (e) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const d = down; down = null;
      if (!d.drag) return;
      stage.classList.remove("is-dragging");
      if (n > 0) { const sh = Math.floor(pos / n) * n; pos -= sh; d.p -= sh; }
      // a stale pointer (held still before letting go) carries no momentum
      const fresh = performance.now() - d.lt < 80;
      v = fresh ? clamp((-d.vx * 1000) / pitch, -3, 3) : 0;
      hold();
      if (reduce) { pos = ((Math.round(pos) % n) + n) % n; snap = null; v = 0; render(); return; }
      startSnap();
      wake();
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("lostpointercapture", release);
    // Horizontal wheel / two-finger trackpad swipe turns the ring; vertical scrolling is left alone.
    let wt = 0;
    stage.addEventListener("wheel", (e) => {
      if (mode !== "ring" || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 1) return;
      e.preventDefault();
      snap = null; v = 0;
      pos += (e.deltaX * (e.deltaMode === 1 ? 16 : 1)) / pitch;
      if (n > 0) pos = ((pos % n) + n) % n;
      render(); hold();
      clearTimeout(wt);
      wt = setTimeout(() => { if (!reduce) { startSnap(); wake(); } else { pos = Math.round(pos) % n; render(); } }, 140);
    }, { passive: false });
    // Swallow the click that ends a drag; a plain click on a side card brings it forward.
    stage.addEventListener("click", (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; return; }
      if (mode !== "ring") return;
      const c = e.target.closest(".wi-card");
      const j = vis.indexOf(c);
      if (j > -1 && !c.classList.contains("is-front") && !e.target.closest("a, button")) { go(j); hold(); }
    }, true);
    stage.addEventListener("dragstart", (e) => e.preventDefault());

    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  /* ("Try it live" on each shipped card is built with its Details toggle, above the ring.) */

  /* Tool rows in the exhibit table open the same live dialog (the link still works with modifier keys / no JS). */
  document.querySelectorAll(".wi-item[data-live]").forEach((it) => {
    const a = it.querySelector(".wi-row");
    a.addEventListener("click", (e) => {
      if (!AK.openLive || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      if (current) hideNow();
      openFromItem(it, a);
    });
  });

  /* =========================================================
     HERO FIGURES LINK TO WHAT THEY COUNT
     Each label is a link to its section; on arrival the counted things number themselves 1, 2, 3…
     (the ring takes one full turn for the six tools). The figure itself stays scrubbable (detail.js).
     ========================================================= */
  const countOut = (els) => {
    els.forEach((el, i) => {
      el.classList.remove("is-counted");
      el.style.setProperty("--cnt", `"${i + 1}"`);
      setTimeout(() => { el.classList.add("is-counted"); setTimeout(() => el.classList.remove("is-counted"), 1800); }, reduce ? 0 : 450 + i * 260);
    });
  };
  document.querySelectorAll(".wi-sum-a[data-counts]").forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = document.querySelector(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      const what = a.dataset.counts;
      if (what === "cases" && !items.filter((it) => it.dataset.preview).every((it) => has(it, filterNow))) setFilter("all");
      // Tools: the count is six, so the ring must hold all six (a filter like Markets would show only some of them).
      if (what === "tools" && (target.hidden || (shipGrid && [...shipGrid.querySelectorAll(".wi-card")].some((c) => c.hidden)))) setFilter("all");
      if (what === "also" && target.hidden) setFilter("all");
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      const head = target.querySelector(".sect-head .title");
      if (head) { head.setAttribute("tabindex", "-1"); head.focus({ preventScroll: true }); }
      const settle = () => {
        if (what === "cases") countOut(items.filter((it) => it.dataset.preview && !it.classList.contains("is-out")));
        else if (what === "also") countOut([...target.querySelectorAll(".wi-card:not([hidden])")]);
        else if (what === "tools" && shipGrid && shipGrid._shelf) shipGrid._shelf.tour();
      };
      // wait for the smooth scroll to land (scrollend where supported)
      let done = false; const go2 = () => { if (done) return; done = true; settle(); };
      if (!reduce && "onscrollend" in window) { addEventListener("scrollend", go2, { once: true }); setTimeout(go2, 1400); } else setTimeout(go2, reduce ? 0 : 700);
    });
  });

  /* =========================================================
     "ALSO ON FILE": cards tilt and catch the light (detail.css's .ak-tilt / .ak-sheen look, driven here)
     ========================================================= */
  const alsoCards = [...document.querySelectorAll("#wi-also .wi-card")];
  if (alsoCards.length && fine.matches) {
    alsoCards.forEach((card) => {
      if (card.closest("[data-ak-still]")) return;
      card.classList.add("ak-tilt", "wi-tilt");
      if (card.parentElement) card.parentElement.classList.add("ak-persp");
      const sheen = hx("i", "ak-sheen", "", card);
      sheen.setAttribute("aria-hidden", "true");
      const draw = () => {
        const ax = rx.x, ay = ry.x, ang = Math.hypot(ax, ay);
        card.style.rotate = ang < 0.01 || reduce ? "" : `${(ax / ang).toFixed(4)} ${(ay / ang).toFixed(4)} 0 ${ang.toFixed(3)}deg`;
        card.style.setProperty("--ak-lx", (lx.x * 100).toFixed(2) + "%");
        card.style.setProperty("--ak-ly", (ly.x * 100).toFixed(2) + "%");
        card.style.setProperty("--ak-lo", lo.x.toFixed(3));
      };
      const rx = mkSpring({ k: 170, c: 18, onFrame: draw }), ry = mkSpring({ k: 170, c: 18, onFrame: draw });
      const lx = mkSpring({ k: 120, c: 20, from: 0.5, eps: 0.002, onFrame: draw }), ly = mkSpring({ k: 120, c: 20, from: 0.3, eps: 0.002, onFrame: draw });
      const lo = mkSpring({ k: 120, c: 22, eps: 0.002, onFrame: draw });
      let rect = null;
      card.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") rect = null; });
      card.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        if (!rect) { const keep = card.style.rotate; card.style.rotate = ""; rect = card.getBoundingClientRect(); card.style.rotate = keep; }
        const px = clamp((e.clientX - rect.left) / rect.width), py = clamp((e.clientY - rect.top) / rect.height);
        rx.set((0.5 - py) * 2 * 2.2); ry.set((px - 0.5) * 2 * 3);
        lx.set(px); ly.set(py); lo.set(1);
      });
      card.addEventListener("pointerleave", () => { rect = null; rx.set(0); ry.set(0); lo.set(0); });
      addEventListener("scroll", () => { rect = null; }, { passive: true });
    });
  }
  /* =========================================================
     COPY THE EMAIL under the ring: the same pill as the homepage. The address comes from AK.EMAIL and is never printed.
     ========================================================= */
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.append(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  };
  document.querySelectorAll(".wi-ship-ask .copy-mail").forEach((b) => {
    if (!AK.EMAIL) { b.hidden = true; return; }
    const sayEl = b.parentElement.querySelector(".wi-say");
    let t = 0;
    b.addEventListener("click", async () => {
      const ok = await copyText(AK.EMAIL);
      b.classList.remove("is-done", "is-fail");
      void b.offsetWidth;   // restart the stamp if it is pressed twice
      b.classList.add(ok ? "is-done" : "is-fail");
      buzz(ok ? 6 : 12);
      if (sayEl) { sayEl.textContent = ""; setTimeout(() => { sayEl.textContent = ok ? "Email address copied." : "Couldn’t copy here. The email link opens your mail app instead."; }, 40); }
      clearTimeout(t);
      t = setTimeout(() => b.classList.remove("is-done", "is-fail"), ok ? 2600 : 1800);
    });
  });
})();
