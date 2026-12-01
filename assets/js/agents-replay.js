/* =========================================================
   Case 02.2: replay, an ILLUSTRATIVE pricing game you can scrub
   Four agents post prices for 24 rounds. Buyers choose by a logit demand curve; each round an
   agent moves part of the way (the learning rate) toward its best reply to the rival prices it
   remembers (the memory). A1 and A2 see rivals' prices exactly; A3 and A4 see them through noise
   (the information gap). Seeded, so the same seed and assumptions always replay the same way.
   This is a toy written for this page: not the research code, its data or its results.
   It starts paused at the opening prices. By default only the chart, Play and the seed show;
   "More controls" opens the rest (step, scrub, speed, the market panel, the assumptions).
   On phones the transport docks to the bottom of the figure with a 40px mini-chart.
   ========================================================= */
(() => {
  "use strict";
  const AK = window.AK;
  const fig = document.getElementById("ag-rp");
  if (!AK || !fig || !window.AgChart) return;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const pad2 = (n) => String(n).padStart(2, "0");
  const reduceNow = () => (AK.detail ? !!AK.detail.core.reduce : !!AK.reduce);

  // ---- One shared frame loop: AK.detail's when it is there, a small stand-in until it is ----
  const own = new Set();
  let ownRaf = 0, ownLast = 0;
  const ownLoop = (now) => {
    const dt = Math.min(0.064, Math.max(0.001, (now - ownLast) / 1000)); ownLast = now;
    for (const f of [...own]) { let keep = false; try { keep = f(dt, now); } catch (e) { console.error(e); } if (!keep) own.delete(f); }
    ownRaf = own.size ? requestAnimationFrame(ownLoop) : 0;
  };
  const wake = (f, name) => {
    if (AK.detail && !own.has(f)) { AK.detail.wake(f, name); return; }
    own.add(f);
    if (!ownRaf) { ownLast = performance.now(); ownRaf = requestAnimationFrame(ownLoop); }
  };
  const sleep = (f) => { own.delete(f); if (AK.detail) AK.detail.sleep(f); };

  // ---- Seeded randomness ----
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (rnd) => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  // Unsigned before the modulo (a signed XOR can go negative): seeds stay in 1000–99999.
  const nextSeed = (s) => 1000 + ((((Math.imul(s ^ 0x9e3779b9, 2654435761) >>> 0) ^ (s >>> 3)) >>> 0) % 99000);

  /* =======================================================
     The illustrative model
     ======================================================= */
  const N = 24, Q = 14, M = 100;                       // rounds, product "quality" anchor, buyers per round
  const DEF = { lr: 0.35, mem: 2, alpha: 0.6, cost: 6, gap: 0.5 };
  const AG = [
    { id: "A1", informed: true, color: "--ag-1" }, { id: "A2", informed: true, color: "--ag-2" },
    { id: "A3", informed: false, color: "--ag-3" }, { id: "A4", informed: false, color: "--ag-4" },
  ];
  const shareOf = (p, alpha) => {
    const e = p.map((x) => Math.exp(alpha * (Q - x)));
    const d = 1 + e.reduce((s, x) => s + x, 0);        // the 1 is buyers who skip the market
    return e.map((x) => x / d);
  };
  const argmax = (f, a, b) => {                          // golden-section search (profit is single-peaked here)
    const g = 0.6180339887;
    let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (let k = 0; k < 48; k++) {
      if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
    }
    return (a + b) / 2;
  };
  const bestReply = (i, rivals, P) => argmax((x) => { const p = rivals.slice(); p[i] = x; return (x - P.cost) * shareOf(p, P.alpha)[i]; }, P.cost, P.cost + 40);
  const benchmarks = (P) => {
    let p = [P.cost + 2, P.cost + 2, P.cost + 2, P.cost + 2];
    for (let k = 0; k < 60; k++) { const b = bestReply(0, p, P); p = p.map((x) => lerp(x, b, 0.6)); }
    const jp = argmax((x) => (x - P.cost) * shareOf([x, x, x, x], P.alpha)[0], P.cost, P.cost + 40);
    return { nash: p[0], jp };
  };

  const simulate = (seed, P) => {
    const rnd = mulberry(seed);
    const B = benchmarks(P);
    const span = Math.max(0.6, B.jp - B.nash);
    // Draw every random number up front in a fixed order, so changing an assumption changes the
    // dynamics but not the luck.
    const start = AG.map(() => rnd());
    const nObs = [], nOwn = [];
    for (let t = 0; t <= N; t++) { nObs.push(AG.map(() => AG.map(() => gauss(rnd)))); nOwn.push(AG.map(() => gauss(rnd))); }
    const p = [AG.map((a, i) => B.nash + span * (0.3 + 0.75 * start[i]))];
    const seen = (t) => AG.map((a, i) => AG.map((b, j) => (i === j || a.informed ? p[t][j] : p[t][j] + nObs[t][i][j] * P.gap * 1.6)));
    const obs = [seen(0)];
    for (let t = 1; t <= N; t++) {
      const row = AG.map((a, i) => {
        const k0 = Math.max(0, t - P.mem);
        const guess = AG.map((b, j) => { if (j === i) return p[t - 1][i]; let s = 0, c = 0; for (let u = k0; u < t; u++) { s += obs[u][i][j]; c++; } return s / c; });
        const br = bestReply(i, guess, P);
        return clamp(p[t - 1][i] + P.lr * (br - p[t - 1][i]) + nOwn[t][i] * 0.12, P.cost + 0.05, P.cost + 40);
      });
      p.push(row);
      obs.push(seen(t));
    }
    const rounds = p.map((row) => { const s = shareOf(row, P.alpha); return { p: row, u: s.map((x) => x * M), pi: row.map((x, i) => (x - P.cost) * s[i] * M) }; });
    const all = (k) => rounds.flatMap((r) => r[k]);
    return { rounds, nash: B.nash, jp: B.jp, cost: P.cost, maxP: Math.max(B.jp, ...all("p")), maxU: Math.max(...all("u")), maxPi: Math.max(...all("pi")) };
  };

  /* =======================================================
     State + DOM
     ======================================================= */
  const P = { ...DEF };
  let seed = 2026, sim = simulate(seed, P);
  let t = 0, playing = false, speed = 1, visible = false, played = false, pulsed = false, acc = 0, metric = "p";
  const SEC = 0.95;                                      // seconds per round at 1×

  const q = (s) => fig.querySelector(s);
  const playBtn = q(".ag-tp-play"), backBtn = q('[data-tp="back"]'), fwdBtn = q('[data-tp="fwd"]');
  const scrub = q("#ag-rp-t"), tOut = q(".ag-tp-out"), ticks = q(".ag-tp-ticks");
  const seedOut = q("[data-seed]"), seedBtn = q(".ag-rp-seed"), live = q(".ag-rp-live");
  const mkRound = q('[data-mk="round"]'), mkRows = q(".ag-mk-rows"), mkSum = {};
  fig.querySelectorAll("[data-sum]").forEach((el) => (mkSum[el.dataset.sum] = el));

  // Ticks under the scrubber, one per round
  if (ticks) ticks.innerHTML = Array.from({ length: N + 1 }, (_, i) => `<i style="left:${(i / N) * 100}%"${i % 4 === 0 ? ' class="is-major"' : ""}></i>`).join("");

  // ---- Chart ----
  const chart = window.AgChart(q(".ag-rp-chart"), {
    label: "Line chart: each agent's price in every round of the illustrative replay, with reference prices.",
    series: [
      ...AG.map((a, k) => ({ id: a.id, label: a.id, color: a.color, dash: a.informed ? null : [5, 3], width: 1.7, get: (i) => (sim.rounds[i] ? sim.rounds[i].p[k] : NaN) })),
      { id: "jp", label: "Joint-profit", short: "JOINT", color: "--ink-3", ref: true, dash: [1, 4], get: () => sim.jp },
      { id: "nash", label: "Competitive", short: "COMPET.", color: "--ink-3", ref: true, dash: [5, 4], get: () => sim.nash },
      { id: "cost", label: "Cost", short: "COST", color: "--ink-3", ref: true, dash: [1, 2], on: false, get: () => sim.cost },
    ],
    extent: () => ({ last: tEff(), lo: 0, hi: N, max: N }),
    xName: (i) => (i === 0 ? "Opening prices" : `Round ${i}`),
    xTick: (i) => `R${i}`,
    yFmt: (v) => v.toFixed(2),
    idle: "Point at a round",
    minSpan: 1.5,
    minZoom: 3,
    help: "Hover or tap to read a round; with the chart focused, arrow keys step through rounds. Drag across the chart, or along the strip, to zoom.",
    helpTouch: "Tap the chart, or drag sideways along it, to read a round. Use the strip below to zoom.",
  });
  const tEff = () => { const k = Math.floor(t), f = t - k; return k >= N ? N : k + (reduceNow() ? 0 : smooth(0.55, 1, f)); };
  // The round every readout names (market title, counter, scrubber, mini-chart): the one the drawing is nearest.
  const shownK = () => { const te = tEff(), k = Math.floor(te); return te - k > 0.5 ? Math.min(N, k + 1) : k; };

  // ---- Market view rows ----
  const rows = AG.map((a, k) => {
    const li = document.createElement("li");
    li.className = "ag-mk-row";
    li.style.setProperty("--c", `var(${a.color})`);
    li.innerHTML = `
      <span class="ag-mk-id"><i class="agc-sw${a.informed ? "" : " is-dash"}" style="--c:var(${a.color})"></i><b>${a.id}</b><small class="label">${a.informed ? "sees rivals" : "noisy view"}</small></span>
      <span class="ag-mk-track"><i class="ag-mk-bar"></i><i class="ag-mk-ref is-nash"></i><i class="ag-mk-ref is-jp"></i></span>
      <b class="figure ag-mk-val">0.00</b>
      <span class="ag-mk-tag label"></span>`;
    li.addEventListener("pointerenter", () => chart.setHighlight(a.id));
    li.addEventListener("pointerleave", () => chart.setHighlight(null));
    mkRows.append(li);
    return { li, bar: li.querySelector(".ag-mk-bar"), val: li.querySelector(".ag-mk-val"), tag: li.querySelector(".ag-mk-tag"),
      nash: li.querySelector(".is-nash"), jp: li.querySelector(".is-jp") };
  });

  const renderMarket = () => {
    const te = tEff(), k = Math.floor(te), f = te - k;
    const A = sim.rounds[k], Bn = sim.rounds[Math.min(N, k + 1)];
    const at = (key, i) => lerp(A[key][i], Bn[key][i], f);
    const shown = shownK(), R = sim.rounds[shown];
    mkRound.textContent = shown === 0 ? "Opening" : `Round ${pad2(shown)}`;
    const lo = metric === "p" ? sim.cost : 0;
    const hi = metric === "p" ? sim.maxP * 1.04 : metric === "u" ? sim.maxU * 1.08 : sim.maxPi * 1.08;
    const cheapest = R.p.indexOf(Math.min(...R.p)), richest = R.pi.indexOf(Math.max(...R.pi));
    rows.forEach((r, i) => {
      const v = at(metric, i);
      r.bar.style.transform = `scaleX(${clamp((v - lo) / (hi - lo)).toFixed(4)})`;
      r.val.textContent = v.toFixed(metric === "u" ? 1 : 2);
      const tags = [];
      if (i === cheapest) tags.push("cheapest");
      if (i === richest) tags.push("top profit");
      r.tag.textContent = tags.join(" · ");
      r.li.classList.toggle("is-cheap", i === cheapest);
      const refOn = metric === "p";
      r.nash.style.left = r.jp.style.left = "";
      r.nash.hidden = r.jp.hidden = !refOn;
      if (refOn) {
        r.nash.style.left = (clamp((sim.nash - lo) / (hi - lo)) * 100).toFixed(2) + "%";
        r.jp.style.left = (clamp((sim.jp - lo) / (hi - lo)) * 100).toFixed(2) + "%";
      }
    });
    const ps = AG.map((_, i) => at("p", i));
    mkSum.avg.textContent = (ps.reduce((s, x) => s + x, 0) / 4).toFixed(2);
    mkSum.spread.textContent = (Math.max(...ps) - Math.min(...ps)).toFixed(2);
    mkSum.nash.textContent = sim.nash.toFixed(2);
    mkSum.jp.textContent = sim.jp.toFixed(2);
  };

  const renderTransport = () => {
    const k = shownK();
    if (!scrubDrag) scrub.value = String(k);
    scrub.style.setProperty("--fill", ((tEff() / N) * 100).toFixed(2) + "%");
    scrub.setAttribute("aria-valuetext", k === 0 ? `Opening prices, round 0 of ${N}` : `Round ${k} of ${N}`);
    tOut.textContent = `${pad2(k)} / ${N}`;
    backBtn.disabled = t <= 0;
    fwdBtn.disabled = t >= N;
    if (!playing) playBtn.querySelector(".ag-tp-pl").textContent = t >= N ? "Replay" : "Play";
  };

  // Mini-chart in the docked transport (phones): every agent's price up to now, 40px tall.
  const miniSvg = q(".ag-mini svg"), miniT = q(".ag-mini-t");
  const renderMini = () => {
    if (!miniSvg || !miniSvg.getClientRects().length) return;
    const te = tEff(), k = Math.floor(te), f = te - k;
    let lo = Infinity, hi = -Infinity;
    sim.rounds.forEach((r) => r.p.forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    const sp = Math.max(0.5, hi - lo), X = (i) => 2 + (i / N) * 116, Y = (v) => 37 - ((v - lo) / sp) * 34;
    miniSvg.innerHTML = AG.map((a, i) => {
      let d = "";
      for (let r = 0; r <= k; r++) d += (r ? "L" : "M") + X(r).toFixed(1) + " " + Y(sim.rounds[r].p[i]).toFixed(1);
      if (k < N && f > 0) d += "L" + X(k + f).toFixed(1) + " " + Y(lerp(sim.rounds[k].p[i], sim.rounds[k + 1].p[i], f)).toFixed(1);
      return `<path d="${d}" style="stroke:var(${a.color})"${a.informed ? "" : ' stroke-dasharray="3 2"'}/>`;
    }).join("");
    if (miniT) miniT.textContent = `R${pad2(shownK())} / ${N}`;
  };
  const render = (direct) => {
    if (direct) chart.draw(); else chart.request();
    renderMarket();
    renderTransport();
    renderMini();
  };

  const describe = (k) => {
    const R = sim.rounds[k];
    const lo = R.p.indexOf(Math.min(...R.p));
    return `${k === 0 ? "Opening prices" : `Round ${k}`}: ${AG.map((a, i) => `${a.id} ${R.p[i].toFixed(2)}`).join(", ")}. Cheapest: ${AG[lo].id}.`;
  };

  /* =======================================================
     Playback
     ======================================================= */
  const task = (dt) => {
    if (!playing || !visible) return false;
    if (reduceNow()) {
      acc += dt;
      if (acc >= SEC / speed) { acc = 0; t = Math.min(N, Math.floor(t) + 1); render(true); }
    } else {
      t = Math.min(N, t + (dt * speed) / SEC);
      render(true);
    }
    if (t >= N) { setPlaying(false); live.textContent = "Replay finished. " + describe(N); return false; }
    return true;
  };
  const setPlaying = (on) => {
    playing = !!on;
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.querySelector(".ag-tp-pl").textContent = playing ? "Pause" : t >= N ? "Replay" : "Play";
    playBtn.classList.toggle("is-on", playing);
    if (playing) { acc = 0; if (visible) wake(task, "agents · replay"); }
    else { sleep(task); render(); }
  };
  const go = (k, say) => {
    if (playing) setPlaying(false);
    t = clamp(Math.round(k), 0, N);
    render();
    playBtn.querySelector(".ag-tp-pl").textContent = t >= N ? "Replay" : "Play";
    if (say) live.textContent = describe(t);
  };

  playBtn.addEventListener("click", () => {
    played = true;
    playBtn.classList.remove("is-pulse");
    if (playing) {
      // Settle on the round the market view shows, so the counter, chart and readout agree while paused.
      t = shownK();
      setPlaying(false); live.textContent = "Paused. " + describe(t); return;
    }
    if (t >= N) t = 0;
    setPlaying(true);
  });
  backBtn.addEventListener("click", () => { played = true; go(Math.ceil(t - 1e-6) - 1, true); });
  fwdBtn.addEventListener("click", () => { played = true; go(Math.floor(t + 1e-6) + 1, true); });
  // While a finger or mouse is dragging the thumb, leave it alone; otherwise it always mirrors the state.
  let scrubDrag = false;
  scrub.addEventListener("pointerdown", () => { scrubDrag = true; });
  const scrubUp = () => { if (scrubDrag) { scrubDrag = false; renderTransport(); } };
  addEventListener("pointerup", scrubUp); addEventListener("pointercancel", scrubUp);
  scrub.addEventListener("input", () => { played = true; if (playing) setPlaying(false); t = +scrub.value; render(); });
  scrub.addEventListener("change", () => { live.textContent = describe(+scrub.value); });

  fig.querySelectorAll('input[name="ag-rp-speed"]').forEach((r) => r.addEventListener("change", () => { speed = +r.value; acc = 0; }));
  fig.querySelectorAll('input[name="ag-rp-metric"]').forEach((r) => r.addEventListener("change", () => {
    metric = r.value; renderMarket();
    fig.querySelector(".ag-mk").dataset.metric = metric;
  }));

  // ---- New seed ----
  const reseed = (s) => {
    seed = s; sim = simulate(seed, P);
    seedOut.textContent = String(seed);
    chart.reset();
  };
  seedBtn.addEventListener("click", () => {
    played = true;
    reseed(nextSeed(seed));
    live.textContent = `New seed ${seed}. Same assumptions, different luck.`;
    if (reduceNow()) { go(N); live.textContent += " " + describe(N); }
    else { t = 0; render(); setPlaying(true); }
  });

  // ---- Change the assumption (the illustration only) ----
  const FMT = { lr: (v) => v.toFixed(2), mem: (v) => `${v} ${v === 1 ? "round" : "rounds"}`, alpha: (v) => v.toFixed(2), cost: (v) => v.toFixed(1), gap: (v) => v.toFixed(2) };
  const asIns = [...fig.querySelectorAll("[data-as]")];
  const syncAs = (el) => {
    const k = el.dataset.as, v = +el.value;
    const out = fig.querySelector(`output[for="${el.id}"]`);
    if (out) out.textContent = FMT[k](v);
    el.setAttribute("aria-valuetext", FMT[k](v));
    el.style.setProperty("--fill", (((v - +el.min) / (+el.max - +el.min)) * 100).toFixed(1) + "%");
    el.closest(".ag-as").classList.toggle("is-changed", Math.abs(v - DEF[k]) > 1e-9);
  };
  let asT = 0;
  asIns.forEach((el) => {
    el.value = String(DEF[el.dataset.as]);
    syncAs(el);
    el.addEventListener("input", () => {
      played = true;
      P[el.dataset.as] = +el.value;
      syncAs(el);
      sim = simulate(seed, P);
      render();
      clearTimeout(asT);
      asT = setTimeout(() => { live.textContent = `In the illustration, competitive price ${sim.nash.toFixed(2)}, joint-profit price ${sim.jp.toFixed(2)}.`; }, 500);
    });
  });
  q(".ag-as-reset").addEventListener("click", () => {
    Object.assign(P, DEF);
    asIns.forEach((el) => { el.value = String(DEF[el.dataset.as]); syncAs(el); });
    sim = simulate(seed, P);
    render();
    live.textContent = "Assumptions back to their defaults.";
  });

  /* =======================================================
     More controls, the assumptions disclosure, plain-language tips
     ======================================================= */
  const moreB = q(".ag-more-b"), asB = q(".ag-assume-b"), asGrid = q("#ag-assume-grid");
  const setMore = (v) => {
    fig.classList.toggle("is-more", v);
    moreB.setAttribute("aria-expanded", String(v));
    moreB.querySelector(".ag-more-t").textContent = v ? "Fewer" : "More";
    chart.request(); renderMarket();
  };
  if (moreB) { moreB.addEventListener("click", () => setMore(!fig.classList.contains("is-more"))); setMore(false); }
  const setAs = (v) => {
    asGrid.hidden = !v;
    asB.setAttribute("aria-expanded", String(v));
    asB.classList.toggle("is-open", v);
  };
  if (asB && asGrid) { asB.addEventListener("click", () => setAs(asGrid.hidden)); setAs(false); }

  // Toggletips: a press (or a hover with a mouse) shows the plain-language meaning; Escape or a press elsewhere hides it.
  const tips = [...fig.querySelectorAll(".ag-q")].map((b) => ({ b, tip: document.getElementById(b.getAttribute("aria-controls")) })).filter((o) => o.tip);
  const showTip = (o, v) => {
    if (v) tips.forEach((x) => { if (x !== o) showTip(x, false); });
    o.tip.hidden = !v; o.b.setAttribute("aria-expanded", String(v));
  };
  tips.forEach((o) => {
    o.b.addEventListener("click", (e) => { e.preventDefault(); showTip(o, o.tip.hidden); });
    o.b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") showTip(o, true); });
    o.b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") showTip(o, false); });
    o.b.addEventListener("keydown", (e) => { if (e.key === "Escape" && !o.tip.hidden) { e.stopPropagation(); showTip(o, false); } });
  });
  if (tips.length) document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".ag-q, .ag-qtip")) tips.forEach((o) => showTip(o, false)); });

  /* =======================================================
     Visibility, first play, teardown
     ======================================================= */
  // Watch the chart and the transport, not the whole figure: with the controls open the figure can be
  // several screens tall, and a share-of-figure threshold would never trip while Play shows Pause.
  const seen = new Set();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    visible = seen.size > 0;
    if (visible) {
      // Paused until asked. The first time it comes into view, Play pulses once.
      if (!played && !pulsed && !reduceNow()) { pulsed = true; playBtn.classList.add("is-pulse"); setTimeout(() => playBtn.classList.remove("is-pulse"), 2200); }
      if (playing) wake(task, "agents · replay");
      render();
    }
  }, { threshold: 0 });
  const watched = [q(".ag-rp-chart"), q(".ag-tp")].filter(Boolean);
  const watch = () => (watched.length ? watched : [fig]).forEach((el) => io.observe(el));
  watch();
  addEventListener("pagehide", () => { sleep(task); io.disconnect(); seen.clear(); });
  addEventListener("pageshow", (e) => { if (e.persisted) watch(); });

  seedOut.textContent = String(seed);
  render();
  setPlaying(false);
})();
