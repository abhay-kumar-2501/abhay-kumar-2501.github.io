/* =========================================================
   sentiment.js — Case 02.1 "Reading the News"
   1. Sticky scroll scene: the study's validation curves (traced from our deck) and
      holdout curves (the instructor's daily results), told in four steps
      (validate → holdout → break → verdict). Data: assets/data/sentiment.json.
      Headline figures are the report's.
      1b. A playhead on that chart (scrub the revealed range; five event pins).
   2. "What the model kept": the fitted Elastic Net's 15 coefficients
      (relative magnitudes, exact signs) + a LASSO ↔ Ridge mix slider.
      Only l1_ratio = 0.95 shows the fitted result; every other setting is
      drawn as, and labelled, a conceptual illustration.
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK) return;
  const { clamp, lerp, reduce } = AK;

  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const MINUS = "−";
  const pct = (v, d = 0) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v * 100).toFixed(d) + "%";

  /* =======================================================
     1. Scene chart (traced validation, daily holdout)
     ======================================================= */
  const scene = document.getElementById("scene");
  const canvas = document.getElementById("sent-canvas");
  const fallback = document.getElementById("sent-fallback");
  const steps = scene ? [...scene.querySelectorAll(".cs-step")] : [];
  const ticks = scene ? [...scene.querySelectorAll(".cs-sent-ticks li")] : [];
  let P = reduce ? 1 : 0, stepOn = -1, D = null;

  const setStep = (n) => {
    if (n === stepOn) return;
    stepOn = n;
    steps.forEach((s, i) => s.classList.toggle("is-on", i === n));
    ticks.forEach((t, i) => t.classList.toggle("is-on", i <= n));
  };

  // Value of column c at fractional year y (linear interpolation).
  const at = (rows, c, y) => {
    if (y <= rows[0][0]) return rows[0][c];
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] >= y) {
        const a = rows[i - 1], b = rows[i];
        return lerp(a[c], b[c], (y - a[0]) / (b[0] - a[0] || 1));
      }
    }
    return rows[rows.length - 1][c];
  };
  const argExt = (rows, c, fn, from = -Infinity, to = Infinity) => {
    let best = null;
    rows.forEach((r) => { if (r[0] >= from && r[0] <= to && (!best || fn(r[c], best[c]))) best = r; });
    return best;
  };

  const prep = (j) => {
    const V = j.validation.rows, H = j.holdout.rows, A = j.rolling_accuracy.rows;
    const range = (rows) => {
      let lo = Infinity, hi = -Infinity;
      rows.forEach((r) => { lo = Math.min(lo, r[1], r[2]); hi = Math.max(hi, r[1], r[2]); });
      const s = hi - lo; return [lo - s * 0.06, hi + s * 0.1];
    };
    const sPeak = argExt(H, 2, (a, b) => a > b, 2024, 2025);
    return {
      V, H, A, R: j.holdout.reported, RV: j.validation.reported,
      AR: Object.assign({ peak: 0.66, trough: 0.33 }, j.rolling_accuracy.reported),   // the report's rounded peak/trough
      vDom: [V[0][0], V[V.length - 1][0]], hDom: [2024, H[H.length - 1][0]],
      vY: range(V), hY: range(H),
      covid: argExt(V, 1, (a, b) => a < b),                          // index trough, 2020
      sPeak, sTrough: argExt(H, 2, (a, b) => a < b, sPeak[0]),       // strategy peak → trough (Apr 2025)
      aPeak: argExt(A, 1, (a, b) => a > b), aTrough: argExt(A, 1, (a, b) => a < b),
    };
  };

  const draw = () => {
    if (!canvas || !D) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const C = {
      ink: AK.css("--ink"), ink2: AK.css("--ink-2"), ink3: AK.css("--ink-3"), rule: AK.css("--rule"),
      accent: AK.css("--accent"), soft: AK.css("--accent-soft"), up: AK.css("--up"), down: AK.css("--down"),
      paper2: AK.css("--paper-2"), mono: AK.css("--mono") || "monospace",
    };
    const small = w < 520;
    const fs = small ? 11 : 12;
    const font = (wt) => { ctx.font = `${wt || 400} ${fs}px ${C.mono}`; };

    // Stage progress
    const k1 = ease(seg(P, 0.02, 0.22));   // validation draws
    const kT = ease(seg(P, 0.28, 0.38));   // hand-over to the holdout
    const k2 = ease(seg(P, 0.38, 0.52));   // holdout to mid-2024
    const k3 = ease(seg(P, 0.56, 0.76));   // the break, to the end
    const k4 = ease(seg(P, 0.80, 0.92));   // verdict labels

    const x0 = lerp(D.vDom[0], D.hDom[0], kT), x1 = lerp(D.vDom[1] + 0.02, D.hDom[1], kT);
    const lo = lerp(D.vY[0], D.hY[0], kT), hi = lerp(D.vY[1], D.hY[1], kT);
    const vEnd = lerp(D.vDom[0], D.vDom[1], k1);
    const MID = D.aPeak[0] + 0.03;
    const hEnd = k3 > 0 ? lerp(MID, D.hDom[1], k3) : lerp(D.hDom[0], MID, k2);

    // Layout
    const pad = { l: small ? 38 : 48, r: small ? 70 : 132, t: small ? 40 : 44, b: 22 };
    const plotW = w - pad.l - pad.r, plotH = h - pad.t - pad.b;
    const accH = kT * plotH * (small ? 0.24 : 0.22), gap = kT * (small ? 18 : 24);
    const eqTop = pad.t, eqBot = pad.t + plotH - accH - gap;
    const aTop = eqBot + gap, aBot = pad.t + plotH;
    const right = pad.l + plotW;
    const X = (y) => pad.l + ((y - x0) / (x1 - x0)) * plotW;
    const Y = (v) => eqBot - ((v - lo) / (hi - lo)) * (eqBot - eqTop);
    const AY = (v) => aBot - ((v - 0.25) / 0.5) * (aBot - aTop);
    G = { x0, x1, l: pad.l, plotW, right, eqTop, aBot, accH, kT, vEnd, hEnd, X, Y, AY, w, h };
    font();
    ctx.textBaseline = "alphabetic";

    // Y gridlines + labels (growth of $1, as % change)
    ctx.lineWidth = 1;
    const stepV = (hi - lo) > 0.8 ? 0.25 : 0.2;
    for (let v = Math.ceil(lo / stepV) * stepV; v <= hi + 1e-9; v += stepV) {
      const y = Math.round(Y(v)) + .5;
      if (y < eqTop - 2) continue;
      ctx.strokeStyle = C.rule;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.fillStyle = C.ink3; ctx.textAlign = "right";
      ctx.fillText(pct(v - 1), pad.l - 6, y + fs * .35);
    }
    // $1 baseline
    const y1 = Math.round(Y(1)) + .5;
    ctx.strokeStyle = C.ink3; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(pad.l, y1); ctx.lineTo(right, y1); ctx.stroke(); ctx.setLineDash([]);

    // X year ticks
    ctx.fillStyle = C.ink3;
    for (let yr = Math.ceil(x0); yr <= Math.floor(x1 + 0.001); yr++) {
      const x = X(yr);
      if (x < pad.l - 1 || x > right + 1) continue;
      ctx.strokeStyle = C.rule;
      ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, aBot); ctx.lineTo(Math.round(x) + .5, aBot + 5); ctx.stroke();
      ctx.textAlign = x > right - 20 ? "right" : x < pad.l + 20 ? "left" : "center";
      ctx.fillText(String(yr), x, h - 4);
    }

    // Region labels
    const region = (txt, a, color, wt) => { if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = color; font(wt); ctx.textAlign = "left"; ctx.fillText(txt, pad.l, 15); };
    region(small ? "VALIDATION · 2019–23" : "VALIDATION · MAR 2019 – DEC 2023", 1 - kT, C.ink3);
    region(small ? "HOLDOUT · 522 UNSEEN DAYS" : "HOLDOUT · 522 UNSEEN DAYS · NO REFITTING", kT, C.accent, 500);
    ctx.globalAlpha = 1; font();

    // Clip series to the plot
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l, eqTop - 12, plotW + 1, aBot - eqTop + 14); ctx.clip();

    const line = (rows, c, end, color, width, Yf) => {
      if (end <= rows[0][0]) return null;
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath();
      let started = false;
      for (const r of rows) {
        if (r[0] > end) break;
        const x = X(r[0]), y = Yf(r[c]);
        started ? ctx.lineTo(x, y) : ctx.moveTo(x, y); started = true;
      }
      const tx = X(end), ty = Yf(at(rows, c, end));
      ctx.lineTo(tx, ty); ctx.stroke();
      return [tx, ty];
    };
    const tips = [];
    const dot = (x, y, color, r = 3) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    // Text on a paper-coloured backing, so a line running under a label never strikes it through.
    const backed = (txt, x, y) => {
      const m = ctx.measureText(txt).width, al = ctx.textAlign;
      const bx = al === "right" ? x - m : al === "center" ? x - m / 2 : x;
      const fill = ctx.fillStyle;
      ctx.save(); ctx.globalAlpha *= 0.9; ctx.fillStyle = C.paper2;
      ctx.fillRect(bx - 3, y - fs * 0.95, m + 6, fs * 1.3);
      ctx.restore(); ctx.fillStyle = fill; ctx.fillText(txt, x, y);
    };

    // --- Validation (fades out on the hand-over)
    const vA = 1 - kT;
    if (vA > 0.01 && k1 > 0) {
      ctx.globalAlpha = vA;
      // COVID crash marker (band under the lines, its labels over them on a backing)
      const covidOn = vEnd >= D.covid[0], cx = X(D.covid[0]);
      if (covidOn) { ctx.fillStyle = C.soft; ctx.fillRect(cx - 8, eqTop, 16, eqBot - eqTop); }
      const s = line(D.V, 2, vEnd, C.accent, 2, Y);
      const b = line(D.V, 1, vEnd, C.ink, 2, Y);
      if (covidOn) {
        ctx.fillStyle = C.ink2; ctx.textAlign = "left"; font(500);
        backed("COVID crash", cx + 12, eqTop + fs);
        font();
        ctx.fillStyle = C.ink3;
        backed(small ? "strategy rebounds" : "strategy rebounds faster", cx + 12, eqTop + fs * 2.3);
      }
      const done = k1 > 0.97;
      if (s) tips.push({ x: s[0], y: s[1], color: C.accent, a: vA, label: done ? (small ? "8.31%/yr" : "Strategy 8.31%/yr") : (small ? "Strat." : "Strategy") });
      if (b) tips.push({ x: b[0], y: b[1], color: C.ink, a: vA, bold: true, label: done ? (small ? "13.17%/yr" : "B&H 13.17%/yr") : (small ? "B&H" : "Buy & hold") });
      ctx.globalAlpha = 1;
    }

    // --- Holdout
    if (kT > 0.01) {
      ctx.globalAlpha = kT;
      const showDD = hEnd >= D.sTrough[0];
      if (showDD) {
        const px = X(D.sPeak[0]), py = Y(D.sPeak[2]), tx = X(D.sTrough[0]), ty = Y(D.sTrough[2]);
        ctx.strokeStyle = C.down; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, py); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
      }
      const s = line(D.H, 2, hEnd, C.accent, 2, Y);
      const b = line(D.H, 1, hEnd, C.ink, 2, Y);
      if (showDD) {
        const tx = X(D.sTrough[0]), ty = Y(D.sTrough[2]);
        dot(tx, ty, C.down, 3.5);
        const l1 = `${pct(D.R.strategy_mdd, 2)} ${small ? "drawdown" : "max drawdown"}`, l2 = small ? "Apr 2025" : "Apr 2025 · sell-off";
        font(500);
        const lx = Math.max(tx - 8, pad.l + 2 + Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width));
        ctx.fillStyle = C.down; ctx.textAlign = "right";
        backed(l1, lx, ty - fs * 1.5);
        font(); ctx.fillStyle = C.ink2;
        backed(l2, lx, ty - fs * 0.3);
      }
      const v = k4 > 0.5;
      if (s) tips.push({ x: s[0], y: s[1], color: C.accent, a: kT, bold: v, label: v ? pct(D.R.strategy_total, 2) : (small ? "Strat." : "Strategy") });
      if (b) tips.push({ x: b[0], y: b[1], color: C.ink, a: kT, bold: true, label: v ? pct(D.R.bh_total, 2) : (small ? "B&H" : "Buy & hold") });

      // Rolling 60-day accuracy panel
      if (accH > 8) {
        const yb = Math.round(AY(0.5)) + .5;
        ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, Math.round(aTop) + .5); ctx.lineTo(right, Math.round(aTop) + .5); ctx.stroke();
        ctx.strokeStyle = C.ink3; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(pad.l, yb); ctx.lineTo(right, yb); ctx.stroke(); ctx.setLineDash([]);
        const a = line(D.A, 1, hEnd, C.ink2, 1.25, AY);
        if (a) dot(a[0], a[1], C.ink2, 2.2);
        font(500);
        if (hEnd >= D.aPeak[0]) {
          const x = X(D.aPeak[0]), y = AY(D.aPeak[1]);
          dot(x, y, C.up, 3); ctx.fillStyle = C.up; ctx.textAlign = "left"; ctx.fillText(`≈${Math.round(D.AR.peak * 100)}%`, x + 7, y + fs * .35);
        }
        if (hEnd >= D.aTrough[0]) {
          const x = X(D.aTrough[0]), y = AY(D.aTrough[1]);
          dot(x, y, C.down, 3); ctx.fillStyle = C.down; ctx.textAlign = "left"; ctx.fillText(`≈${Math.round(D.AR.trough * 100)}%`, x + 7, y + fs * .35);
        }
        font();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Accuracy panel axis labels (outside the clip)
    if (accH > 8) {
      ctx.globalAlpha = kT; ctx.fillStyle = C.ink3; ctx.textAlign = "right"; font();
      ctx.fillText("50%", pad.l - 6, AY(0.5) + fs * .35);
      ctx.textAlign = "left";
      ctx.fillText(small ? "60-DAY ACCURACY" : "ROLLING 60-DAY ACCURACY", pad.l, aTop - 5);
      ctx.globalAlpha = 1;
    }

    // Verdict line
    if (k4 > 0) {
      ctx.globalAlpha = k4; ctx.fillStyle = C.ink; font(500); ctx.textAlign = "left";
      // Pick the longest version that fits the plot width.
      const room = plotW + pad.r - 8;
      const opts = [
        `IC ${MINUS}0.02 (t = ${MINUS}0.47) · directional accuracy 49.81% · Sharpe ${MINUS}0.41 vs 1.30`,
        `IC ${MINUS}0.02 · accuracy 49.81% · Sharpe ${MINUS}0.41 vs 1.30`,
        `IC ${MINUS}0.02 · accuracy 49.81%`,
      ];
      const txt = (small ? opts.slice(2) : opts).find((t) => ctx.measureText(t).width <= room) || opts[2];
      ctx.fillText(txt, pad.l, 15 + fs + 8);
      ctx.globalAlpha = 1; font();
    }

    // Tip dots + labels, de-overlapped vertically
    if (tips.length) {
      const gapT = fs + 5;
      tips.sort((a, b) => a.y - b.y);
      const ys = tips.map((t) => t.y);
      for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] < gapT) ys[i] = ys[i - 1] + gapT;
      const overflow = ys[ys.length - 1] - eqBot;
      if (overflow > 0) for (let i = 0; i < ys.length; i++) ys[i] -= overflow;
      tips.forEach((t, i) => {
        ctx.globalAlpha = t.a;
        dot(t.x, t.y, t.color, t.bold ? 3.2 : 2.6);
        const lx = Math.max(t.x + 10, right + 8);
        ctx.strokeStyle = t.color; ctx.lineWidth = .75; ctx.globalAlpha = t.a * .5;
        ctx.beginPath(); ctx.moveTo(t.x + 4, t.y); ctx.lineTo(lx - 3, ys[i] - fs * .35); ctx.stroke();
        ctx.globalAlpha = t.a; ctx.fillStyle = t.color; ctx.textAlign = "left";
        font(t.bold ? 500 : 400);
        ctx.fillText(t.label, lx, ys[i]);
      });
      ctx.globalAlpha = 1; font();
    }
    placeHead();
  };

  /* =======================================================
     1b. Playhead on Fig. 1: scrub the revealed part of the chart.
     DOM overlays moved by transform; the canvas is never redrawn on pointer move.
     It only travels across what the scroll has drawn, in whichever view
     (validation or holdout) the chart is showing. Once the visitor moves it,
     scrolling changes its limit, never its position.
     ======================================================= */
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const when = (y) => MON[Math.min(11, Math.floor((y % 1) * 12 + 1e-6))] + " " + Math.floor(y);
  let G = null, H = null;
  const ph = { v: null, h: null };               // visitor-set year per view; null = parked at the revealed end

  const buildHead = () => {
    const frame = canvas.parentElement;
    const layer = document.createElement("div");
    layer.className = "sp-layer";
    layer.innerHTML = `<div class="sp-line"></div><div class="sp-pins"></div>
      <span class="sp-dot sp-b"></span><span class="sp-dot sp-s"></span><span class="sp-dot sp-a"></span>
      <div class="sp-chip" aria-hidden="true"></div>
      <div class="sp-grip" role="slider" tabindex="0" aria-label="Fig. 1 date"><span aria-hidden="true">◂▸</span></div>`;
    frame.appendChild(layer);
    frame.classList.add("sp-on");
    const q = (s) => layer.querySelector(s);
    const R = D.R;
    const PINS = [
      { y: D.covid[0], v: "v", note: "COVID crash: the strategy rebounds faster" },
      { y: D.hDom[0], v: "h", note: "Holdout begins, no refitting" },
      { y: D.aPeak[0], v: "h", acc: D.AR.peak, note: `Hit rate peaks near ${Math.round(D.AR.peak * 100)}%` },
      { y: D.aTrough[0], v: "h", acc: D.AR.trough, note: `Hit rate down to about ${Math.round(D.AR.trough * 100)}%` },
      { y: D.sTrough[0], v: "h", note: `April 2025 sell-off: ${pct(R.strategy_mdd, 2)} drawdown` },
    ];
    q(".sp-pins").innerHTML = PINS.map(() => `<i class="sp-pin"></i>`).join("");
    H = { frame, layer, PINS, line: q(".sp-line"), chip: q(".sp-chip"), grip: q(".sp-grip"),
      b: q(".sp-dot.sp-b"), s: q(".sp-dot.sp-s"), a: q(".sp-dot.sp-a"), pinEls: [...layer.querySelectorAll(".sp-pin")],
      view: null, lo: 0, hi: 0, y: 0, pin: null, read: false };

    const yearAt = (clientX) => {
      const x = clientX - canvas.getBoundingClientRect().left;
      let y = G.x0 + ((x - G.l) / G.plotW) * (G.x1 - G.x0);
      const p = H.PINS.find((pn) => pn.v === H.view && pn.y <= H.hi + 1e-9 && Math.abs(G.X(pn.y) - x) <= 10);
      if (p) y = p.y;
      return clamp(y, H.lo, H.hi);
    };
    const setYear = (y, show) => { if (!H.view) return; ph[H.view] = y; if (show !== undefined) H.read = show; placeHead(); };
    let raf = 0, lastX = 0;
    const queue = (clientX) => { lastX = clientX; if (!raf) raf = requestAnimationFrame(() => { raf = 0; setYear(yearAt(lastX), true); }); };
    const inPlot = (e) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      return x >= G.l - 6 && x <= G.right + 6 && y >= G.eqTop - 12 && y <= G.h;
    };

    // Mouse and pen: hovering the plot moves the playhead.
    frame.addEventListener("pointermove", (e) => {
      if (!H.view || drag || e.pointerType === "touch") return;
      if (inPlot(e)) queue(e.clientX);
      else if (H.read) { H.read = false; placeHead(); }
    });
    frame.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !drag && document.activeElement !== H.grip) { H.read = false; placeHead(); } });

    // Touch on the plot: a horizontal drag scrubs; a vertical swipe still scrolls (touch-action: pan-y).
    let tStart = null;
    frame.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && e.target !== H.grip && H.view && inPlot(e)) tStart = [e.clientX, e.clientY, false]; });
    frame.addEventListener("pointermove", (e) => {
      if (!tStart || e.pointerType !== "touch" || drag) return;
      const dx = e.clientX - tStart[0], dy = e.clientY - tStart[1];
      if (!tStart[2] && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) tStart[2] = true;
      if (tStart[2]) queue(e.clientX);
    });
    const tEnd = () => { tStart = null; };
    frame.addEventListener("pointerup", tEnd); frame.addEventListener("pointercancel", tEnd);

    // The grip: drag it (any pointer).
    let drag = false;
    H.grip.addEventListener("pointerdown", (e) => {
      if (!H.view) return;
      drag = true; try { H.grip.setPointerCapture(e.pointerId); } catch (_) {} H.grip.classList.add("is-drag");
      e.preventDefault(); queue(e.clientX);
    });
    H.grip.addEventListener("pointermove", (e) => { if (drag) queue(e.clientX); });
    const gEnd = () => { drag = false; H.grip.classList.remove("is-drag"); };
    H.grip.addEventListener("pointerup", gEnd); H.grip.addEventListener("pointercancel", gEnd);
    H.grip.addEventListener("lostpointercapture", gEnd);

    // A tap elsewhere puts the read-out away (touch leaves it up after a drag).
    document.addEventListener("pointerdown", (e) => { if (H.read && !frame.contains(e.target)) { H.read = false; placeHead(); } });

    // Keyboard: arrows step one stored row (a traced point in validation, a trading day in the holdout), Home/End jump, PageUp/PageDown jump between pins.
    H.grip.addEventListener("focus", () => { if (H.grip.matches(":focus-visible")) { H.read = true; placeHead(); } });
    H.grip.addEventListener("blur", () => { H.read = false; placeHead(); });
    H.grip.addEventListener("keydown", (e) => {
      if (!H.view) return;
      const rows = H.view === "v" ? D.V : D.H;
      const stops = [H.lo, ...rows.map((r) => r[0]).filter((y) => y > H.lo + 1e-9 && y < H.hi - 1e-9), H.hi];
      let i = 0;
      stops.forEach((s, j) => { if (Math.abs(s - H.y) < Math.abs(stops[i] - H.y)) i = j; });
      const pins = H.PINS.filter((p) => p.v === H.view && p.y >= H.lo - 1e-9 && p.y <= H.hi + 1e-9).map((p) => p.y);
      let y = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") y = stops[Math.min(stops.length - 1, i + 1)];
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") y = stops[Math.max(0, i - 1)];
      else if (e.key === "Home") y = H.lo;
      else if (e.key === "End") y = H.hi;
      else if (e.key === "PageUp") { const n = pins.find((p) => p > H.y + 1e-6); y = n === undefined ? H.hi : n; }
      else if (e.key === "PageDown") { const n = pins.filter((p) => p < H.y - 1e-6).pop(); y = n === undefined ? H.lo : n; }
      if (y === null) return;
      e.preventDefault();
      setYear(y, true);
    });
  };

  // Position everything for the current geometry and playhead year.
  function placeHead() {
    if (!H || !G) return;
    const { layer, line, chip, grip } = H;
    const view = G.kT === 0 ? "v" : G.kT === 1 ? "h" : null;
    const lo = view === "v" ? D.vDom[0] : D.hDom[0], hi = view === "v" ? G.vEnd : G.hEnd;
    if (!view || hi - lo < 0.02) { H.view = null; layer.classList.add("is-off"); grip.tabIndex = -1; return; }
    layer.classList.remove("is-off"); grip.tabIndex = 0;
    H.view = view; H.lo = lo; H.hi = hi;
    const y = ph[view] === null ? hi : clamp(ph[view], lo, hi);
    H.y = y;
    const rows = view === "v" ? D.V : D.H;
    const x = G.X(y), top = G.eqTop - 6, bot = G.aBot;
    const tr = (el, px, py) => { el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; };
    line.style.height = (bot - top) + "px"; tr(line, x, top);
    tr(H.b, x, G.Y(at(rows, 1, y)));
    tr(H.s, x, G.Y(at(rows, 2, y)));
    const hasAcc = view === "h" && G.accH > 8 && y >= D.A[0][0];
    H.a.hidden = !hasAcc;
    if (hasAcc) tr(H.a, x, G.AY(at(D.A, 1, y)));
    tr(grip, x, bot);
    H.PINS.forEach((p, i) => {
      const on = p.v === view && p.y >= lo - 1e-9 && p.y <= hi + 1e-9;
      H.pinEls[i].hidden = !on;
      if (on) tr(H.pinEls[i], G.X(p.y), bot);
    });

    // Read-out. At the far end print the report's figures to two decimals (the daily data ends on the same values).
    const pin = H.PINS.find((p) => p.v === view && Math.abs(p.y - y) < 1e-6);
    const end = view === "h" && y >= D.hDom[1] - 1e-6;
    const bh = end ? D.R.bh_total : at(rows, 1, y) - 1, st = end ? D.R.strategy_total : at(rows, 2, y) - 1;
    const d = end ? 2 : 0;
    const apart = Math.abs(+(bh * 100).toFixed(d) - +(st * 100).toFixed(d));   // from the printed figures, so the sum reads right
    const l1 = when(y) + (pin ? " · " + pin.note : "");
    const l2 = `Buy & hold ${pct(bh, d)} · Strategy ${pct(st, d)}`;
    const l3 = `${apart.toFixed(d)} ${apart.toFixed(d) === "1" ? "point" : "points"} apart` + (hasAcc ? ` · 60-day accuracy ${Math.round((pin && pin.acc != null ? pin.acc : at(D.A, 1, y)) * 100)}%` : "");
    const txt = [l1, l2, l3].join(" · ");
    if (txt !== H.txt) {
      H.txt = txt;
      chip.innerHTML = `<b>${l1}</b><span>${l2}</span><span>${l3}</span>`;
      grip.setAttribute("aria-valuetext", txt);
      grip.setAttribute("aria-valuemin", lo.toFixed(3)); grip.setAttribute("aria-valuemax", hi.toFixed(3)); grip.setAttribute("aria-valuenow", y.toFixed(3));
    }
    layer.classList.toggle("is-read", H.read);
    layer.classList.toggle("is-pin", !!pin);
    if (H.read) {
      // The chart's own labels sit where the lines end, at or right of the playhead (and in the label
      // column past the plot), so the read-out goes on the playhead's left whenever it fits there.
      // Near the left edge it flips right, but never past the plot into the label column.
      const cw = chip.offsetWidth;
      const left = x - 12 - cw;
      const cx = left >= 4 ? left : Math.min(x + 12, Math.max(4, G.right - cw));
      tr(chip, cx, G.eqTop + 2);
      layer.classList.toggle("is-flip", left < 4);
    }
  }

  if (scene && canvas) {
    if (reduce) {
      scene.classList.add("is-static");
      steps.forEach((s) => s.classList.add("is-on"));
      ticks.forEach((t) => t.classList.add("is-on"));
      scene.querySelector(".cs-steps").removeAttribute("aria-live");
      P = 1;
    } else {
      // Phones held upright: the scene stops pinning the whole screen. The chart alone sticks
      // under the header and the four steps scroll past it as ordinary text; each step's own
      // position drives its stretch of the chart.
      const B = [0, 0.27, 0.55, 0.78, 1];
      const flowQ = matchMedia("(max-width: 800px) and (orientation: portrait)");
      const flowP = () => {
        const line = innerHeight * 0.8;   // a step takes over once it is well into view below the chart
        let i = -1;
        steps.forEach((s, k) => { if (s.getBoundingClientRect().top < line) i = k; });
        if (i < 0) return { p: 0, n: 0 };
        const r = steps[i].getBoundingClientRect();
        const t = clamp((line - r.top) / Math.max(1, r.height * 0.6));   // its stretch of the chart is done before it scrolls under
        return { p: B[i] + t * (B[i + 1] - B[i]), n: i };
      };
      const onP = (p) => {
        if (stepOn === 99) return;
        if (flowQ.matches) {
          const f = p >= 0.999 ? { p: 1, n: 3 } : flowP();
          P = f.p; setStep(f.n);
        } else {
          P = p;
          setStep(p < 0.27 ? 0 : p < 0.55 ? 1 : p < 0.78 ? 2 : 3);
        }
        draw();
      };
      const syncFlow = () => { scene.classList.toggle("is-flow", flowQ.matches); };
      syncFlow();
      flowQ.addEventListener("change", syncFlow);
      AK.onScene(scene, onP);
    }
    const ro = new ResizeObserver(() => draw());
    ro.observe(canvas.parentElement);
    addEventListener("ak:theme", draw);
  }

  /* =======================================================
     2. What the model kept — real coefficients
     ======================================================= */
  // Relative coefficients (largest = market_sentiment = −1). Signs exact.
  // Overwritten from sentiment.json when it loads; kept here so the figure works offline.
  const FEATS = [
    ["market_sentiment", -1.0, "Tone of market news", "Positive market news is already priced in. The model bets against it: the brighter the coverage, the weaker the next day it expects."],
    ["prob_pos_minus_neg", -0.27, "Positive vs negative probability", "The same bet against good news, read from how confidently stories score positive versus negative."],
    ["fed_sentiment", 0.22, "Tone of Fed coverage", "Coverage of the Federal Reserve carries a little information: the one kept topic whose tone leans the same way as the next day’s return."],
    ["std_sentiment", -0.19, "Disagreement across stories", "Days when stories disagree carry an uncertainty discount: the more split the coverage, the less the model expects."],
    ["log_story_count", 0.13, "Number of stories (log)", "Busy news days show a slight momentum effect."],
    ["sentiment_change_1d", -0.04, "One-day change in tone", "Sharp improvements in tone tend to fade back (mean-revert). The smallest weight the model kept."],
    // The nine the penalty zeroed: plain names read from the variable names themselves.
    ["mean_sentiment", 0, "Average tone of the day"], ["sentiment_momentum_5d", 0, "Five-day trend in tone"],
    ["volume_surprise", 0, "Unusually many or few stories"], ["pct_positive_minus_negative", 0, "Share positive vs negative"],
    ["skew_sentiment", 0, "Lopsidedness of tone"], ["confidence_weighted_sentiment", 0, "Tone, weighted by confidence"],
    ["sentiment_momentum_20d", 0, "Twenty-day trend in tone"], ["pct_new_stories", 0, "Share of stories that are new"],
    ["novelty_filtered_sentiment", 0, "Tone of new stories only"],
  ];
  const ZERO_TEXT = "Set to exactly zero by the LASSO (L1) penalty. At our tuned settings the model ignores it.";

  const barsEl = document.getElementById("reg-bars");
  const range = document.getElementById("mix");
  const out = document.getElementById("mix-out");
  const mode = document.getElementById("mix-mode");
  const panel = document.getElementById("reg-panel");
  const explain = document.getElementById("feat-explain");
  const nzEl = document.getElementById("reg-nz"), nzL = document.getElementById("reg-nz-l");
  const zEl = document.getElementById("reg-zero"), zL = document.getElementById("reg-zero-l");
  const featCue = document.getElementById("feat-cue");
  const FIT = 95;

  let rows = [], selected = 0, inl = null;
  const wide = matchMedia("(min-width: 901px)");
  const fmt = (v) => (v === 0 ? "0" : (v > 0 ? "+" : MINUS) + Math.abs(v).toFixed(2));

  const build = () => {
    if (!barsEl) return;
    barsEl.innerHTML = FEATS.map(([name, v, plain], i) => {
      const side = v > 0 ? "pos" : "neg";
      const kept = v !== 0;
      return `<li class="${kept ? "" : "is-zero"}"><button type="button" class="cs-sent-feat" data-i="${i}" aria-pressed="${i === selected}"
        aria-label="${plain || name} (${name}): ${kept ? (v > 0 ? "positive" : "negative") + ", relative weight " + Math.abs(v).toFixed(2) : "zeroed"}">
        <span class="k"><span class="k-p">${plain || name}</span><span class="k-raw">${name}</span></span>
        <span class="cs-sent-track">${kept ? `<span class="ghost ${side}" style="width:${Math.abs(v) * 50}%"></span>` : ""}<span class="bar ${kept ? side : "mid"}"></span></span>
        <span class="v">${fmt(v)}</span></button></li>`;
    }).join("");
    rows = [...barsEl.children];
    // On a phone the explanation reads in place, under the row that was tapped (CSS shows it below 900px).
    inl = document.createElement("li");
    inl.className = "cs-sent-inl";
    inl.innerHTML = `<span class="label" data-x="tag"></span><p data-x="text"></p>`;
    rows.forEach((li) => {
      const b = li.querySelector("button");
      const i = +b.dataset.i;
      // Hover reads a row only where the explanation sits beside the bars (not where it opens inside the list).
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && wide.matches) select(i); });
      b.addEventListener("focus", () => select(i));
      b.addEventListener("click", () => select(i));
    });
  };

  const select = (i) => {
    if (!explain) return;
    selected = i;
    const [name, v, plain, text] = FEATS[i];
    rows.forEach((li, j) => { li.classList.toggle("is-sel", j === i); li.querySelector("button").setAttribute("aria-pressed", j === i ? "true" : "false"); });
    const tag = v === 0 ? "Zeroed · weight 0" : `Kept · ${v > 0 ? "positive" : "negative"} · ${fmt(v)}`;
    explain.querySelector('[data-x="tag"]').textContent = tag;
    explain.querySelector('[data-x="title"]').textContent = plain || name;
    explain.querySelector('[data-x="text"]').textContent = text || ZERO_TEXT;
    explain.classList.toggle("is-zero", v === 0);
    if (inl) {
      inl.querySelector('[data-x="tag"]').textContent = tag;
      inl.querySelector('[data-x="text"]').textContent = text || ZERO_TEXT;
      inl.classList.toggle("is-zero", v === 0);
      rows[i].after(inl);
    }
    if (featCue && !featCue.classList.contains("is-gone") && i !== 0) { featCue.classList.add("is-gone"); setTimeout(() => featCue.remove(), 600); }
  };

  // Mix slider. l = l1_ratio in [0, 1]. Only l = 0.95 is a fitted result.
  const render = (val) => {
    if (!rows.length) return;
    const l = val / 100, fitted = val === FIT;
    panel.classList.toggle("is-concept", !fitted);
    FEATS.forEach(([, v], i) => {
      const bar = rows[i].querySelector(".bar");
      let mag;
      if (fitted) mag = Math.abs(v);
      else if (val < FIT) {                       // toward Ridge: weights shrink and spread, nothing hits zero
        const t = (0.95 - l) / 0.95;
        mag = v !== 0 ? Math.abs(v) * (1 - 0.35 * t) : 0.12 * t;
      } else {                                    // past our fit, toward pure LASSO: the weakest weight goes to zero
        const t = (l - 0.95) / 0.05;
        mag = v !== 0 ? Math.max(0, Math.abs(v) - 0.06 * t) : 0;
      }
      bar.style.transform = `scaleX(${mag.toFixed(4)})`;
    });
    out.textContent = l.toFixed(2);
    range.style.setProperty("--fill", val + "%");
    range.setAttribute("aria-valuetext", `l1_ratio ${l.toFixed(2)}${fitted ? ", our fitted model" : ", conceptual illustration"}`);
    if (fitted) {
      mode.textContent = "Fitted result at our l1_ratio of 0.95.";
      nzEl.textContent = "6/15"; nzL.textContent = "Features kept";
      zEl.textContent = "9"; zL.textContent = "Set to zero";
    } else {
      mode.textContent = val < FIT
        ? "Conceptual illustration — not a fitted result. More Ridge shrinks weights and spreads them; nothing reaches zero. The bars are faded; the gray ones have no estimated sign. Dashed outlines are our fit."
        : "Conceptual illustration — not a fitted result. Pure LASSO would push the weakest remaining weights to zero.";
      nzEl.textContent = "—"; nzL.textContent = "Not fitted here";
      zEl.textContent = "—"; zL.textContent = "Concept only";
    }
  };

  build();
  // The mix slider is a "what would change" aside, so it waits behind an Adjust button.
  // Closing it puts the figure back on the fitted result.
  const adjust = document.querySelector(".cs-sent-adjust"), mixBox = document.getElementById("mix-box");
  if (adjust && mixBox && range) {
    mixBox.hidden = true;
    adjust.addEventListener("click", () => {
      const open = mixBox.hidden;
      mixBox.hidden = !open;
      adjust.setAttribute("aria-expanded", String(open));
      adjust.textContent = open ? "Done adjusting" : "Adjust the LASSO ↔ Ridge mix";
      adjust.classList.toggle("is-open", open);
      if (open) {
        range.focus({ preventScroll: true });
        if (!reduce) { range.classList.add("is-nudge"); setTimeout(() => range.classList.remove("is-nudge"), 2400); }
      } else if (+range.value !== FIT) { range.value = FIT; render(FIT); }
    });
  }
  if (rows.length) {
    select(0);
    range.addEventListener("input", () => render(+range.value));
    render(+range.value);

    // Intro: on first view, bars grow from zero to the fitted values.
    const reg = document.querySelector(".cs-sent-reg");
    if (!reduce && reg) {
      rows.forEach((li) => { li.querySelector(".bar").style.transform = "scaleX(0)"; });
      reg.addEventListener("ak:in", () => setTimeout(() => render(+range.value), 300), { once: true });
      let touched = false;
      range.addEventListener("pointerdown", () => { touched = true; range.classList.remove("is-nudge"); });
      reg.addEventListener("ak:in", () => setTimeout(() => {
        if (touched || (mixBox && mixBox.hidden)) return;
        range.classList.add("is-nudge"); setTimeout(() => range.classList.remove("is-nudge"), 3400);
      }, 1600), { once: true });
    }
  }

  /* =======================================================
     4. The four headline figures: each label opens a paper slip with the
        figure's source (the data-prov attributes already on the number),
        the same idea as the source tabs on Home's figure tiles.
     ======================================================= */
  const slips = [];
  const closeSlips = (except) => slips.forEach((s) => { if (s !== except) s.set(false); });
  document.querySelectorAll(".cs-sent-facts li").forEach((li, n) => {
    const src = li.querySelector("[data-prov]"), lab = li.querySelector(".label");
    if (!src || !lab) return;
    const id = "cs-slip-" + (n + 1), num = src.textContent.trim();
    const b = document.createElement("button");
    b.type = "button"; b.className = "cs-fact-l label";
    b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", id);
    b.innerHTML = `<span class="cs-fact-t"></span><span class="cs-fact-src">Source <span aria-hidden="true">↓</span></span>`;
    b.querySelector(".cs-fact-t").textContent = lab.textContent;
    if (!src.dataset.scrubLabel) src.dataset.scrubLabel = lab.textContent.trim();   // detail.js names the figure by this while it is dragged
    lab.replaceWith(b);
    const slip = document.createElement("div");
    slip.className = "cs-fact-slip"; slip.id = id; slip.hidden = true;
    slip.setAttribute("role", "region"); slip.setAttribute("aria-label", `Where ${num} comes from`);
    slip.innerHTML = `<span class="label">Where <span class="cs-fact-n"></span> comes from</span><p></p>`;
    slip.querySelector(".cs-fact-n").textContent = num;
    slip.querySelector("p").textContent = src.dataset.prov;
    const h = src.dataset.provHref || "";
    if (h) {
      const a = document.createElement("a");
      a.className = "link-u";
      a.href = h.startsWith("work/sentiment.html#") ? h.slice(h.indexOf("#")) : AK.root + h;
      a.innerHTML = `<span></span> <span aria-hidden="true">${h.includes("#") ? "→" : "↗"}</span>`;
      a.firstChild.textContent = src.dataset.provLink || "See it in context";
      a.addEventListener("click", () => s.set(false));
      slip.append(a);
    }
    li.classList.add("has-slip");
    li.append(slip);
    let t = 0;
    const s = {
      open: false,
      set(on) {
        if (on === s.open) return;
        s.open = on;
        clearTimeout(t);
        b.setAttribute("aria-expanded", String(on));
        li.classList.toggle("is-slip", on);
        if (on) { slip.hidden = false; requestAnimationFrame(() => slip.classList.add("is-open")); }
        else { slip.classList.remove("is-open"); t = setTimeout(() => { slip.hidden = true; }, reduce ? 0 : 220); }
      },
    };
    slips.push(s);
    b.addEventListener("click", () => { closeSlips(s); s.set(!s.open); });
  });
  if (slips.length) {
    document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".cs-sent-facts li.has-slip")) closeSlips(); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const open = slips.find((s) => s.open);
      if (!open) return;
      const li = document.activeElement && document.activeElement.closest(".cs-sent-facts li");
      closeSlips();
      if (li) { const b = li.querySelector(".cs-fact-l"); if (b) b.focus(); }
    });
  }

  /* =======================================================
     5. Copy the email (the address itself is not printed on the page)
     ======================================================= */
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.append(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  };
  let sayEl = null;
  document.querySelectorAll(".copy-mail").forEach((b) => {
    let t = 0;
    b.addEventListener("click", async () => {
      const ok = AK.EMAIL ? await copyText(AK.EMAIL) : false;
      b.classList.remove("is-done", "is-fail");
      void b.offsetWidth;
      b.classList.add(ok ? "is-done" : "is-fail");
      if (!sayEl) { sayEl = document.createElement("p"); sayEl.className = "sr-only"; sayEl.setAttribute("aria-live", "polite"); document.body.append(sayEl); }
      sayEl.textContent = ok ? "Email address copied." : "Couldn’t copy here. The link opens your mail app instead.";
      clearTimeout(t);
      t = setTimeout(() => b.classList.remove("is-done", "is-fail"), ok ? 2600 : 1800);
    });
  });

  /* =======================================================
     3. Data
     ======================================================= */
  const fail = () => {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    if (scene) {   // no chart to scroll: lay the four steps out as plain text
      scene.classList.add("is-nodata", "is-static");
      steps.forEach((s) => s.classList.add("is-on"));
      ticks.forEach((t) => t.classList.add("is-on"));
      const live = scene.querySelector(".cs-steps"); if (live) live.removeAttribute("aria-live");
      stepOn = 99;
    }
  };
  fetch(AK.root + "assets/data/sentiment.json?v=2")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j) => {
      D = prep(j);
      if (canvas && !H) buildHead();
      // Keep the coefficient figure in sync with the data file.
      const rel = new Map((j.model && j.model.coefficients_relative) || []);
      let changed = false;
      FEATS.forEach((f) => { if (rel.has(f[0]) && rel.get(f[0]) !== f[1]) { f[1] = rel.get(f[0]); changed = true; } });
      if (changed && rows.length) { build(); select(selected); render(+range.value); }
      draw();
    })
    .catch(fail);
})();
