/* =========================================================
   sentiment-explore.js — Case 02.1 "Reading the News", the parts you can take apart
   1. Method (#method): the pipeline in six steps. Click a step, use Prev/Next,
      or the arrow keys while a step has focus.
   2. Explorer (#sx): the validation and holdout curves on one timeline.
      · crosshair + read-out: pointer, a sideways touch drag, or arrow keys on the focused chart
      · zoom: drag across the chart (mouse), press-and-hold then drag (touch), or the strip
        under it; double-click or "Reset zoom" to go back
      · series toggles and two scales (each window from $1, or from the left edge of the view)
      · a dividing line to drag: left = what you judge on, right = what came next.
        The study's own line (January 2024) is marked. The 2000–2019 training years are not in
        the stored data, so they are not shown.
      · a what-if on the stored curves: blend with buy-and-hold, charge a cost per
        position change. Not a re-fit model; nothing here changes the study's numbers.
   Uses AK.detail's shared loop and springs when present; plain rAF otherwise.
   Data: assets/data/sentiment.json (validation traced from our charts; holdout = the instructor's daily results).
   ========================================================= */
(() => {
  "use strict";
  const AK = window.AK;
  if (!AK) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const MINUS = "−";
  const pct = (v, d = 1) => {
    const s = Math.abs(v * 100).toFixed(d);
    return (+s === 0 ? "" : v > 0 ? "+" : MINUS) + s + "%";
  };
  const pts = (v) => { const s = Math.abs(v * 100).toFixed(1); return (+s === 0 ? "" : v > 0 ? "+" : MINUS) + s + " pts"; };
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const monthOf = (y) => Math.min(11, Math.floor((y - Math.floor(y)) * 12 + 1e-6));
  const when = (y) => MON[monthOf(y)] + " " + Math.floor(y);
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => mqReduce.matches;

  let ac = null;
  const on = (t, type, fn, opt) => t.addEventListener(type, fn, Object.assign({}, opt || {}, { signal: ac.signal }));

  // A one-shot frame, run on the shared loop when detail.js is there.
  const tasks = [];
  const frameTask = (name, fn) => {
    const o = { queued: false };
    const task = () => { o.queued = false; fn(); return false; };
    o.run = () => {
      const d = AK.detail;
      // wake() is idempotent, and detail.js may restart (clearing its tasks) at any time, so always ask.
      if (d && d.wake) { o.queued = true; d.wake(task, name); return; }
      if (o.queued) return;
      o.queued = true;
      requestAnimationFrame(task);
    };
    o.reset = () => { o.queued = false; if (AK.detail && AK.detail.sleep) AK.detail.sleep(task); };
    tasks.push(o);
    return o;
  };

  /* =======================================================
     1. Method stepper
     ======================================================= */
  // A ~60px sketch for each method step, drawn from numbers already on the page (the report's figures,
  // the stored coefficients). Schematic: positions are to scale where a number says so, nothing else is.
  const NS = "http://www.w3.org/2000/svg";
  const COEF = [-1, -0.27, 0.22, -0.19, 0.13, -0.04, 0, 0, 0, 0, 0, 0, 0, 0, 0];   // Fig. 3, relative to the largest
  const sketches = [
    // 1 · ~6.5M stories (one tick per ~100k), one return a day
    () => {
      let s = "";
      for (let k = 0; k < 65; k++) { const x = 6 + (k % 13) * 7, y = 10 + Math.floor(k / 13) * 9; s += `<path class="sk-ink3" d="M${x} ${y}h4"/>`; }
      return s + `<path class="sk-ac" d="M104 30h40"/><path class="sk-ac" d="M139 26l5 4-5 4"/><path class="sk-ink" d="M152 40 L166 32 L180 36 L194 24 L208 29 L222 18 L234 22"/>`
        + `<text x="6" y="58">6.5M stories</text><text x="234" y="58" text-anchor="end">1 return a day</text>`;
    },
    // 2 · the 4 PM line: a story after the close rolls to the next trading day
    () => `<path class="sk-rule" d="M8 30h224"/><path class="sk-ink3" d="M8 25v10M120 25v10M232 25v10"/>`
      + `<path class="sk-mark" d="M96 12v36"/><circle class="sk-acf" cx="60" cy="30" r="3.5"/><circle class="sk-acf" cx="80" cy="30" r="3.5"/>`
      + `<circle class="sk-inkf" cx="106" cy="30" r="3.5"/><path class="sk-ac" d="M108 22 Q140 6 170 24"/><path class="sk-ac" d="M165 21l5 3-5 3"/><circle class="sk-acf" cx="176" cy="30" r="3.5"/>`
      + `<text x="96" y="58" text-anchor="middle">4 PM ET</text><text x="232" y="58" text-anchor="end">next trading day</text><text x="8" y="58">day 1</text>`,
    // 3 · fifteen features, in six families
    () => {
      let s = "";
      for (let k = 0; k < 15; k++) s += `<rect class="sk-box" x="${8 + k * 15}" y="18" width="11" height="14" rx="2"/>`;
      return s + `<text x="8" y="50">15 features</text><text x="232" y="50" text-anchor="end">6 families</text>`;
    },
    // 4 · the fitted weights: six kept, nine set to zero
    () => {
      let s = `<path class="sk-ink3" d="M8 30h224"/>`;
      COEF.forEach((c, k) => {
        const x = 12 + k * 15, h = Math.abs(c) * 22;
        s += c ? `<rect class="${c > 0 ? "sk-acf" : "sk-inkf"}" x="${x - 4}" y="${c > 0 ? 30 - h : 30}" width="8" height="${Math.max(1.5, h).toFixed(1)}" rx="1"/>` : `<circle class="sk-ink3f" cx="${x}" cy="30" r="1.6"/>`;
      });
      return s + `<text x="232" y="12" text-anchor="end">6 kept · 9 zeroed</text>`;
    },
    // 5 · one split, to scale: train 2000 – Mar 2019, validate to Dec 2023, holdout Jan 2024 – Jan 2026
    () => {
      const X = (y) => 8 + ((y - 2000) / 26.05) * 224;
      return `<rect class="sk-ink3f" x="${X(2000)}" y="22" width="${(X(2019.2) - X(2000)).toFixed(1)}" height="12" rx="2"/>`
        + `<rect class="sk-box" x="${X(2019.2)}" y="22" width="${(X(2024) - X(2019.2)).toFixed(1)}" height="12" rx="2"/>`
        + `<rect class="sk-acf" x="${X(2024)}" y="22" width="${(X(2026.05) - X(2024)).toFixed(1)}" height="12" rx="2"/>`
        + `<path class="sk-mark" d="M${X(2024).toFixed(1)} 14v28"/>`
        + `<text x="8" y="54">train · 2000–19</text><text x="${(X(2024) - 4).toFixed(1)}" y="54" text-anchor="end">validate</text>`
        + `<text x="232" y="12" text-anchor="end">holdout · 522 days</text><text x="232" y="54" text-anchor="end">locked</text>`;
    },
    // 6 · the holdout result, to scale: −12.95% against +47.09%
    () => {
      const z = 80, k = 2.2;
      return `<path class="sk-ink3" d="M${z} 6v44"/>`
        + `<rect class="sk-inkf" x="${z}" y="12" width="${(47.09 * k).toFixed(1)}" height="11" rx="2"/>`
        + `<rect class="sk-acf" x="${(z - 12.95 * k).toFixed(1)}" y="31" width="${(12.95 * k).toFixed(1)}" height="11" rx="2"/>`
        + `<text x="${(z + 47.09 * k + 6).toFixed(1)}" y="21">+47.09%</text><text x="${(z - 12.95 * k - 6).toFixed(1)}" y="40" text-anchor="end">−12.95%</text>`
        + `<text x="${z + 6}" y="40">strategy</text><text x="${z - 6}" y="21" text-anchor="end">hold</text>`;
    },
  ];

  const method = () => {
    const m = document.getElementById("method");
    if (!m) return;
    const nodes = [...m.querySelectorAll(".sx-node")];
    const panels = [...m.querySelectorAll(".sx-mpanel")];
    const prev = m.querySelector(".sx-prev"), next = m.querySelector(".sx-next"), count = m.querySelector(".sx-mcount");
    const n = nodes.length;
    if (!n || n !== panels.length) return;
    // Sketches, once (they survive a back/forward round trip with the rest of the DOM).
    panels.forEach((p, j) => {
      if (p.querySelector(".sx-sk") || !sketches[j]) return;
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "sx-sk"); svg.setAttribute("viewBox", "0 0 240 60"); svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = sketches[j]();
      p.querySelector(".label").after(svg);
    });
    let i = clamp(+(m.dataset.at || 0), 0, n - 1);
    const set = (k, focus) => {
      i = clamp(k, 0, n - 1);
      m.dataset.at = i;
      nodes.forEach((b, j) => {
        b.classList.toggle("is-on", j === i);
        b.classList.toggle("is-past", j < i);
        if (j === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
        b.tabIndex = j === i ? 0 : -1;
      });
      panels.forEach((p, j) => { const o = j === i; p.classList.toggle("is-on", o); p.setAttribute("aria-hidden", o ? "false" : "true"); });
      const fp = document.activeElement === prev, fn = document.activeElement === next;
      prev.disabled = i === 0; next.disabled = i === n - 1;
      if (fp && prev.disabled) next.focus();
      if (fn && next.disabled) prev.focus();
      if (count) count.innerHTML = `Step ${i + 1} of ${n} <span class="sx-keys"><kbd>←</kbd><kbd>→</kbd> to step</span>`;
      m.style.setProperty("--m", (i / (n - 1)).toFixed(4));
      m.style.setProperty("--mf", ((i + 1) / n).toFixed(4));
      if (focus) nodes[i].focus();
    };
    m.classList.add("is-live");
    nodes.forEach((b, j) => on(b, "click", () => set(j)));
    on(m.querySelector(".sx-nodes"), "keydown", (e) => {
      const k = e.key;
      let to = null;
      if (k === "ArrowRight" || k === "ArrowDown") to = i + 1;
      else if (k === "ArrowLeft" || k === "ArrowUp") to = i - 1;
      else if (k === "Home") to = 0;
      else if (k === "End") to = n - 1;
      if (to === null) return;
      e.preventDefault();
      set(to, true);
    });
    // Anywhere else in the stepper (the panels, Previous, Next), ← and → step too.
    on(m, "keydown", (e) => {
      if (e.defaultPrevented || e.target.closest(".sx-nodes, a, input") || e.altKey || e.metaKey || e.ctrlKey) return;
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      set(i + d);
    });
    on(prev, "click", () => set(i - 1));
    on(next, "click", () => set(i + 1));
    set(i);

    // The hero's Tools: each name lights the step it did, and a press goes there.
    document.querySelectorAll(".cs-tool[data-step]").forEach((t) => {
      const j = clamp(+t.dataset.step - 1, 0, n - 1);
      t.setAttribute("aria-label", `${t.textContent}: see method step ${j + 1}, ${nodes[j].querySelector(".sx-node-t").textContent}`);
      const hint = (v) => nodes[j].classList.toggle("is-hint", v);
      on(t, "pointerenter", () => hint(true));
      on(t, "pointerleave", () => hint(false));
      on(t, "focus", () => hint(true));
      on(t, "blur", () => hint(false));
      on(t, "click", () => {
        set(j);
        hint(false);
        nodes[j].focus({ preventScroll: true });
        m.classList.remove("is-flash"); void m.offsetWidth; m.classList.add("is-flash");
        m.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
      });
    });
  };

  /* =======================================================
     2. Explorer
     ======================================================= */
  const fig = document.getElementById("sx");
  let D = null;          // prepared data
  let S = null;          // state that survives a bfcache round trip
  let E = null;          // elements

  const prep = (j) => {
    // Each window starts at $1 on its first day (the traced validation rows begin a few days in;
    // the holdout's $1 start row at 2024.0 is replaced by this one).
    const win = (rows, start, key) => {
      const r = [[start, 1, 1], ...rows.filter((x) => x[0] > start + 1e-6)];
      return { key, x: r.map((q) => q[0]), bh: r.map((q) => q[1]), st: r.map((q) => q[2]) };
    };
    const V = win(j.validation.rows, 2019.2, "v");          // 15 Mar 2019
    const H = win(j.holdout.rows, 2024 + 1 / 366, "h");     // 2 Jan 2024
    const A = j.rolling_accuracy.rows;
    const nv = V.x.length;
    return {
      V, H, nv,
      X: [...V.x, ...H.x],
      seg: [...V.x.map(() => "v"), ...H.x.map(() => "h")],
      AX: A.map((r) => r[0]), AV: A.map((r) => r[1]),
      lo: V.x[0], hi: H.x[H.x.length - 1],
      vEnd: V.x[nv - 1], hStart: H.x[0],
      SPLIT: H.x[0],
      R: j.holdout.reported, RV: j.validation.reported,
    };
  };

  // What-if on one window's stored curve: w in the strategy (rest in buy-and-hold, rebalanced at
  // each stored point: a traced point in validation, every trading day in the holdout), and a cost on the strategy's share: bps per position change × the
  // assumed share of trading days on which the position changes.
  const whatIf = (W, w, bps, flip) => {
    const out = [1];
    const d = (bps / 1e4) * flip * w;
    for (let k = 1; k < W.x.length; k++) {
      const rs = W.st[k] / W.st[k - 1] - 1, rb = W.bh[k] / W.bh[k - 1] - 1;
      const days = Math.max(0, (W.x[k] - W.x[k - 1]) * 252);
      out.push(out[k - 1] * (1 + w * rs + (1 - w) * rb) * Math.pow(1 - d, days));
    }
    return out;
  };

  const SER = {
    bh: { name: "Buy & hold", col: "--ink" },
    st: { name: "Strategy", col: "--accent" },
    wi: { name: "What-if", col: "--play", dash: [6, 4] },
  };

  const rebuild = () => {
    const { V, H } = D;
    const wv = whatIf(V, S.w, S.bps, S.flip), wh = whatIf(H, S.w, S.bps, S.flip);
    const rep = { bh: [...V.bh, ...H.bh], st: [...V.st, ...H.st], wi: [...wv, ...wh] };
    const chain = {};
    Object.keys(rep).forEach((s) => {
      const v = s === "wi" ? wv : V[s], h = s === "wi" ? wh : H[s];
      const last = v[v.length - 1];
      chain[s] = [...v, ...h.map((q) => q * last)];
    });
    D.rep = rep; D.chain = chain; D.wv = wv; D.wh = wh;
  };

  // Chained value of series s at year y (continuous across the two windows).
  const chainAt = (s, y) => {
    const X = D.X, c = D.chain[s];
    if (y <= X[0]) return c[0];
    for (let k = 1; k < X.length; k++) if (X[k] >= y) return lerp(c[k - 1], c[k], (y - X[k - 1]) / (X[k] - X[k - 1] || 1));
    return c[c.length - 1];
  };
  const accAt = (y) => {
    const X = D.AX, v = D.AV;
    if (y < X[0] - 1e-6 || y > X[X.length - 1] + 1e-6) return null;
    for (let k = 1; k < X.length; k++) if (X[k] >= y) return lerp(v[k - 1], v[k], (y - X[k - 1]) / (X[k] - X[k - 1] || 1));
    return v[v.length - 1];
  };
  // Value of series s at index k in the current scale.
  const valAt = (s, k) => (S.scale === "rep" ? D.rep[s][k] : D.chain[s][k] / S.base[s]);

  /* ---------- Layout ---------- */
  let G = null;
  const layout = () => {
    const c = E.base, w = c.clientWidth, h = c.clientHeight;
    const small = w < 520;
    const pad = { l: small ? 40 : 50, r: small ? 10 : 16, t: 30, b: 24 };
    const plotW = Math.max(10, w - pad.l - pad.r), plotH = Math.max(10, h - pad.t - pad.b);
    const accH = S.on.acc ? plotH * (small ? 0.26 : 0.24) : 0, gap = S.on.acc ? 18 : 0;
    const eqTop = pad.t, eqBot = pad.t + plotH - accH - gap, aTop = eqBot + gap, aBot = pad.t + plotH;
    const [z0, z1] = S.z;
    const X = (y) => pad.l + ((y - z0) / (z1 - z0)) * plotW;
    const Yr = (y) => z0 + ((y - pad.l) / plotW) * (z1 - z0);
    G = { w, h, small, fs: small ? 10.5 : 11.5, l: pad.l, r: pad.l + plotW, plotW, eqTop, eqBot, aTop, aBot, X, Yr };
  };

  const sizeCanvas = (c) => {
    const dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return null;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext("2d");
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, h);
    return x;
  };
  const colors = () => ({
    ink: AK.css("--ink"), ink2: AK.css("--ink-2"), ink3: AK.css("--ink-3"), rule: AK.css("--rule"), paper2: AK.css("--paper-2"),
    accent: AK.css("--accent"), soft: AK.css("--accent-soft"), play: AK.css("--play"), mark: AK.css("--mark"), up: AK.css("--up"), down: AK.css("--down"),
    mono: AK.css("--mono") || "monospace",
  });

  // Visible index range, padded by one point either side so lines reach the edges.
  const visible = () => {
    const X = D.X, [z0, z1] = S.z;
    let a = 0, b = X.length - 1;
    while (a < X.length - 1 && X[a + 1] < z0) a++;
    while (b > 0 && X[b - 1] > z1) b--;
    return [a, b];
  };

  /* ---------- Base layer ---------- */
  const drawBase = () => {
    if (!D || !E) return;
    const ctx = sizeCanvas(E.base);
    if (!ctx) return;
    layout();
    const C = colors(), { w, h, fs, l, r, eqTop, eqBot, aTop, aBot, X } = G;
    const font = (wt) => { ctx.font = `${wt || 400} ${fs}px ${C.mono}`; };
    const [z0, z1] = S.z;
    S.base = { bh: chainAt("bh", z0), st: chainAt("st", z0), wi: chainAt("wi", z0) };
    const [a, b] = visible();
    const shown = ["bh", "st", "wi"].filter((s) => S.on[s]);

    // y range over what is on screen
    let lo = Infinity, hi = -Infinity;
    shown.forEach((s) => { for (let k = a; k <= b; k++) { const v = valAt(s, k); if (v < lo) lo = v; if (v > hi) hi = v; } });
    if (!isFinite(lo)) { lo = 0.9; hi = 1.1; }
    lo = Math.min(lo, 1); hi = Math.max(hi, 1);
    const span = Math.max(0.04, hi - lo);
    lo -= span * 0.08; hi += span * 0.1;
    const Y = (v) => eqBot - ((v - lo) / (hi - lo)) * (eqBot - eqTop);
    const AY = (v) => aBot - ((v - 0.25) / 0.5) * (aBot - aTop);
    G.Y = Y; G.AY = AY;
    font();

    // Window bands along the top: where each window sits in the view.
    const band = (from, to, txt, short, col, wt) => {
      const xa = Math.max(l, X(from)), xb = Math.min(r, X(to));
      if (xb - xa < 4) return;
      ctx.fillStyle = col; font(wt); ctx.textAlign = "left";
      const t = ctx.measureText(txt).width + 8 < xb - xa ? txt : ctx.measureText(short).width + 4 < xb - xa ? short : "";
      if (t) ctx.fillText(t, xa + 2, 12);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xa, 18.5); ctx.lineTo(xb, 18.5); ctx.stroke(); ctx.globalAlpha = 1;
    };
    band(D.lo, D.vEnd, "VALIDATION · USED TO TUNE", "VALIDATION", C.ink3);
    band(D.hStart, D.hi, "HOLDOUT · NEVER SEEN IN FITTING", "HOLDOUT", C.accent, 500);
    font();

    // y grid
    const steps = [0.02, 0.05, 0.1, 0.2, 0.25, 0.5];
    const room = Math.max(2, Math.floor((eqBot - eqTop) / 34));
    const st = steps.find((q) => (hi - lo) / q <= room) || 0.5;
    ctx.lineWidth = 1;
    for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) {
      const y = Math.round(Y(v)) + 0.5;
      if (y < eqTop - 1 || y > eqBot + 1) continue;
      ctx.strokeStyle = C.rule; ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.stroke();
      ctx.fillStyle = C.ink3; ctx.textAlign = "right"; ctx.fillText(pct(v - 1, st < 0.05 ? 0 : 0), l - 6, y + fs * 0.35);
    }
    const y1 = Math.round(Y(1)) + 0.5;
    ctx.strokeStyle = C.ink3; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(l, y1); ctx.lineTo(r, y1); ctx.stroke(); ctx.setLineDash([]);

    // x ticks (months)
    const months = (z1 - z0) * 12;
    const mSteps = [1, 3, 6, 12, 24];
    const ms = mSteps.find((q) => months / q <= Math.max(2, G.plotW / (G.small ? 58 : 72))) || 24;
    ctx.fillStyle = C.ink3;
    for (let m = Math.ceil(z0 * 12 - 1e-6); m <= Math.floor(z1 * 12 + 1e-6); m++) {
      if (m % ms) continue;
      const yr = m / 12, x = X(yr);
      if (x < l - 0.5 || x > r + 0.5) continue;
      const mo = ((m % 12) + 12) % 12;
      ctx.strokeStyle = C.rule;
      ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, aBot); ctx.lineTo(Math.round(x) + 0.5, aBot + 4); ctx.stroke();
      const t = ms >= 12 || mo === 0 ? String(Math.floor(yr)) : MON[mo];
      ctx.textAlign = x > r - 18 ? "right" : x < l + 18 ? "left" : "center";
      ctx.fillText(t, x, h - 6);
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(l, eqTop - 2, r - l, aBot - eqTop + 4); ctx.clip();

    // The study's own split
    const xs = X(D.SPLIT);   // the study's split, exactly where the line's handle comes home
    if (xs >= l && xs <= r) {
      ctx.strokeStyle = C.mark; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(Math.round(xs) + 0.5, eqTop); ctx.lineTo(Math.round(xs) + 0.5, aBot); ctx.stroke(); ctx.setLineDash([]);
    }

    // Accuracy panel
    if (S.on.acc) {
      const yb = Math.round(AY(0.5)) + 0.5;
      ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(l, Math.round(aTop) + 0.5); ctx.lineTo(r, Math.round(aTop) + 0.5); ctx.stroke();
      ctx.strokeStyle = C.ink3; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(l, yb); ctx.lineTo(r, yb); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.25; ctx.lineJoin = "round";
      ctx.beginPath();
      let started = false;
      D.AX.forEach((x, k) => {
        if (x < z0 - 0.1 || x > z1 + 0.1) return;
        const px = X(x), py = AY(D.AV[k]);
        if (started) ctx.lineTo(px, py); else { ctx.moveTo(px, py); started = true; }
      });
      ctx.stroke();
      if (z0 < D.AX[0] - 0.05) {   // no accuracy series is stored for the validation years
        const xe = Math.min(r, X(D.AX[0]));
        font(); ctx.fillStyle = C.ink3; ctx.textAlign = "center";
        const t = G.small ? "not stored" : "not stored for validation";
        if (xe - l > ctx.measureText(t).width + 12) ctx.fillText(t, (l + xe) / 2, AY(0.62));
      }
    }

    // Equity lines
    shown.forEach((s) => {
      const sp = SER[s];
      ctx.strokeStyle = AK.css(sp.col); ctx.lineWidth = s === "bh" ? 1.75 : 2; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.setLineDash(sp.dash || []);
      ctx.beginPath();
      for (let k = a; k <= b; k++) {
        const px = X(D.X[k]), py = Y(valAt(s, k));
        const brk = k === a || (S.scale === "rep" && D.seg[k] !== D.seg[k - 1]);
        if (brk) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
    });

    // Everything right of the dividing line is "came next": veiled, not hidden.
    const xd = X(S.div);
    if (xd < r) {
      ctx.globalAlpha = 0.62; ctx.fillStyle = C.paper2;
      ctx.fillRect(Math.max(l, xd), eqTop - 2, r - Math.max(l, xd), aBot - eqTop + 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Axis captions
    font(); ctx.fillStyle = C.ink3; ctx.textAlign = "left";
    if (S.on.acc) {
      ctx.textAlign = "right"; ctx.fillText("50%", l - 6, AY(0.5) + fs * 0.35);
      ctx.textAlign = "left"; ctx.fillText(G.small ? "60-DAY ACCURACY" : "ROLLING 60-DAY ACCURACY (HOLDOUT ONLY)", l + 2, aTop - 5);
    }
    if (!shown.length) { ctx.textAlign = "center"; ctx.fillStyle = C.ink2; ctx.fillText("Pick a series above to draw it.", (l + r) / 2, (eqTop + eqBot) / 2); }

    E.scaleNote.textContent = S.scale === "rep"
      ? "Growth of $1 from the start of each window, as in Fig. 1."
      : `Growth of $1 from the left edge of the view (${when(z0)}), the two windows joined end to end.`;
    placeSplit();
    drawOver();
    drawStrip();
  };

  /* ---------- Overlay: crosshair + brush ---------- */
  const drawOver = () => {
    if (!D || !E || !G || !G.Y) return;
    const ctx = sizeCanvas(E.over);
    if (!ctx) return;
    const C = colors(), { l, r, eqTop, aBot, X, Y, AY } = G;
    if (S.brush) {
      const xa = clamp(Math.min(S.brush.a, S.brush.b), l, r), xb = clamp(Math.max(S.brush.a, S.brush.b), l, r);
      ctx.fillStyle = C.soft; ctx.fillRect(xa, eqTop - 2, xb - xa, aBot - eqTop + 4);
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(xa) + 0.5, eqTop - 1.5, Math.round(xb - xa), aBot - eqTop + 3);
    }
    const k = S.ci;
    if (k === null || k === undefined) { E.read.classList.remove("is-on"); return; }
    const x = X(D.X[k]);
    if (x < l - 1 || x > r + 1) { E.read.classList.remove("is-on"); return; }
    ctx.strokeStyle = C.ink2; ctx.globalAlpha = 0.7; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, eqTop - 2); ctx.lineTo(Math.round(x) + 0.5, aBot); ctx.stroke();
    ctx.globalAlpha = 1;
    const dot = (px, py, col, rad) => {
      ctx.fillStyle = C.paper2; ctx.beginPath(); ctx.arc(px, py, rad + 2, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, rad, 0, 7); ctx.fill();
    };
    const lines = [];
    ["bh", "st", "wi"].forEach((s) => {
      if (!S.on[s]) return;
      const v = valAt(s, k);
      dot(x, Y(v), AK.css(SER[s].col), 3.5);
      lines.push(`<span class="sx-r-${s}"><i></i>${SER[s].name} <b>${pct(v - 1)}</b></span>`);
    });
    if (S.on.st && S.on.bh) lines.push(`<span>Gap <b>${pts(valAt("st", k) - valAt("bh", k))}</b></span>`);
    const acc = S.on.acc ? accAt(D.X[k]) : null;
    if (acc !== null) { dot(x, AY(acc), C.ink2, 2.5); lines.push(`<span>60-day accuracy <b>${Math.round(acc * 100)}%</b></span>`); }
    const seg = D.seg[k] === "v" ? "Validation" : "Holdout";
    const since = S.scale === "rep" ? (D.seg[k] === "v" ? "since Mar 2019" : "since Jan 2024") : `since ${when(S.z[0])}`;
    const html = `<span class="sx-r-h"><b>${when(D.X[k])}</b> · ${seg} · ${since}</span>${lines.join("")}${D.seg[k] === "v" ? `<span class="sx-r-n">traced from our charts, so ≈</span>` : ""}`;
    if (html !== E.read._h) { E.read.innerHTML = html; E.read._h = html; }
    E.read.classList.add("is-on");
    const cw = E.read.offsetWidth;
    const cx = x + 14 + cw <= G.w - 2 ? x + 14 : Math.max(2, x - 14 - cw);
    E.read.style.transform = `translate(${cx.toFixed(1)}px, ${(eqTop + 2).toFixed(1)}px)`;
  };

  /* ---------- Overview strip ---------- */
  const drawStrip = () => {
    if (!D || !E) return;
    const ctx = sizeCanvas(E.strip);
    if (!ctx) return;
    const C = colors(), w = E.strip.clientWidth, h = E.strip.clientHeight;
    const SX = (y) => ((y - D.lo) / (D.hi - D.lo)) * w;
    let lo = Infinity, hi = -Infinity;
    ["bh", "st"].forEach((s) => D.chain[s].forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    const SY = (v) => h - 5 - ((v - lo) / (hi - lo)) * (h - 10);
    [["bh", C.ink3], ["st", C.accent]].forEach(([s, col]) => {
      ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.85; ctx.beginPath();
      D.X.forEach((x, k) => { const px = SX(x), py = SY(D.chain[s][k]); k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    const xs = SX(D.SPLIT);
    ctx.strokeStyle = C.mark; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(Math.round(xs) + 0.5, 0); ctx.lineTo(Math.round(xs) + 0.5, h); ctx.stroke(); ctx.setLineDash([]);
    // window
    const a = SX(S.z[0]), b = SX(S.z[1]);
    E.win.style.left = a.toFixed(1) + "px"; E.win.style.width = Math.max(2, b - a).toFixed(1) + "px";
    E.h0.style.left = a.toFixed(1) + "px"; E.h1.style.left = b.toFixed(1) + "px";
    const zoomed = isZoomed();
    E.reset.disabled = !zoomed;
    fig.classList.toggle("is-zoomed", zoomed);
    const vt = `${when(S.z[0])} to ${when(S.z[1])}`;
    E.win.setAttribute("aria-valuetext", vt);
    E.win.setAttribute("aria-valuenow", S.z[0].toFixed(3));
    E.h0.setAttribute("aria-valuetext", when(S.z[0])); E.h0.setAttribute("aria-valuenow", S.z[0].toFixed(3));
    E.h1.setAttribute("aria-valuetext", when(S.z[1])); E.h1.setAttribute("aria-valuenow", S.z[1].toFixed(3));
    E.range.textContent = zoomed ? `Showing ${vt}` : "Showing everything stored";
  };

  const isZoomed = () => S.z[0] > D.lo + 1e-4 || S.z[1] < D.hi - 1e-4;
  const MIN_SPAN = 2 / 12;

  /* ---------- Zoom (animated on the shared loop's springs) ---------- */
  let zs = null;
  const zoomTo = (z, snap) => {
    let [a, b] = z;
    if (b - a < MIN_SPAN) { const m = (a + b) / 2; a = m - MIN_SPAN / 2; b = m + MIN_SPAN / 2; }
    if (a < D.lo) { b += D.lo - a; a = D.lo; }
    if (b > D.hi) { a -= b - D.hi; b = D.hi; }
    a = Math.max(D.lo, a); b = Math.min(D.hi, b);
    const from = S.z.slice(), to = [a, b];
    const d = AK.detail;
    if (zs) { zs.stop(); zs = null; }
    if (snap || reduced() || !d || !d.spring || (d.core && d.core.reduce)) { S.z = to; base.run(); return; }
    zs = d.spring({ k: 190, c: 27, from: 0, eps: 0.002, onFrame: (t) => {
      S.z = [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
      drawBase();
    } });
    zs.set(1);
  };
  const resetZoom = () => zoomTo([D.lo, D.hi]);

  /* ---------- Split handle ---------- */
  const placeSplit = () => {
    const { X, l, r, eqTop, aBot } = G;
    const xd = X(S.div), out = xd < l - 0.5 || xd > r + 0.5;
    const x = clamp(xd, l, r);
    E.split.style.transform = `translate(${x.toFixed(1)}px, ${(eqTop - 4).toFixed(1)}px)`;
    E.split.style.height = (aBot - eqTop + 8).toFixed(1) + "px";
    E.split.classList.toggle("is-out", out);
    E.split.classList.toggle("is-study", Math.abs(S.div - D.SPLIT) < 1e-6);
    E.split.setAttribute("aria-valuenow", S.div.toFixed(3));
    E.split.setAttribute("aria-valuetext", `${when(S.div)}${Math.abs(S.div - D.SPLIT) < 1e-6 ? ", where the study drew it" : ""}`);
  };
  const sides = () => {
    const d = S.div, row = (from, to) => {
      if (to - from < 0.02) return null;
      const g = (s) => chainAt(s, to) / chainAt(s, from) - 1;
      return { from, to, bh: g("bh"), st: g("st"), wi: g("wi") };
    };
    const L = row(D.lo, d), R = row(d, D.hi);
    const cell = (o, title) => {
      if (!o) return `<div class="sx-side is-empty"><span class="label">${title}</span><p>Nothing on this side.</p></div>`;
      const wi = S.on.wi ? `<li class="sx-r-wi"><i></i>What-if <b>${pct(o.wi)}</b></li>` : "";
      return `<div class="sx-side"><span class="label">${title} · ${when(o.from)} → ${when(o.to)}</span>
        <ul><li class="sx-r-bh"><i></i>Buy &amp; hold <b>${pct(o.bh)}</b></li><li class="sx-r-st"><i></i>Strategy <b>${pct(o.st)}</b></li>${wi}</ul>
        <p class="note">Gap ${pts(o.st - o.bh)}</p></div>`;
    };
    let msg;
    if (Math.abs(d - D.SPLIT) < 1e-6) msg = "This is where the study drew the line: validation on the left, the unseen holdout on the right.";
    else if (d < D.SPLIT) {
      const span = when(d) === "Dec 2023" ? "Dec 2023 now counts" : `Everything from ${when(d)} to Dec 2023 now counts`;
      msg = `You moved the line into the validation years. ${span} as “came next” — but we did see those years while tuning, so in the study they were never unseen.`;
    } else {
      const span = when(d) === "Jan 2024" ? "Jan 2024 now counts" : `Jan 2024 to ${when(d)} now counts`;
      msg = `You moved the line into the holdout. ${span} as “judged on” — in the study the model never saw those days.`;
    }
    const html = `${cell(L, "Judged on")}${cell(R, "Came next")}<p class="sx-split-msg">${msg}</p>`;
    if (html !== E.sides._h) { E.sides.innerHTML = html; E.sides._h = html; }
  };
  const setDiv = (y, snapY) => {
    let v = clamp(y, D.lo, D.hi);
    if (snapY !== false && G && Math.abs(G.X(v) - G.X(D.SPLIT)) < 9) v = D.SPLIT;
    if (v === S.div) return;
    S.div = v;
    base.run(); sidesT.run();
  };

  /* ---------- What-if ---------- */
  const renderWhatIf = () => {
    E.wOut.textContent = Math.round(S.w * 100) + "%";
    E.cOut.textContent = S.bps + " bps";
    E.fOut.textContent = Math.round(S.flip * 100) + "%";
    [E.wIn, E.cIn, E.fIn].forEach((el) => el.style.setProperty("--fill", ((el.value - el.min) / (el.max - el.min)) * 100 + "%"));
    const drag = 1 - Math.pow(1 - (S.bps / 1e4) * S.flip * S.w, 252);
    const isStudy = S.w === 1 && S.bps === 0;
    const hEnd = D.wh[D.wh.length - 1] - 1, vEnd = D.wv[D.wv.length - 1] - 1;
    const hSt = D.H.st[D.H.st.length - 1] - 1, vSt = D.V.st[D.V.st.length - 1] - 1;
    const hBh = D.H.bh[D.H.bh.length - 1] - 1;
    E.wSum.innerHTML = `
      <div><span class="label">Holdout, Jan 2024 → Jan 2026</span><b>${pct(hEnd)}</b><span class="note">strategy ${pct(hSt)} · buy &amp; hold ${pct(hBh)}</span></div>
      <div><span class="label">Validation, Mar 2019 → Dec 2023</span><b>${pct(vEnd)}</b><span class="note">strategy as traced ${pct(vSt)}</span></div>`;
    E.wMsg.textContent = isStudy
      ? "At these settings the what-if is just the strategy itself, before costs."
      : `Costs at these settings take roughly ${(drag * 100).toFixed(1)}% a year off the whole portfolio. ${S.w < 1 ? `The other ${Math.round((1 - S.w) * 100)}% sits in buy-and-hold.` : ""}`.trim();
    E.wReset.disabled = isStudy && S.flip === 0.5;

    // The best holdout gap against buy-and-hold the visitor has found this visit (their mark, in plum).
    // Only settings they chose count, so it appears after the first change.
    if (S.touched) {
      const g = hEnd - hBh;
      if (!S.best || g > S.best.g + 1e-9) S.best = { g, w: S.w, bps: S.bps, flip: S.flip, at: 0 };
      const b = S.best;
      const just = b.w === 0 ? " That one is simply buy-and-hold." : "";
      const html = `<span class="label">Best gap you&rsquo;ve found</span> <b>${pts(b.g)}</b> <span class="note">against buy &amp; hold over the holdout, at ${Math.round(b.w * 100)}% in the strategy, ${b.bps} bps, ${Math.round(b.flip * 100)}% of days changing.${just}</span>`;
      if (html !== E.best._h) {
        const better = E.best._h && g === b.g;
        E.best.innerHTML = html; E.best._h = html; E.best.hidden = false;
        if (better && !reduced()) { E.best.classList.remove("is-new"); void E.best.offsetWidth; E.best.classList.add("is-new"); }
      }
    }
  };
  const whatIfChanged = () => {
    S.w = +E.wIn.value / 100; S.bps = +E.cIn.value; S.flip = +E.fIn.value / 100;
    S.touched = true;
    rebuild();
    if (!S.on.wi) setSeries("wi", true, true);
    renderWhatIf(); base.run(); sidesT.run();
  };

  const setSeries = (s, v, quiet) => {
    S.on[s] = v;
    const b = E.series.querySelector(`[data-s="${s}"]`);
    if (b) b.setAttribute("aria-pressed", v ? "true" : "false");
    if (!quiet) { base.run(); sidesT.run(); }
  };

  /* ---------- Pointer + keyboard ---------- */
  const nearest = (y) => {
    const X = D.X, [a, b] = visible();
    let best = -1, bd = Infinity;
    for (let k = a; k <= b; k++) {
      if (X[k] < S.z[0] - 1e-9 || X[k] > S.z[1] + 1e-9) continue;
      const dd = Math.abs(X[k] - y);
      if (dd < bd) { bd = dd; best = k; }
    }
    return best < 0 ? null : best;
  };
  const localX = (e) => e.clientX - E.frame.getBoundingClientRect().left;
  const inPlot = (e) => {
    const rc = E.frame.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    return G && x >= G.l - 4 && x <= G.r + 4 && y >= G.eqTop - 8 && y <= G.aBot + 8;
  };
  const setCross = (k) => { if (k === S.ci) return; S.ci = k; over.run(); };

  let announceT = 0;
  const announce = () => {
    clearTimeout(announceT);
    announceT = setTimeout(() => {
      const k = S.ci;
      if (k === null) return;
      const parts = [`${when(D.X[k])}, ${D.seg[k] === "v" ? "validation" : "holdout"}`];
      ["bh", "st", "wi"].forEach((s) => { if (S.on[s]) parts.push(`${SER[s].name} ${pct(valAt(s, k) - 1)}`); });
      const acc = S.on.acc ? accAt(D.X[k]) : null;
      if (acc !== null) parts.push(`60-day accuracy ${Math.round(acc * 100)}%`);
      E.live.textContent = parts.join(", ") + ".";
    }, 260);
  };

  const bindExplorer = () => {
    const f = E.frame;
    let brush = null, touch = null, holdT = 0;

    on(f, "pointermove", (e) => {
      if (e.target === E.split || E.split.contains(e.target)) return;
      if (e.pointerType === "touch") {
        if (!touch) return;
        const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
        if (touch.mode === null) {
          if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { touch.mode = "scrub"; clearTimeout(holdT); }
          else if (Math.abs(dy) > 8) { touch.mode = "scroll"; clearTimeout(holdT); }
        }
        if (touch.mode === "scrub") setCross(nearest(G.Yr(localX(e))));
        if (touch.mode === "brush") { S.brush.b = localX(e); over.run(); }
        return;
      }
      if (brush) {
        const x = localX(e);
        if (!brush.on && Math.abs(x - brush.x) > 4) { brush.on = true; S.brush = { a: brush.x, b: x }; f.classList.add("is-brushing"); }
        if (brush.on) { S.brush.b = x; over.run(); }
        setCross(nearest(G.Yr(x)));
        return;
      }
      if (inPlot(e)) setCross(nearest(G.Yr(localX(e))));
      else if (!f.matches(":focus-visible")) setCross(null);
    });
    on(f, "pointerleave", (e) => { if (e.pointerType !== "touch" && !brush && !f.matches(":focus-visible")) setCross(null); });

    on(f, "pointerdown", (e) => {
      if (e.target === E.split || E.split.contains(e.target) || !G || !inPlot(e)) return;
      if (e.pointerType === "touch") {
        touch = { x: e.clientX, y: e.clientY, mode: null, id: e.pointerId };
        clearTimeout(holdT);
        holdT = setTimeout(() => {
          if (!touch || touch.mode !== null) return;
          touch.mode = "brush";
          S.brush = { a: localX({ clientX: touch.x }), b: localX({ clientX: touch.x }) };
          f.classList.add("is-brushing");
          setCross(null);
          over.run();
        }, 450);
        return;
      }
      if (e.button !== 0) return;
      brush = { x: localX(e), on: false };
      try { f.setPointerCapture(e.pointerId); } catch (_) {}
    });
    const finish = (e) => {
      clearTimeout(holdT);
      const wasBrush = (brush && brush.on) || (touch && touch.mode === "brush");
      if (wasBrush && S.brush && e.type === "pointerup") {
        const a = Math.min(S.brush.a, S.brush.b), b = Math.max(S.brush.a, S.brush.b);
        if (b - a >= 8) zoomTo([G.Yr(clamp(a, G.l, G.r)), G.Yr(clamp(b, G.l, G.r))]);
      }
      if (S.brush) { S.brush = null; over.run(); }
      f.classList.remove("is-brushing");
      brush = null; touch = null;
    };
    on(f, "pointerup", finish); on(f, "pointercancel", finish);
    on(f, "lostpointercapture", (e) => { if (brush) finish(e); });
    on(f, "contextmenu", (e) => { if (touch || S.brush) e.preventDefault(); });
    on(f, "dblclick", (e) => { if (e.target === E.split || E.split.contains(e.target)) return; if (isZoomed()) resetZoom(); });
    on(document, "pointerdown", (e) => { if (!f.contains(e.target) && S.ci !== null) setCross(null); });

    // Keyboard on the focused chart: arrows step one stored point.
    on(f, "focus", () => { if (!f.matches(":focus-visible")) return; if (S.ci === null) setCross(nearest(S.z[1])); announce(); });
    on(f, "blur", () => setCross(null));
    on(f, "keydown", (e) => {
      if (e.target !== f) return;
      const [a, b] = [nearest(S.z[0]), nearest(S.z[1])];
      if (a === null) return;
      let k = S.ci === null ? b : S.ci;
      if (e.key === "ArrowRight") k = Math.min(b, k + 1);
      else if (e.key === "ArrowLeft") k = Math.max(a, k - 1);
      else if (e.key === "Home") k = a;
      else if (e.key === "End") k = b;
      else return;
      e.preventDefault();
      setCross(k); announce();
    });

    // The dividing line
    let sd = false;
    on(E.split, "pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      sd = true; e.preventDefault(); e.stopPropagation();
      try { E.split.setPointerCapture(e.pointerId); } catch (_) {}
      E.split.classList.add("is-drag");
    });
    on(E.split, "pointermove", (e) => { if (sd) { setDiv(G.Yr(localX(e))); setCross(null); } });
    const sEnd = () => { sd = false; E.split.classList.remove("is-drag"); };
    on(E.split, "pointerup", sEnd); on(E.split, "pointercancel", sEnd); on(E.split, "lostpointercapture", sEnd);
    on(E.split, "keydown", (e) => {
      const m = 1 / 12;
      let y = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") y = S.div + m;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") y = S.div - m;
      else if (e.key === "PageUp") y = S.div + 1;
      else if (e.key === "PageDown") y = S.div - 1;
      else if (e.key === "Home") y = D.lo;
      else if (e.key === "End") y = D.hi;
      if (y === null) return;
      e.preventDefault(); e.stopPropagation();
      // Crossing the study's line by keyboard lands on it exactly.
      if ((S.div < D.SPLIT && y > D.SPLIT) || (S.div > D.SPLIT && y < D.SPLIT)) y = D.SPLIT;
      setDiv(y, false);
    });
    on(E.splitBtn, "click", () => setDiv(D.SPLIT, false));

    // Toolbar
    E.series.querySelectorAll("[data-s]").forEach((b) => on(b, "click", () => setSeries(b.dataset.s, b.getAttribute("aria-pressed") !== "true")));
    const radios = [...E.scale.querySelectorAll("[role=radio]")];
    const setScale = (v, focus) => {
      S.scale = v;
      radios.forEach((r) => { const o = r.dataset.scale === v; r.setAttribute("aria-checked", o ? "true" : "false"); r.tabIndex = o ? 0 : -1; if (o && focus) r.focus(); });
      base.run();
    };
    radios.forEach((r, i) => {
      on(r, "click", () => setScale(r.dataset.scale));
      on(r, "keydown", (e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        setScale(radios[(i + d + radios.length) % radios.length].dataset.scale, true);
      });
    });
    setScale(S.scale);
    on(E.reset, "click", () => resetZoom());

    // Overview strip: drag the window to pan, its edges to resize, or drag on the strip for a new range.
    const sx = (e) => clamp((e.clientX - E.stripWrap.getBoundingClientRect().left) / E.stripWrap.clientWidth);
    const yr = (t) => D.lo + t * (D.hi - D.lo);
    let sdrag = null;
    on(E.stripWrap, "pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      const t = sx(e), y = yr(t);
      const kind = e.target === E.h0 ? "h0" : e.target === E.h1 ? "h1" : e.target === E.win ? "pan" : "new";
      sdrag = { kind, y0: y, z: S.z.slice(), moved: false };
      try { E.stripWrap.setPointerCapture(e.pointerId); } catch (_) {}
      E.stripWrap.classList.add("is-drag");
      (kind === "new" ? E.stripWrap : e.target).focus({ preventScroll: true });
    });
    on(E.stripWrap, "pointermove", (e) => {
      if (!sdrag) return;
      const y = yr(sx(e)), dy = y - sdrag.y0;
      if (Math.abs(dy) > 0.01) sdrag.moved = true;
      const [a, b] = sdrag.z;
      if (sdrag.kind === "pan") {
        const s = b - a, na = clamp(a + dy, D.lo, D.hi - s);
        zoomTo([na, na + s], true);
      } else if (sdrag.kind === "h0") zoomTo([Math.min(y, b - MIN_SPAN), b], true);
      else if (sdrag.kind === "h1") zoomTo([a, Math.max(y, a + MIN_SPAN)], true);
      else if (sdrag.moved) zoomTo([Math.min(sdrag.y0, y), Math.max(sdrag.y0, y)], true);
    });
    const stEnd = (e) => {
      if (!sdrag) return;
      if (sdrag.kind === "new" && !sdrag.moved && e.type === "pointerup") {   // a tap centres the window there
        const s = S.z[1] - S.z[0];
        zoomTo([sdrag.y0 - s / 2, sdrag.y0 + s / 2]);
      }
      sdrag = null; E.stripWrap.classList.remove("is-drag");
    };
    on(E.stripWrap, "pointerup", stEnd); on(E.stripWrap, "pointercancel", stEnd); on(E.stripWrap, "lostpointercapture", stEnd);
    const stripKey = (el, fn) => on(el, "keydown", (e) => {
      const big = e.key === "PageUp" || e.key === "PageDown";
      const d = e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "PageUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "PageDown" ? -1 : 0;
      const end = e.key === "Home" ? -1 : e.key === "End" ? 1 : 0;
      if (!d && !end) return;
      e.preventDefault();
      fn(d * (big ? 1 : 1 / 12), end);
    });
    stripKey(E.win, (d, end) => {
      const s = S.z[1] - S.z[0];
      if (end < 0) return zoomTo([D.lo, D.lo + s], true);
      if (end > 0) return zoomTo([D.hi - s, D.hi], true);
      const na = clamp(S.z[0] + d, D.lo, D.hi - s);   // a month per arrow, a year per Page key
      zoomTo([na, na + s], true);
    });
    stripKey(E.h0, (d, end) => zoomTo([end < 0 ? D.lo : end > 0 ? S.z[1] - MIN_SPAN : Math.min(S.z[0] + d, S.z[1] - MIN_SPAN), S.z[1]], true));
    stripKey(E.h1, (d, end) => zoomTo([S.z[0], end > 0 ? D.hi : end < 0 ? S.z[0] + MIN_SPAN : Math.max(S.z[1] + d, S.z[0] + MIN_SPAN)], true));

    // What-if
    [E.wIn, E.cIn, E.fIn].forEach((el) => on(el, "input", whatIfChanged));
    on(E.wReset, "click", () => { E.wIn.value = 100; E.cIn.value = 0; E.fIn.value = 50; whatIfChanged(); });

    // Size + theme
    const ro = new ResizeObserver(() => base.run());
    ro.observe(E.frame); ro.observe(E.stripWrap);
    ac.signal.addEventListener("abort", () => ro.disconnect());
    on(window, "ak:theme", () => base.run());
    const mqDark = matchMedia("(prefers-color-scheme: dark)");
    on(mqDark, "change", () => base.run());
  };

  const base = frameTask("sentiment · explorer chart", () => drawBase());
  const over = frameTask("sentiment · crosshair", () => drawOver());
  const sidesT = frameTask("sentiment · split read-out", () => sides());

  const findEls = () => {
    const q = (s) => fig.querySelector(s);
    return {
      frame: q(".sx-frame"), base: q(".sx-base"), over: q(".sx-over"), read: q(".sx-read"),
      split: q(".sx-split"), splitBtn: q(".sx-split-reset"), sides: q(".sx-sides"),
      series: q(".sx-series"), scale: q(".sx-scale"), reset: q(".sx-reset"), scaleNote: q(".sx-scale-note"), range: q(".sx-range"),
      stripWrap: q(".sx-strip"), strip: q(".sx-strip canvas"), win: q(".sx-win"), h0: q(".sx-h0"), h1: q(".sx-h1"),
      live: q(".sx-live"), status: q(".sx-status"),
      wIn: q("#sx-w"), cIn: q("#sx-c"), fIn: q("#sx-f"), wOut: q("#sx-w-out"), cOut: q("#sx-c-out"), fOut: q("#sx-f-out"),
      wSum: q(".sx-wsum"), wMsg: q(".sx-wmsg"), wReset: q(".sx-wreset"), best: q(".sx-best"),
    };
  };

  const startExplorer = () => {
    if (!fig || !D) return;
    E = E || findEls();
    if (Object.values(E).some((v) => !v)) { console.warn("[sentiment-explore] markup incomplete"); return; }
    if (!S) {
      S = { z: [D.lo, D.hi], div: D.SPLIT, scale: "rep", on: { bh: true, st: true, wi: false, acc: true }, ci: null, brush: null,
        w: +E.wIn.value / 100, bps: +E.cIn.value, flip: +E.fIn.value / 100, base: {} };
      E.split.setAttribute("aria-valuemin", D.lo.toFixed(3));
      E.split.setAttribute("aria-valuemax", D.hi.toFixed(3));
      [E.win, E.h0, E.h1].forEach((el) => { el.setAttribute("aria-valuemin", D.lo.toFixed(3)); el.setAttribute("aria-valuemax", D.hi.toFixed(3)); });
      E.series.querySelectorAll("[data-s]").forEach((b) => { S.on[b.dataset.s] = b.getAttribute("aria-pressed") === "true"; });
    }
    rebuild();
    fig.classList.add("is-ready");
    E.status.textContent = "";
    bindExplorer();
    renderWhatIf();
    drawBase(); sides();
  };

  const failExplorer = () => {
    if (!fig) return;
    fig.classList.add("is-failed");
    const st = fig.querySelector(".sx-status");
    if (st) st.textContent = "The chart data didn’t load here. The figures above and in Fig. 1 still stand.";
  };

  /* ---------- The explorer waits behind one button ----------
     Closed by default so the page reads as a story first. Links that point into it
     ("Open it up", "Try a cost") open it on the way, and can hand focus to one control. */
  const box = document.getElementById("sx-box"), opener = document.querySelector(".sx-open");
  const setOpen = (v) => {
    if (!box || !opener) return;
    box.classList.toggle("is-open", v);
    opener.setAttribute("aria-expanded", String(v));
    opener.querySelector(".sx-open-a").innerHTML = v ? `Close the explorer <span class="sx-open-i" aria-hidden="true">↑</span>` : `Open the explorer <span class="sx-open-i" aria-hidden="true">↓</span>`;
    if (v && D && E) base.run();
  };
  const disclosure = () => {
    if (!box || !opener) return;
    on(opener, "click", () => setOpen(!box.classList.contains("is-open")));
    on(document, "click", (e) => {
      const a = e.target.closest("a[data-open-explorer]");
      if (!a) return;
      e.preventDefault();
      setOpen(true);
      const id = a.dataset.openExplorer, target = id ? document.getElementById(id) : null;
      const go = () => {
        const el = target || document.getElementById("explore");
        el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: target ? "center" : "start" });
        if (target) target.focus({ preventScroll: true });
        else opener.focus({ preventScroll: true });
        try { history.replaceState(history.state, "", "#" + (id || "explore")); } catch (_) {}
      };
      requestAnimationFrame(go);
    });
    // Anything that lands on a spot inside the closed box (a footnote's back-link to its marker, a hash
    // in the address) opens it first, then scrolls there and hands it focus.
    const inBox = (id) => { const el = id && document.getElementById(id); return el && box.contains(el) ? el : null; };
    const reveal = (el, smooth) => {
      setOpen(true);
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: smooth && !reduced() ? "smooth" : "auto", block: "center" });
        el.focus({ preventScroll: true });
      });
    };
    on(document, "click", (e) => {
      const a = e.target.closest('a.ak-fn-back[href^="#"]');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const id = a.getAttribute("href").slice(1), el = inBox(id);
      if (!el) return;
      e.preventDefault();
      reveal(el, true);
      try { history.pushState(history.state, "", "#" + id); } catch (_) {}
    });
    on(window, "hashchange", () => { const el = inBox(location.hash.slice(1)); if (el) reveal(el, false); });
    const h = location.hash.slice(1);
    if (["explore", "sx", "sx-box", "sx-c", "sx-w", "sx-f", "fnref-5"].includes(h) || inBox(h)) {
      setOpen(true);
      if (h !== "explore") requestAnimationFrame(() => { const el = document.getElementById(h); if (el) el.scrollIntoView({ block: "center" }); });
    } else setOpen(box.classList.contains("is-open"));
  };

  /* ---------- Lifecycle ---------- */
  let dataP = null;
  const start = () => {
    if (ac) return;
    ac = new AbortController();
    method();
    disclosure();
    if (!fig) return;
    if (D) { startExplorer(); return; }
    if (!dataP) dataP = fetch(AK.root + "assets/data/sentiment.json?v=2").then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
    dataP.then((j) => { D = prep(j); if (ac) startExplorer(); }).catch(failExplorer);
  };
  const stop = () => {
    if (!ac) return;
    ac.abort(); ac = null;
    clearTimeout(announceT);
    if (zs) { zs.stop(); zs = null; }
    tasks.forEach((t) => t.reset());
    if (S) { S.ci = null; S.brush = null; }
  };
  addEventListener("pagehide", stop);
  addEventListener("pageshow", (e) => { if (e.persisted) start(); });
  start();
})();
