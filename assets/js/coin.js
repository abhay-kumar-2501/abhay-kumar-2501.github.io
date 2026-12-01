/* =========================================================
   coin.js — Sentiment case, Fig. 4 "The coin test"
   Was the model's 66% stretch evidence? The visitor sets a coin's hit rate
   (the percentage in the sentence) and flips coins 522 times each. Every
   coin's rolling 60-day hit rate is drawn against the model's real one
   (rolling_accuracy in sentiment.json). Coins are simulated here, seeded,
   so the first coin is the same for everyone.
   Read-out: share of 2,000 simulated coins with a 60-day stretch at 66% or
   better (40 of 60) / 34% or worse (20 of 60), and the 95% band for the
   522-day hit rate, p ± 1.96·√(p(1−p)/522). The read-out is seeded (the same for everyone);
   the coins the visitor flips are new on every visit, and a tally keeps score of them:
   how many flipped, how many touched 66% somewhere, and the best stretch any of them had.
   The 66% rule flashes when a freshly drawn coin crosses it.
   ========================================================= */
(() => {
  const AK = window.AK;
  const root = document.getElementById("coin");
  if (!AK || !root) return;
  const { clamp, reduce } = AK;
  const N = 522, WIN = 60, MAXC = 12, SIMS = 2000, MODEL = 0.4981, LO = 0.2, HI = 0.8;

  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const dial = root.querySelector(".coin-dial");
  const readEl = document.getElementById("coin-read");
  const flipBtn = document.getElementById("coin-flip");
  const tenBtn = document.getElementById("coin-ten");
  const clearBtn = document.getElementById("coin-clear");
  const btns = root.querySelector(".coin-btns");
  const tallyEl = document.getElementById("coin-tally");
  const fig = root.querySelector(".coin-fig");
  const canvas = document.getElementById("coin-canvas");
  let p = 50, model = null, coins = [], anim = null;

  /* ---------- Statistics, cached per dial value ---------- */
  const cache = new Map();
  const stats = (pp) => {
    if (cache.has(pp)) return cache.get(pp);
    const q = pp / 100, rnd = mulberry(46500 + pp), x = new Uint8Array(N);
    let hi = 0, lo = 0;
    for (let c = 0; c < SIMS; c++) {
      let s = 0, mx = 0, mn = WIN;
      for (let i = 0; i < N; i++) {
        x[i] = rnd() < q ? 1 : 0;
        s += x[i];
        if (i >= WIN) s -= x[i - WIN];
        if (i >= WIN - 1) { if (s > mx) mx = s; if (s < mn) mn = s; }
      }
      if (mx >= 40) hi++;
      if (mn <= 20) lo++;
    }
    const r = { hi: hi / SIMS, lo: lo / SIMS };
    cache.set(pp, r);
    return r;
  };
  const band = (pp) => { const q = pp / 100, h = 1.96 * Math.sqrt(q * (1 - q) / N); return [q - h, q + h]; };
  const f1 = (v) => (v * 100).toFixed(1) + "%";

  // "1 fair coin in 4", "8 in 10", "fewer than 1 in 2,000"
  const share = (f, noun) => {
    const n = noun ? " " + noun : "";
    if (f >= 0.95) return { t: `${Math.min(99, Math.round(f * 100))}${n}${noun ? "s" : ""} in 100`, many: true };
    if (f >= 0.5) return { t: `${Math.round(f * 10)}${n}${noun ? "s" : ""} in 10`, many: true };
    if (f < 1 / SIMS) return { t: `fewer than 1${n} in 2,000`, few: true };
    return { t: `1${n} in ${Math.round(1 / f)}` };
  };
  const about = (s, bold) => {
    const t = s.few ? s.t.charAt(0).toUpperCase() + s.t.slice(1) : s.t;
    return (s.few ? "" : "About ") + (bold ? `<strong>${t}</strong>` : t);
  };
  const has = (s) => (s.many ? "have" : "has");

  const readout = () => {
    const [b0, b1] = band(p);
    const st = cache.get(p);
    let html;
    if (p === 50) {
      const h = st && share(st.hi, "fair coin"), l = st && share(st.lo);
      html = (st ? `${about(h, true)} ${has(h)} a 60-day stretch at 66% or better somewhere in 522 days. ${about(l)} ${has(l)} one at 34% or worse. ` : "")
        + `Over all 522 days a fair coin lands between ${f1(b0)} and ${f1(b1)}. The model: 49.81%.`;
    } else {
      const h = st && share(st.hi);
      const lead = st ? `${about(h, true)} of these coins ${has(h)} a 60-day stretch at 66% or better. ` : "";
      const who = p > 50 ? `A coin with a real ${p}% edge` : `A coin that is right ${p}% of the time`;
      const out = MODEL < b0 || MODEL > b1;
      html = lead + `${who} finishes between ${f1(b0)} and ${f1(b1)}. `
        + (out ? `The model&rsquo;s 49.81% is outside that. ${p > 50 ? "An edge that size would have shown." : "A flaw that size would have shown too."}`
               : `The model&rsquo;s 49.81% sits inside that, so 522 days can&rsquo;t tell the two apart.`);
    }
    readEl.innerHTML = html;
  };

  /* ---------- Coins: fixed uniforms per coin, thresholded by the dial ---------- */
  const series = (u) => {
    const q = p / 100, out = new Float32Array(N - WIN + 1);
    let s = 0;
    for (let i = 0; i < N; i++) {
      s += u[i] < q ? 1 : 0;
      if (i >= WIN) s -= u[i - WIN] < q ? 1 : 0;
      if (i >= WIN - 1) out[i - WIN + 1] = s / WIN;
    }
    return out;
  };
  // A fresh base seed per visit, so every visit flips different coins.
  let flips = 0;
  const SEED0 = (Math.random() * 2147483647) | 0;
  const all = [];          // every coin flipped this visit (its uniforms), for the tally
  const HIT = 40 / WIN - 1e-9;
  const peak = (r) => { let m = 0; for (let i = 0; i < r.length; i++) if (r[i] > m) m = r[i]; return m; };
  const addCoin = () => {
    const rnd = mulberry(SEED0 + 7919 * flips++), u = new Float32Array(N);
    for (let i = 0; i < N; i++) u[i] = rnd();
    const c = { u, r: series(u) };
    c.pk = peak(c.r);
    coins.push(c);
    all.push(c);
    if (all.length > 2000) all.shift();
    if (coins.length > MAXC) coins.shift().r = null;   // off the chart: keep its flips (for the tally), not its curve
    return c;
  };
  const tally = () => {
    if (!tallyEl) return;
    if (!all.length) { tallyEl.hidden = true; return; }
    let k = 0, best = 0;
    all.forEach((c) => { if (c.pk >= HIT) k++; if (c.pk > best) best = c.pk; });
    tallyEl.hidden = false;
    tallyEl.innerHTML = `<span class="label">Your coins:</span> <b>${flips.toLocaleString("en-US")}</b> flipped · <b class="coin-k">${k.toLocaleString("en-US")}</b> touched 66% · best <b>${Math.round(best * 100)}%</b>`;
    if (clearBtn) clearBtn.disabled = false;
  };

  /* ---------- Figure ---------- */
  let G = null;
  const draw = (k = 1) => {
    if (!canvas || !model) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const C = { ink: AK.css("--ink"), ink2: AK.css("--ink-2"), ink3: AK.css("--ink-3"), rule: AK.css("--rule"),
      play: AK.css("--play"), mark: AK.css("--mark"), mono: AK.css("--mono") || "monospace" };
    const small = w < 520, fs = small ? 10.5 : 11.5;
    ctx.font = `400 ${fs}px ${C.mono}`;
    const pad = { l: small ? 34 : 40, r: small ? 58 : 76, t: 14, b: 22 };
    const right = w - pad.r, bot = h - pad.b;
    const X = (d) => pad.l + (d / (N - 1)) * (right - pad.l);
    const Y = (v) => bot - ((clamp(v, LO, HI) - LO) / (HI - LO)) * (bot - pad.t);
    const yr0 = G.y0, yr1 = G.y1;
    const XY = (yr) => X(((yr - yr0) / (yr1 - yr0)) * (N - 1));

    // Grid: 20–80%, 50% rule dashed, 66% and 34% dotted in ochre (the thresholds the read-out counts)
    ctx.lineWidth = 1; ctx.textBaseline = "middle"; ctx.textAlign = "right";
    [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].forEach((v) => {
      const y = Math.round(Y(v)) + .5;
      ctx.strokeStyle = v === 0.5 ? C.ink3 : C.rule; ctx.setLineDash(v === 0.5 ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.fillStyle = C.ink3; ctx.fillText(Math.round(v * 100) + "%", pad.l - 6, y);
    });
    ctx.setLineDash([1, 3]); ctx.strokeStyle = C.mark;
    [0.66, 0.34].forEach((v) => { const y = Math.round(Y(v)) + .5; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(right, y); ctx.stroke(); });
    ctx.setLineDash([]);
    // The flash: a coin just crossed the 66% rule. A solid ochre band that fades over ~0.9 s.
    const fl = flashK();
    if (fl > 0) {
      const y = Math.round(Y(0.66)) + .5;
      ctx.globalAlpha = fl; ctx.strokeStyle = C.mark; ctx.lineWidth = 1 + 2.5 * fl;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
    }
    ctx.fillStyle = C.mark; ctx.textAlign = "left";
    if (fl > 0) ctx.font = `500 ${fs}px ${C.mono}`;
    ctx.fillText("66%", pad.l + 4, Y(0.66) - fs * .75);
    ctx.font = `400 ${fs}px ${C.mono}`;
    ctx.fillText("34%", pad.l + 4, Y(0.34) + fs * .75);

    // Year ticks
    ctx.fillStyle = C.ink3; ctx.textBaseline = "alphabetic";
    for (let yr = Math.ceil(yr0); yr <= yr1; yr++) {
      const x = XY(yr);
      ctx.strokeStyle = C.rule; ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, bot); ctx.lineTo(Math.round(x) + .5, bot + 5); ctx.stroke();
      ctx.textAlign = x < pad.l + 16 ? "left" : x > right - 16 ? "right" : "center";
      ctx.fillText(String(yr), x, h - 4);
    }

    // Coins (plum): newest at full strength, older ones at 25%
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    coins.forEach((c, j) => {
      const newest = j === coins.length - 1;
      const n = newest ? Math.max(2, Math.round(c.r.length * k)) : c.r.length;
      ctx.globalAlpha = newest ? 1 : 0.25; ctx.strokeStyle = C.play; ctx.lineWidth = newest ? 1.5 : 1.25;
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const x = X(i + WIN - 1), y = Y(c.r[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // The model (heavy ink line)
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.25; ctx.beginPath();
    model.forEach((r, i) => { const x = XY(r[0]), y = Y(r[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();

    // Right edge: where 95% of such coins finish over all 522 days, and the model's 49.81%
    const [b0, b1] = band(p), bx = right + 12, bw = 10;
    ctx.fillStyle = C.play; ctx.globalAlpha = 0.22; ctx.fillRect(bx, Y(b1), bw, Y(b0) - Y(b1));
    ctx.globalAlpha = 1; ctx.strokeStyle = C.play; ctx.lineWidth = 1; ctx.strokeRect(bx + .5, Math.round(Y(b1)) + .5, bw - 1, Math.round(Y(b0) - Y(b1)));
    const my = Y(MODEL);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 4, my); ctx.lineTo(bx + bw + 4, my); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(small ? "49.8" : "49.81%", bx + bw + 7, my);
    ctx.fillStyle = C.ink3; ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
    ctx.fillText("522d", bx + bw / 2, Y(b1) - 6);
  };

  // Flash timing. With reduced motion the rule still marks the moment (bold for a beat), without the fade.
  let flashT = -1e9;
  const FLASH = 900;
  const flashK = () => { const d = performance.now() - flashT; return d < 0 || d > FLASH ? 0 : reduce ? 1 : 1 - d / FLASH; };
  const flash = () => {
    flashT = performance.now();
    if (tallyEl) { tallyEl.classList.remove("is-hit"); void tallyEl.offsetWidth; tallyEl.classList.add("is-hit"); }
    if (reduce) { draw(1); setTimeout(() => draw(1), FLASH); }
  };
  // Where the newest coin first reaches 40 of 60 (as a fraction of its drawn length), or -1.
  const crossAt = (c) => { for (let i = 0; i < c.r.length; i++) if (c.r[i] >= HIT) return i / (c.r.length - 1); return -1; };

  const animateNewest = (forceFlash) => {
    const c = coins[coins.length - 1], at = c ? crossAt(c) : -1;
    if (reduce) { draw(1); if (forceFlash || at >= 0) flash(); return; }
    cancelAnimationFrame(anim);
    const t0 = performance.now();
    let flashed = false;
    if (forceFlash && at < 0) { flash(); flashed = true; }
    const step = (t) => {
      const k = clamp((t - t0) / 400);
      if (!flashed && at >= 0 && k >= at) { flashed = true; flash(); }
      draw(k);
      anim = k < 1 || flashK() > 0 ? requestAnimationFrame(step) : null;
    };
    anim = requestAnimationFrame(step);
  };

  /* ---------- The dial ---------- */
  let valEl = null;
  const setP = (v) => {
    v = clamp(Math.round(v), 40, 60);
    if (v === p) return;
    p = v;
    valEl.textContent = p + "%";
    valEl.setAttribute("aria-valuenow", p);
    valEl.setAttribute("aria-valuetext", p === 50 ? "50%, a fair coin" : p + "%");
    root.querySelectorAll(".coin-step").forEach((b) => { b.disabled = (b.dataset.d < 0 && p <= 40) || (b.dataset.d > 0 && p >= 60); });
    coins.forEach((c) => { c.r = series(c.u); });
    all.forEach((c) => { c.pk = peak(c.r || series(c.u)); });
    tally();
    stats(p);
    readout();
    cancelAnimationFrame(anim); anim = null;
    draw(1);
  };

  if (dial) {
    dial.innerHTML = `<button type="button" class="coin-step" data-d="-1" tabindex="-1" aria-hidden="true">◂</button>`
      + `<span class="coin-val" role="slider" tabindex="0" aria-label="The coin's hit rate" aria-valuemin="40" aria-valuemax="60" aria-valuenow="50" aria-valuetext="50%, a fair coin">50%</span>`
      + `<button type="button" class="coin-step" data-d="1" tabindex="-1" aria-hidden="true">▸</button>`;
    dial.classList.add("is-live");
    valEl = dial.querySelector(".coin-val");
    dial.querySelectorAll(".coin-step").forEach((b) => b.addEventListener("click", () => setP(p + +b.dataset.d)));
    valEl.addEventListener("keydown", (e) => {
      const m = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (m) { e.preventDefault(); setP(p + m); }
      else if (e.key === "Home") { e.preventDefault(); setP(40); }
      else if (e.key === "End") { e.preventDefault(); setP(60); }
    });
    // Drag the number sideways: 4 px per point.
    let d0 = null;
    valEl.addEventListener("pointerdown", (e) => { d0 = [e.clientX, p]; try { valEl.setPointerCapture(e.pointerId); } catch (_) {} valEl.classList.add("is-drag"); e.preventDefault(); valEl.focus({ preventScroll: true }); });
    valEl.addEventListener("pointermove", (e) => { if (d0) setP(d0[1] + (e.clientX - d0[0]) / 4); });
    const end = () => { d0 = null; valEl.classList.remove("is-drag"); };
    valEl.addEventListener("pointerup", end); valEl.addEventListener("pointercancel", end); valEl.addEventListener("lostpointercapture", end);
  }

  // The read-out's first numbers: computed when the browser is idle (the static text already says the same).
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => { stats(p); readout(); });

  /* ---------- Data: the model's real rolling accuracy ---------- */
  fetch(AK.root + "assets/data/sentiment.json?v=2")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j) => {
      model = j.rolling_accuracy.rows;
      const H = j.holdout.rows;
      G = { y0: 2024, y1: H[H.length - 1][0] };   // 2 Jan 2024 … Jan 2026, the 522 holdout days
      fig.hidden = false;
      if (btns) btns.hidden = false; else flipBtn.hidden = false;
      flipBtn.addEventListener("click", () => { addCoin(); tally(); animateNewest(); });
      if (tenBtn) tenBtn.addEventListener("click", () => {
        let hit = false;
        for (let n = 0; n < 10; n++) { const c = addCoin(); if (n < 9 && c.pk >= HIT) hit = true; }
        tally(); animateNewest(hit);
      });
      if (clearBtn) clearBtn.addEventListener("click", () => {
        coins = []; all.length = 0; flips = 0;
        cancelAnimationFrame(anim); anim = null; flashT = -1e9;
        tally(); clearBtn.disabled = true; draw(1);
        flipBtn.focus();
      });
      new ResizeObserver(() => draw(1)).observe(canvas.parentElement);
      addEventListener("ak:theme", () => draw(1));
      draw(1);
    })
    .catch(() => {});
})();
