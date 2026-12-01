/* =========================================================
   Home § 04 — How I build.
   Five agent cursors (research, data, model, design, ship)
   assemble a summary card inside a browser frame. Everything
   is a pure function of the scene's scroll progress p (0 → 1),
   so scrolling up un-builds it exactly. Cursors ease toward
   their p-derived targets on their own rAF loop, which only
   runs while the section is on screen.
   The card's figures are real (sentiment study, Agents at
   Market, shipped tools, GPA); the chart traces the study's
   holdout curves from assets/data/sentiment.json.
   ========================================================= */
(() => {
  const AK = window.AK;
  const sec = document.querySelector(".build");
  if (!AK || !sec) return;
  const { clamp, lerp, reduce } = AK;

  const $ = (s, r = sec) => r.querySelector(s);
  const $$ = (s, r = sec) => [...r.querySelectorAll(s)];
  const lin = (a, b, x) => clamp((x - a) / (b - a));
  const smooth = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const demo = $(".build-demo"), bar = $(".bw-bar"), fit = $(".bw-fit"), canvas = $(".bw-canvas");
  const layer = $(".ag-layer"), cap = $(".build-cap"), capT = $(".build-cap-t"), capDot = $(".build-cap-dot"), capLive = $(".build-cap-live");
  const countN = $(".build-count-n"), stepsLi = $$(".build-steps li"), mk = $(".mk");
  const box = {};
  $$("[data-box]").forEach((el) => (box[el.dataset.box] = el));

  /* ---------- Timeline (fractions of the scene's scroll) ---------- */
  const DRAG = { nav: [0.045, 0.09], head: [0.065, 0.12], chart: [0.1, 0.155], kpis: [0.13, 0.19], act: [0.17, 0.215] };
  const SNAP = { nav: 0.725, head: 0.74, chart: 0.75, kpis: 0.765, act: 0.78 };   // each snaps over 0.02
  const TYPE = [0.25, 0.37];
  const DRAW = [0.4, 0.5];
  const TILE0 = 0.535, TILE_DT = 0.03, COUNT = 0.025;
  const BTN = [[0.675, 0.69], [0.695, 0.71]];
  const LIVE = [0.885, 0.9];
  const EXIT = [0.91, 0.97];
  const DONE = 0.9;   // from here the card is finished and its links are live
  const FINISH = 0.9; // fraction of the scene's real scroll at which this timeline reaches p = 1

  const AG = ["", "research", "data", "model", "design", "ship"];
  const AG_S = ["", "Re", "Da", "Mo", "De", "Sh"];   // phones: the short names from the frame's peer list
  const phone = matchMedia("(max-width: 699px)");
  const STEPS = [
    { p: 0,     a: 0, t: "Six steps, five agents. Scroll to start the build." },
    { p: 0.045, a: 4, t: "design agent: laying out the page" },
    { p: 0.24,  a: 1, t: "research agent: writing the headline" },
    { p: 0.38,  a: 2, t: "data agent: plotting the 2024–26 holdout" },
    { p: 0.52,  a: 3, t: "model agent: checking every figure" },
    { p: 0.66,  a: 4, t: "design agent: setting the type and colors" },
    { p: 0.8,   a: 5, t: "ship agent: linking /work and going live" },
    { p: DONE,  a: 0, t: "Live. Every figure on this card is real — ask me about any of them." },
  ];

  /* ---------- Headline: word-wrapped character spans ---------- */
  const typeEl = $(".mk-type"), caret = $(".mk-caret"), head = $(".mk-h");
  const text = typeEl.textContent.trim();
  const emFrom = parseInt(typeEl.dataset.emFrom || "99", 10);
  const chars = [];
  typeEl.textContent = "";
  text.split(" ").forEach((word, wi) => {
    const w = document.createElement(wi >= emFrom ? "em" : "span");
    w.className = "w";
    for (const ch of word) {
      const c = document.createElement("span");
      c.className = "c";
      c.textContent = ch;
      w.appendChild(c);
      chars.push(c);
    }
    if (wi) typeEl.appendChild(document.createTextNode(" "));
    typeEl.appendChild(w);
  });
  let typedN = chars.length;
  const setTyped = (n) => {
    if (n === typedN) return;
    const lo = Math.min(n, typedN), hi = Math.max(n, typedN);
    for (let i = lo; i < hi; i++) chars[i].classList.toggle("ag-off", i >= n);
    typedN = n;
  };

  /* ---------- Chart: real holdout curves (fallback: seeded walk) ---------- */
  const VW = 400, VH = 140;
  const clipR = $("#mk-clip rect");
  const plot = $(".mk-plot"), dots = $$(".mk-dot"), endBh = $(".mk-end--bh"), endSt = $(".mk-end--st");
  let series = { bh: [], st: [] };
  const setSeries = (bh, st) => {
    const all = bh.concat(st), lo = Math.min(...all), hi = Math.max(...all);
    const sy = (v) => VH - 10 - ((v - lo) / (hi - lo || 1)) * (VH - 20);
    const toPts = (arr) => arr.map((v, i) => [(VW * i) / (arr.length - 1), sy(v)]);
    series = { bh: toPts(bh), st: toPts(st) };
    const d = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    $$(".mk-l").forEach((el) => el.setAttribute("d", d(series[el.dataset.s])));
    const base = $(".mk-base"), y1 = sy(1).toFixed(1);
    base.setAttribute("y1", y1); base.setAttribute("y2", y1);
  };
  const yAt = (pts, x) => {
    const f = clamp(x / VW) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f));
    return lerp(pts[i][1], pts[i + 1][1], f - i);
  };
  // Fallback until the data arrives: two seeded walks ending at the study's headline figures.
  (() => {
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const walk = (end, vol) => { const out = [1]; let v = 1; for (let i = 1; i < 120; i++) { v += (end - 1) / 119 + (r() - 0.5) * vol; out.push(v); } out[119] = end; return out; };
    setSeries(walk(1.4709, 0.03), walk(0.8705, 0.03));
  })();
  fetch((AK.root || "") + "assets/data/sentiment.json?v=2")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const rows = d.holdout.rows, step = Math.max(1, Math.floor(rows.length / 140));
      const pick = rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
      setSeries(pick.map((r) => r[1]), pick.map((r) => r[2]));
      measure();
    })
    .catch(() => {});

  /* ---------- Layout measurement (canvas units; transforms ignored) ---------- */
  let S = 1, W = 720, H = 430;
  const M = { box: {}, chars: [], caretH: 30, head: [0, 0], plot: { x: 0, y: 0, w: 1, h: 1 }, tiles: [], btns: [], status: [0, 0] };
  const off = (el) => {
    let x = 0, y = 0;
    while (el && el !== canvas) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    return [x, y];
  };
  const rect = (el) => { const [x, y] = off(el); return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
  const center = (el) => { const r = rect(el); return [r.x + r.w / 2, r.y + r.h / 2]; };

  const tiles = $$(".mk-k"), btns = $$(".mk-btn");
  const plotPx = (pt) => [(pt[0] / VW) * M.plot.w, (pt[1] / VH) * M.plot.h];

  function measure() {
    W = canvas.offsetWidth; H = canvas.offsetHeight;
    let s = demo.clientWidth / W;
    if (!sec.classList.contains("is-static") && !sec.classList.contains("is-flow")) {
      const availH = demo.clientHeight - bar.offsetHeight - cap.offsetHeight - 16;
      if (availH > 80) s = Math.min(s, availH / H);
    }
    S = Math.max(0.3, Math.min(s, 1.15));
    canvas.style.transform = `scale(${S})`;
    fit.style.width = (W * S).toFixed(1) + "px";
    fit.style.height = (H * S).toFixed(1) + "px";

    Object.keys(box).forEach((k) => (M.box[k] = rect(box[k])));
    M.head = off(head);
    M.chars = chars.map((c) => [c.offsetLeft, c.offsetTop, c.offsetWidth]);
    M.caretH = chars[0].offsetHeight || 30;
    M.plot = rect(plot);
    M.tiles = tiles.map(center);
    M.tilesTR = tiles.map((el) => { const r = rect(el); return [r.x + r.w - 12, r.y + 8]; });
    agents.forEach((a) => { a.tw = a.tag.offsetWidth; a.th = a.tag.offsetHeight; });
    M.btns = btns.map(center);
    M.status = center($(".mk-status"));

    // End-of-line labels sit just left of each curve's last point.
    const eb = plotPx(series.bh[series.bh.length - 1]), es = plotPx(series.st[series.st.length - 1]);
    // The higher curve's label sits above its end point, the lower one's below.
    const place = (el, pt, up) => (el.style.translate = `calc(${pt[0].toFixed(1)}px - 100% - 2px) ${up ? `calc(${pt[1].toFixed(1)}px - 100% - 8px)` : `${(pt[1] + 8).toFixed(1)}px`}`);
    place(endBh, eb, eb[1] <= es[1]);
    place(endSt, es, es[1] < eb[1]);

    agents.forEach((a) => (a.snap = true));
    last = -1;
    update(P, true);
  }

  /* ---------- Anchors for cursor keyframes (canvas units) ---------- */
  const C = (fx, fy) => () => [W * fx, H * fy];
  const B = (name, fx, fy, dx = 0, dy = 0) => () => { const b = M.box[name] || { x: 0, y: 0, w: 0, h: 0 }; return [b.x + b.w * fx + dx, b.y + b.h * fy + dy]; };
  const caretXY = (n) => {
    const ch = M.chars;
    if (!ch.length) return [0, 0];
    const [x, y, w] = n <= 0 ? [ch[0][0], ch[0][1], 0] : ch[Math.min(n, ch.length) - 1];
    return [x + w, y];
  };
  const typedAt = (p) => Math.round(lin(TYPE[0], TYPE[1], p) * chars.length);
  const caretCursor = (p) => { const [x, y] = caretXY(typedAt(p)); return [M.head[0] + x + 3, M.head[1] + y + M.caretH * 0.85]; };
  const drawAt = (p) => lin(DRAW[0], DRAW[1], p);
  const chartHead = (p) => {
    const x = drawAt(p) * VW, [px, py] = plotPx([x, yAt(series.bh, x)]);
    return [M.plot.x + px, M.plot.y + py];
  };
  const tile = (i) => () => (phone.matches ? M.tilesTR[i] : M.tiles[i]) || [0, 0];
  const btn = (i, dx = 0, dy = 0) => () => { const c = M.btns[i] || [0, 0]; return [c[0] + dx, c[1] + dy]; };
  const status = () => M.status;

  // Keyframes: {p, at, drag?: [t0,t1] (straight, eased like the box), follow?: true (at(p) is live), click?: true}
  const drag = (name) => [
    { p: DRAG[name][0], at: B(name, 0, 0) },
    { p: DRAG[name][1], at: B(name, 1, 1), drag: true, click: true },
  ];
  const tileKfs = [0, 1, 2, 3].map((i) => ({ p: TILE0 + TILE_DT * i, at: tile(i), click: true }));
  const SCRIPT = {
    1: [ { p: 0, at: C(0.16, 0.3) }, ...drag("head"), { p: 0.16, at: C(0.7, 0.3) },
         { p: TYPE[0] - 0.006, at: caretCursor, click: true }, { p: TYPE[1], at: caretCursor, follow: true },
         { p: 0.41, at: C(0.78, 0.14) }, { p: EXIT[0], at: C(0.78, 0.14) } ],
    2: [ { p: 0, at: C(0.42, 0.58) }, ...drag("chart"), { p: 0.21, at: C(0.2, 0.86) },
         { p: DRAW[0] - 0.008, at: chartHead, click: true }, { p: DRAW[1], at: chartHead, follow: true, click: true },
         { p: 0.55, at: C(0.1, 0.9) }, { p: EXIT[0], at: C(0.1, 0.9) } ],
    3: [ { p: 0, at: C(0.72, 0.4) }, ...drag("kpis"), { p: 0.24, at: C(0.6, 0.9) },
         ...tileKfs, { p: 0.68, at: C(0.6, 0.92) }, { p: EXIT[0], at: C(0.6, 0.92) } ],
    4: [ { p: 0, at: C(0.3, 0.8) }, ...drag("nav"), { p: 0.125, at: C(0.55, 0.66) }, ...drag("act"),
         { p: 0.26, at: C(0.84, 0.82) }, { p: 0.655, at: C(0.84, 0.82) },
         { p: BTN[0][0] + 0.005, at: btn(0, 8, 6), click: true }, { p: BTN[1][0] + 0.005, at: btn(1, 8, 6), click: true },
         { p: SNAP.nav - 0.004, at: C(0.06, 0.06), click: true }, { p: SNAP.act + 0.016, at: C(0.86, 0.97) },
         { p: 0.83, at: C(0.9, 0.56) }, { p: EXIT[0], at: C(0.9, 0.56) } ],
    5: [ { p: 0, at: C(0.84, 0.72) }, { p: 0.8, at: C(0.84, 0.72) },
         { p: 0.855, at: btn(0, 10, 8), click: true }, { p: 0.872, at: status }, { p: LIVE[0], at: () => [M.status[0] + 4, M.status[1] + 4], click: true },
         { p: EXIT[0], at: () => [M.status[0] + 4, M.status[1] + 4] } ],
  };

  const arc = (a, b, t, sign) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dist = Math.hypot(dx, dy) || 1;
    const k = Math.min(60, dist * 0.18) * sign;
    const cx = (a[0] + b[0]) / 2 - (dy / dist) * k, cy = (a[1] + b[1]) / 2 + (dx / dist) * k;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]];
  };
  const target = (ag, p) => {
    const k = ag.kf;
    let pt;
    if (p <= k[0].p) pt = k[0].at(p);
    else {
      pt = null;
      for (let i = 1; i < k.length; i++) {
        if (p > k[i].p) continue;
        const A = k[i - 1], Bk = k[i], t = lin(A.p, Bk.p, p);
        if (Bk.follow) pt = Bk.at(p);
        else {
          const a = A.at(A.p), b = Bk.at(Bk.p);
          pt = Bk.drag ? [lerp(a[0], b[0], ease(t)), lerp(a[1], b[1], ease(t))] : arc(a, b, ease(t), ag.sign);
        }
        break;
      }
      if (!pt) { const L = k[k.length - 1]; pt = L.at(L.p); }
    }
    const e = smooth(EXIT[0], EXIT[1], p);   // drift off and fade once the card is done
    return [pt[0] + e * 26, pt[1] + e * 18, 1 - e];
  };

  /* ---------- Cursors + ripples ---------- */
  const agents = [1, 2, 3, 4, 5].map((n) => {
    const el = document.createElement("div");
    el.className = "ag";
    el.style.setProperty("--c", `var(--agent-${n})`);
    el.innerHTML = `<svg viewBox="0 0 15 18"><path d="M1 1 L1 15.2 L4.9 11.6 L7.6 17 L10 15.9 L7.4 10.6 L12.6 10.4 Z"/></svg><span class="ag-tag">${AG[n]}</span>`;
    layer.appendChild(el);
    return { n, el, tag: el.querySelector(".ag-tag"), kf: SCRIPT[n], sign: n % 2 ? 1 : -1, x: 0, y: 0, o: 1, snap: true,
      f1: 0.7 + n * 0.13, f2: 1.1 + n * 0.17, ph: n * 1.7,
      gx: 0, gy: 0, gvx: 0, gvy: 0, held: null, tw: 0, th: 0 };
  });
  const names = () => agents.forEach((a) => { a.tag.textContent = phone.matches ? AG_S[a.n] : AG[a.n]; a.tw = a.tag.offsetWidth; a.th = a.tag.offsetHeight; });
  names();
  if (phone.addEventListener) phone.addEventListener("change", () => { names(); measure(); });

  /* ---------- Tags can be grabbed (mouse) and spring home; they never leave the frame ---------- */
  agents.forEach((a) => {
    a.tag.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      a.held = { x: e.clientX - a.gx, y: e.clientY - a.gy, id: e.pointerId };
      a.el.classList.add("is-held");
      try { a.tag.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
      start();
    });
    a.tag.addEventListener("pointermove", (e) => {
      if (!a.held || e.pointerId !== a.held.id) return;
      a.gx = e.clientX - a.held.x; a.gy = e.clientY - a.held.y; a.gvx = a.gvy = 0;
    });
    const drop = () => { if (!a.held) return; a.held = null; a.el.classList.remove("is-held"); start(); };
    a.tag.addEventListener("pointerup", drop);
    a.tag.addEventListener("pointercancel", drop);
    a.tag.addEventListener("lostpointercapture", drop);
  });

  const ripple = (n, pt) => {
    if (!layer.animate) return;
    const r = document.createElement("i");
    r.className = "ag-ripple";
    r.style.setProperty("--c", `var(--agent-${n})`);
    layer.appendChild(r);
    const tr = `translate3d(${(pt[0] * S).toFixed(1)}px, ${(pt[1] * S).toFixed(1)}px, 0)`;
    r.animate(
      [{ transform: tr + " scale(.25)", opacity: 0.75 }, { transform: tr + " scale(1.35)", opacity: 0 }],
      { duration: 620, easing: "cubic-bezier(.2,.7,.1,1)" }
    ).onfinish = () => r.remove();
  };

  /* ---------- Content update (pure function of p) ---------- */
  const vars = new WeakMap();
  const setv = (el, name, v) => {
    const s = v.toFixed(3);
    let m = vars.get(el);
    if (!m) vars.set(el, (m = {}));
    if (m[name] === s) return;
    m[name] = s;
    el.style.setProperty(name, s);
  };
  const navIn = $(".mk-in"), sub = $(".mk-sub"), chTop = $(".mk-ch-top"), grid = $(".mk-grid"), base = $(".mk-base");
  const ships = $(".mk-ships");

  let P = 0, last = -1, stepI = -1, liveTimer = 0;
  function update(p, force) {
    P = p;
    for (const k in DRAG) setv(box[k], "--d", ease(lin(DRAG[k][0], DRAG[k][1], p)));
    for (const k in SNAP) setv(box[k], "--snap", smooth(SNAP[k], SNAP[k] + 0.02, p));

    setv(navIn, "--in", smooth(0.09, 0.11, p));
    setTyped(typedAt(p));
    const [cx, cy] = caretXY(typedN);
    caret.style.transform = `translate3d(${cx.toFixed(1)}px, ${(cy + M.caretH * 0.04).toFixed(1)}px, 0)`;
    caret.style.opacity = p > TYPE[0] - 0.008 && p < TYPE[1] + 0.012 ? 1 : 0;
    setv(sub, "--in", smooth(0.365, 0.385, p));

    setv(chTop, "--in", smooth(0.385, 0.4, p));
    setv(grid, "--in", smooth(0.385, 0.4, p));
    setv(base, "--in", smooth(0.39, 0.41, p));
    const dr = drawAt(p);
    clipR.setAttribute("width", (dr * (VW + 4)).toFixed(1));
    [["bh", dots[0]], ["st", dots[1]]].forEach(([s, el]) => {
      const x = dr * VW, [px, py] = plotPx([x, yAt(series[s], x)]);
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      el.style.opacity = dr > 0.002 ? 1 : 0;
    });
    setv(endBh, "--in", smooth(0.495, 0.515, p));
    setv(endSt, "--in", smooth(0.5, 0.52, p));

    // Reported figures arrive whole (fade + slide via --in); they never count up through wrong values.
    tiles.forEach((el, i) => {
      const t0 = TILE0 + TILE_DT * i;
      setv(el, "--in", smooth(t0 - 0.012, t0 + COUNT * 0.6, p));
    });

    btns.forEach((el, i) => setv(el, "--in", smooth(BTN[i][0], BTN[i][1], p)));
    setv(ships, "--in", smooth(0.7, 0.72, p));
    setv(mk, "--live", smooth(LIVE[0], LIVE[1], p));
    mk.classList.toggle("is-live", p >= DONE || reduce);
    const linksLive = p >= 0.7 || reduce;
    btns.forEach((el) => (el.style.pointerEvents = linksLive ? "" : "none"));

    // Click ripples where a keyframe is crossed (small steps only, so jumps stay quiet).
    if (last >= 0 && !force && running && Math.abs(p - last) < 0.08) {
      agents.forEach((a) => a.kf.forEach((k) => {
        if (k.click && (last - k.p) * (p - k.p) < 0) ripple(a.n, k.at(k.p));
      }));
    }
    last = p;

    // Step: caption, counter, list.
    let i = 0;
    while (i < STEPS.length - 1 && p >= STEPS[i + 1].p) i++;
    if (i !== stepI) {
      stepI = i;
      const st = STEPS[i];
      capT.textContent = st.t;
      capDot.style.setProperty("--c", st.a ? `var(--agent-${st.a})` : "var(--ink-3)");
      const n = Math.min(i, 6);
      countN.textContent = "0" + n;
      stepsLi.forEach((li, j) => {
        li.classList.toggle("is-on", j === i - 1);
        li.classList.toggle("is-done", j < i - 1);
      });
      // Announce only once a step has held for a moment, so fast scrolling doesn't spam screen readers.
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { if (capLive.textContent !== st.t) capLive.textContent = st.t; }, 700);
    }
  }

  /* ---------- Cursor loop (only while on screen) ---------- */
  let running = false, raf = 0, tPrev = 0, replay = null;
  const tick = (now) => {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, tPrev ? (now - tPrev) / 1000 : 0.016);
    tPrev = now;
    if (replay) {
      if (!replay.t0) replay.t0 = now;
      const k = clamp((now - replay.t0) / replay.dur);
      update(replay.to * (1 - Math.pow(1 - k, 2)));
      if (k >= 1) replay = null;
    }
    const k = 1 - Math.exp(-dt * 15), s = now / 1000;
    agents.forEach((a) => {
      const [tx, ty, o] = target(a, P);
      if (a.snap) { a.x = tx; a.y = ty; a.snap = false; }
      else { a.x += (tx - a.x) * k; a.y += (ty - a.y) * k; }
      const jx = Math.sin(s * a.f1 + a.ph) * 1.4 + Math.sin(s * a.f2 * 1.9) * 0.5;
      const jy = Math.cos(s * a.f2 + a.ph) * 1.1 + Math.sin(s * a.f1 * 2.3) * 0.5;
      const px = a.x * S + jx, py = a.y * S + jy;
      a.el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
      // A dropped tag springs home; a held one follows the mouse. Either way the tag stays inside the frame.
      if (!a.held && (a.gx || a.gy || a.gvx || a.gvy)) {
        a.gvx += (-260 * a.gx - 18 * a.gvx) * dt; a.gvy += (-260 * a.gy - 18 * a.gvy) * dt;
        a.gx += a.gvx * dt; a.gy += a.gvy * dt;
        if (Math.abs(a.gx) + Math.abs(a.gy) < 0.3 && Math.abs(a.gvx) + Math.abs(a.gvy) < 4) a.gx = a.gy = a.gvx = a.gvy = 0;
      }
      const fw = W * S, fh = H * S, tx0 = phone.matches ? 11 : 12, ty0 = phone.matches ? 15 : 17;
      const gx = clamp(px + tx0 + a.gx, 2, Math.max(2, fw - a.tw - 2)) - px - tx0;
      const gy = clamp(py + ty0 + a.gy, 2, Math.max(2, fh - a.th - 2)) - py - ty0;
      const tr = Math.abs(gx) + Math.abs(gy) < 0.05 ? "" : `${gx.toFixed(1)}px ${gy.toFixed(1)}px`;
      if (a.tag.style.translate !== tr) a.tag.style.translate = tr;
      // Phones: only the agent at work keeps its tag; the others fade back, so a parked cursor never sits on the card's text.
      const cur = STEPS[stepI] ? STEPS[stepI].a : 0, idle = phone.matches && cur > 0 && a.n !== cur;
      if (a.idle !== idle) { a.idle = idle; a.el.classList.toggle("is-idle", idle); }
      const oo = o * (idle ? 0.3 : 1);
      if (a.o !== oo) { a.o = oo; a.el.style.opacity = oo.toFixed(3); a.el.style.visibility = oo < 0.01 ? "hidden" : ""; }
    });
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf && running) { tPrev = 0; raf = requestAnimationFrame(tick); } };

  /* ---------- Wire up ---------- */
  // Phones: no pin. The section sits in the page like any other and the build plays once, on a clock, when the
  // card comes into view; the caption button replays it.
  const flow = !reduce && phone.matches;
  if (flow) {
    sec.classList.add("is-flow");
    STEPS[0].t = "Six steps, five agents.";
    const play = () => { replay = { to: 1, dur: 7000, t0: 0 }; agents.forEach((a) => (a.snap = true)); update(0, true); running = true; start(); };
    measure();
    update(0, true);
    let played = false;
    new IntersectionObserver((es) => {
      running = es[0].isIntersecting || !!replay;
      if (running) start();
    }, { rootMargin: "80px 0px" }).observe(sec);
    new IntersectionObserver((es) => {
      if (played || !es[0].isIntersecting) return;
      played = true; play();
    }, { threshold: 0.55 }).observe(demo);
    const capBtn = $(".build-cap-btn");
    if (capBtn) capBtn.addEventListener("click", play);
    // Tabbing into the card finishes it at once, so its links are visible.
    sec.addEventListener("focusin", (e) => {
      if (!e.target.closest(".mk") || P >= DONE) return;
      played = true; replay = null; update(1, true);
    });
  } else if (reduce) {
    sec.classList.add("is-static");
    layer.hidden = true;
    P = 1;
    measure();
    update(1, true);
  } else {
    measure();
    AK.onScene(sec, (raw) => {
      // The scene is short (240vh desktop, 150vh phones), so the timeline completes at FINISH of the
      // real scroll and the finished card holds, links live, for the last stretch before it unpins.
      const p = clamp(raw / FINISH);
      // A replay owns the card until the reader scrolls.
      if (replay) { if (Math.abs(p - replay.to) < 0.01) return; replay = null; }
      // A big jump (anchor link, reload mid-page) snaps cursors instead of flying them across.
      if (Math.abs(p - P) > 0.15) agents.forEach((a) => (a.snap = true));
      update(p);
    });
    new IntersectionObserver((es) => {
      running = es[0].isIntersecting;
      if (running) { agents.forEach((a) => (a.snap = true)); start(); }
    }, { rootMargin: "80px 0px" }).observe(sec);

    // Keyboard users tabbing into the card jump to its finished state so the links are visible.
    // Step rows are buttons: each scrolls the scene to the moment its step starts.
    const span = () => Math.max(0, sec.offsetHeight - innerHeight);
    const goTo = (p) => scrollTo({ top: sec.getBoundingClientRect().top + scrollY + span() * FINISH * p, behavior: "smooth" });
    stepsLi.forEach((li, j) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "bs-b";
      b.setAttribute("aria-label", `Step ${j + 1}: ${li.querySelector(".bs-t").textContent} (${li.querySelector(".bs-a").textContent} agent). Show this step.`);
      while (li.firstChild) b.appendChild(li.firstChild);
      li.appendChild(b); li.classList.add("has-b");
      b.addEventListener("click", () => { replay = null; goTo(Math.min(DONE, STEPS[j + 1].p + 0.012)); });
    });
    // The caption dot replays the build from nothing, up to where the reader is (or, at the very start, scrolls through it).
    const capBtn = $(".build-cap-btn");
    if (capBtn) capBtn.addEventListener("click", () => {
      if (P < 0.05) { goTo(DONE); return; }
      replay = { to: P, dur: 1200 + 4200 * P, t0: 0 };
      agents.forEach((a) => (a.snap = true));
      update(0, true);
      running = true; start();
    });

    sec.addEventListener("focusin", (e) => {
      if (!e.target.closest(".mk") || P >= DONE) return;
      const r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
      if (span > 0) scrollTo({ top: scrollY + r.top + span * FINISH * 0.97, behavior: "instant" });
    });
  }

  let rz = 0;
  addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(measure); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();
