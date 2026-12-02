/* =========================================================
   04 — About: "Off the clock" tiles as small toys.
   Each tile wakes on its ak:in event. Nothing moves or sounds
   until the visitor acts; state is in memory only.
   ========================================================= */
(() => {
  const AK = window.AK || {};
  const reduce = AK.reduce ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  };
  const h = (tag, cls, parent, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  };
  const svgPt = (svg, e) => {
    const p = svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  };
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  // One-shot tween; instant when reduced or the page is hidden (rAF would stall).
  const tween = (dur, fn, done) => {
    if (reduce || !dur || document.hidden) { fn(1); if (done) done(); return () => {}; }
    let raf = 0, live = true;
    const t0 = performance.now();
    const step = (t) => {
      if (!live) return;
      const k = Math.min(1, (t - t0) / dur);
      fn(k);
      if (k < 1) raf = requestAnimationFrame(step); else if (done) done();
    };
    raf = requestAnimationFrame(step);
    return (finish) => { live = false; cancelAnimationFrame(raf); if (finish) { fn(1); if (done) done(); } };
  };
  const btnKeys = (node, fn) => node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  });
  // Shared motion (about.js): AK.detail's loop and springs when up, a local twin otherwise.
  // A minimal stand-in keeps every toy working if about.js somehow didn't run.
  const M = AK.abMotion || (() => {
    const tasks = new Set();
    let raf = 0, last = 0;
    const loop = (now) => {
      const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000)); last = now;
      for (const t of [...tasks]) if (!t(dt, now)) tasks.delete(t);
      raf = tasks.size ? requestAnimationFrame(loop) : 0;
    };
    const run = (t) => { tasks.add(t); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const halt = (t) => tasks.delete(t);
    const spring = (o = {}) => {
      const s = { x: o.from || 0, v: 0, target: o.from || 0 }, draw = o.onFrame || (() => {});
      s.set = (t) => { s.target = s.x = t; s.v = 0; draw(t, 0); return s; };
      s.kick = () => s; s.jump = (x) => { s.x = x; draw(x, 0); return s; }; s.stop = () => {};
      return s;
    };
    return { run, halt, spring, painter: (fn) => () => run(() => { fn(); return false; }), reduced: () => reduce };
  })();
  // A small chip row that floats inside a toy's stage, so adding controls never changes a tile's height.
  const chipBar = (stage, cls) => h("div", "toy-bar " + (cls || ""), stage);
  const chip = (bar, text, label) => {
    const b = h("button", "toy-chip", bar, text);
    b.type = "button";
    if (label) b.setAttribute("aria-label", label);
    return b;
  };

  /* ---------- Shared chrome: stage, readout, reset ---------- */
  const chrome = (tile) => {
    const art = tile.querySelector(".tile-art");
    const svg = art.querySelector("svg");
    art.classList.add("is-toy");
    tile.classList.add("is-toy");
    const stage = h("div", "tile-stage");
    svg.before(stage);
    stage.append(svg);
    const read = h("p", "tile-read", art);
    read.setAttribute("aria-live", "polite");
    const reset = h("button", "tile-reset", art, "↺");
    reset.type = "button";
    reset.setAttribute("aria-label", "Start over");
    reset.hidden = true;
    art.tabIndex = -1;
    return {
      art, svg, stage, read, reset,
      say: (t) => { read.textContent = t; },
      touched: () => { tile.classList.add("was-played"); reset.hidden = false; },
      onReset: (fn) => reset.addEventListener("click", () => { fn(); reset.hidden = true; read.textContent = ""; art.focus({ preventScroll: true }); }),
    };
  };

  /* =========================================================
     01 · Aviation: file a flight plan
     ========================================================= */
  // Airport reference points (lat, lon), FAA data via AirNav.
  const AIRPORTS = {
    KUNV: [40.8500000, -77.8475833, "University Park"],
    KORD: [41.9769403, -87.9081497, "Chicago O'Hare"],
    KCLE: [41.4094069, -81.8546911, "Cleveland"],
    KPIT: [40.4914167, -80.2326944, "Pittsburgh"],
    KBUF: [42.9404272, -78.7305697, "Buffalo"],
    KIAD: [38.9474564, -77.4599286, "Washington Dulles"],
    KPHL: [39.8720839, -75.2406631, "Philadelphia"],
    KJFK: [40.6399281, -73.7786922, "New York JFK"],
    KBOS: [42.3629444, -71.0063889, "Boston Logan"],
  };
  // Label offset per airport so identifiers don't collide: [dx, dy, anchor].
  const LBL = { KUNV: [7, 4, "start"], KORD: [0, 15, "middle"], KCLE: [-7, 4, "end"], KPIT: [0, 15, "middle"], KBUF: [7, 4, "start"],
    KIAD: [-7, 4, "end"], KPHL: [0, 15, "middle"], KJFK: [7, 4, "start"], KBOS: [0, 15, "middle"] };
  const RAD = Math.PI / 180;
  const nm = (a, b) => {
    const [p1, l1] = [a[0] * RAD, a[1] * RAD], [p2, l2] = [b[0] * RAD, b[1] * RAD];
    const s = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2;
    return 2 * Math.asin(Math.sqrt(s)) * 3440.065; // mean Earth radius in nautical miles
  };
  const bearing = (a, b) => {
    const [p1, l1] = [a[0] * RAD, a[1] * RAD], [p2, l2] = [b[0] * RAD, b[1] * RAD];
    const y = Math.sin(l2 - l1) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  };

  // Cruise speeds (true airspeed, no wind) for the time readout. Rounded, typical figures.
  const CRAFT = [
    { id: "C172", kt: 110, name: "Cessna 172" },
    { id: "PC-12", kt: 280, name: "Pilatus PC-12" },
    { id: "A320", kt: 450, name: "Airbus A320" },
  ];
  const hmin = (hrs) => {
    const m = Math.max(0, Math.round(hrs * 60));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} m`;
  };
  const unit = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];

  const initFly = (tile) => {
    const c = chrome(tile), svg = c.svg;
    const plane = svg.querySelector(".fly-plane");
    // Equirectangular, x scaled by cos 41°, fitted into the chart box.
    const kx = Math.cos(41 * RAD), ids = Object.keys(AIRPORTS);
    const X = (id) => AIRPORTS[id][1] * kx, Y = (id) => -AIRPORTS[id][0];
    const xs = ids.map(X), ys = ids.map(Y);
    const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
    const bx = [16, 304], by = [16, 112];
    const s = Math.min((bx[1] - bx[0]) / (X1 - X0), (by[1] - by[0]) / (Y1 - Y0));
    const ox = bx[0] + ((bx[1] - bx[0]) - (X1 - X0) * s) / 2, oy = by[0] + ((by[1] - by[0]) - (Y1 - Y0) * s) / 2;
    const proj = (lat, lon) => ({ x: ox + (lon * kx - X0) * s, y: oy + (-lat - Y0) * s });
    const P = {};
    ids.forEach((id) => (P[id] = proj(AIRPORTS[id][0], AIRPORTS[id][1])));
    // The true great circle between two fields (slerp on the unit sphere), projected onto the chart.
    // It bows a little toward the pole, which is the shortest way round.
    const gc = (a, b) => {
      const A = AIRPORTS[a], B = AIRPORTS[b], u = unit(A[0], A[1]), v = unit(B[0], B[1]);
      const om = Math.acos(clamp(-1, 1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])), so = Math.sin(om) || 1, n = 32, pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, s1 = om ? Math.sin((1 - t) * om) / so : 1 - t, s2 = om ? Math.sin(t * om) / so : t;
        const w = [u[0] * s1 + v[0] * s2, u[1] * s1 + v[1] * s2, u[2] * s1 + v[2] * s2];
        const p = proj(Math.atan2(w[2], Math.hypot(w[0], w[1])) / RAD, Math.atan2(w[1], w[0]) / RAD);
        pts.push(`${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
      }
      return "M" + pts.join(" L");
    };

    const gLegs = el("g", { class: "fly-legs" }, svg);
    const trail = el("path", { class: "fly-trail" }, svg);
    const band = el("line", { class: "fly-band" }, svg);
    const gAp = el("g", {}, svg);
    svg.append(plane);
    const nodes = {};
    ids.slice().sort((a, b) => AIRPORTS[a][1] - AIRPORTS[b][1]).forEach((id) => {
      const p = P[id], [dx, dy, anchor] = LBL[id], home = id === "KUNV";
      const g = el("g", { class: "ap" + (home ? " ap--home" : ""), transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` }, gAp);
      if (!home) {
        el("circle", { class: "ap-hit", r: 18 }, g);   // ≈ 36–38 px across at phone widths
        g.setAttribute("role", "button");
        g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", `${id}, ${AIRPORTS[id][2]}`);
        // Hit circles of close airports overlap: a pointer tap picks the nearest airport centre, not the first hit.
        g.addEventListener("click", (ev) => {
          let pick = id;
          const m = ev.detail > 0 && svg.getScreenCTM && svg.getScreenCTM();
          if (m) {
            const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
            let best = Infinity;
            ids.forEach((o) => { if (o === "KUNV") return; const d = Math.hypot(P[o].x - q.x, P[o].y - q.y); if (d < best && d <= 18) { best = d; pick = o; } });
          }
          add(pick);
        });
        btnKeys(g, () => add(id));
      }
      el("circle", { class: "ap-dot", r: home ? 3.5 : 3 }, g);
      el("text", { class: "ap-lbl", x: dx, y: dy, "text-anchor": anchor }, g).textContent = id;
      nodes[id] = g;
    });

    // Aircraft + replay chips sit in a band under the chart (CSS: .has-band), with ↺ at its right end, so no
    // control ever covers an airport, its label or its tap circle, at any width.
    c.stage.classList.add("has-band");
    c.stage.append(c.reset);
    const bar = chipBar(c.stage, "fly-bar");
    let craft = 2;
    const acBtn = chip(bar, "");
    const goBtn = chip(bar, "▶ Fly it", "Fly the whole route again");
    goBtn.hidden = true;
    // The visible readout counts while the plane flies; screen readers get the summary once.
    c.read.removeAttribute("aria-live");
    const sr = h("span", "sr-only", c.art);
    sr.setAttribute("aria-live", "polite");

    let route = ["KUNV"], legs = [], fl = null;
    const legNm = (i) => nm(AIRPORTS[route[i]], AIRPORTS[route[i + 1]]);
    const kt = () => CRAFT[craft].kt;
    const place = (path, k) => {
      const L = path.getTotalLength();
      const p = path.getPointAtLength(L * k);
      const a = path.getPointAtLength(Math.max(0, L * k - 1)), b = path.getPointAtLength(Math.min(L, L * k + 1));
      const ang = Math.atan2(b.y - a.y, b.x - a.x) / RAD;
      plane.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    };
    const park = () => {
      if (legs.length) place(legs[legs.length - 1], 1);
      else plane.setAttribute("transform", `translate(${P.KUNV.x.toFixed(1)} ${P.KUNV.y.toFixed(1)})`);
    };
    park();
    const summary = () => {
      if (!legs.length) return "";
      let d = 0;
      for (let i = 0; i < legs.length; i++) d += legNm(i);
      let hdg = Math.round(bearing(AIRPORTS[route[0]], AIRPORTS[route[1]]));
      if (hdg === 0) hdg = 360;
      const n = legs.length;
      return `${route.join(" → ")} · ${n} leg${n > 1 ? "s" : ""} · ${Math.round(d).toLocaleString("en-US")} nm great circle · ${hmin(d / kt())} at ${kt()} kt, no wind · first heading ${String(hdg).padStart(3, "0")}°`;
    };
    const update = () => {
      ids.forEach((id) => nodes[id].classList.toggle("is-on", route.includes(id)));
      tile.classList.toggle("has-route", legs.length > 0);
      acBtn.textContent = `${CRAFT[craft].id} · ${kt()} kt`;
      acBtn.setAttribute("aria-label", `Aircraft: ${CRAFT[craft].name}, ${kt()} knots cruise. Press to change.`);
      goBtn.hidden = !legs.length;
      if (fl) return;
      const t = summary();
      c.say(t); sr.textContent = t;
    };

    /* The flight: one task on the shared loop. Each leg's time on the chart scales with its length,
       eased like a climb and a descent; the readout counts real distance and time at cruise. */
    const setTrail = (path, pos) => {
      const L = path.getTotalLength(), tl = Math.min(46, L * 0.6);
      trail.style.strokeDasharray = `${tl.toFixed(1)} ${(L + tl).toFixed(1)}`;
      trail.style.strokeDashoffset = (tl - pos).toFixed(1);
    };
    const task = (dt) => {
      if (!fl || fl.task !== task) return false;
      fl.t += dt * 1000;
      const k = Math.min(1, fl.t / fl.dur), e = ease(k), path = legs[fl.i];
      if (!path) { fl = null; return false; }
      place(path, e);
      setTrail(path, path.getTotalLength() * e);
      const d = legNm(fl.i), done = d * e;
      c.say(`${route[fl.i]} → ${route[fl.i + 1]} · ${Math.round(done)} of ${Math.round(d)} nm · ${hmin(done / kt())} of ${hmin(d / kt())} at ${kt()} kt`);
      if (k < 1) return true;
      path.classList.remove("is-draft");
      if (fl.i < fl.end) { startLeg(fl.i + 1, fl.end); return true; }
      fl = null;
      trail.classList.add("is-fading");
      update();
      return false;
    };
    const startLeg = (i, end) => {
      const path = legs[i];
      trail.setAttribute("d", path.getAttribute("d"));
      trail.classList.remove("is-fading");
      fl = { i, end, t: 0, dur: clamp(700, 2600, 450 + legNm(i) * 2.8), task };
    };
    const stopFlight = (finish) => {
      if (!fl) return;
      const end = fl.end;
      M.halt(task);
      fl = null;
      if (finish) { for (let j = 0; j <= end && j < legs.length; j++) legs[j].classList.remove("is-draft"); }
      trail.classList.add("is-fading");
      park();
    };
    const fly = (from, to) => {
      stopFlight(true);
      if (M.reduced() || document.hidden) { for (let j = from; j <= to; j++) legs[j].classList.remove("is-draft"); park(); update(); return; }
      startLeg(from, to);
      M.run(task);
    };

    const removeLast = () => {
      if (!legs.length) return;
      stopFlight(true);
      legs.pop().remove();
      route.pop();
      park();
      update();
    };
    const add = (id) => {
      stopFlight(true);
      c.touched();
      const end = route[route.length - 1];
      if (id === end) { removeLast(); return; }
      if (legs.length >= 4) { c.say("Four legs is a long day. ↺ to refile."); return; }
      const path = el("path", { class: "fly-leg is-draft", d: gc(end, id) }, gLegs);
      legs.push(path);
      route.push(id);
      band.classList.remove("is-on");
      update();
      fly(legs.length - 1, legs.length - 1);
    };
    acBtn.addEventListener("click", () => { craft = (craft + 1) % CRAFT.length; c.touched(); update(); });
    goBtn.addEventListener("click", () => { if (!legs.length) return; c.touched(); legs.forEach((p) => p.classList.add("is-draft")); fly(0, legs.length - 1); });
    update();

    if (fine) {
      svg.addEventListener("pointermove", (e) => {
        if (legs.length >= 4) { band.classList.remove("is-on"); return; }
        const p = svgPt(svg, e), a = P[route[route.length - 1]];
        band.setAttribute("x1", a.x); band.setAttribute("y1", a.y);
        band.setAttribute("x2", p.x.toFixed(1)); band.setAttribute("y2", p.y.toFixed(1));
        band.classList.add("is-on");
      });
      svg.addEventListener("pointerleave", () => band.classList.remove("is-on"));
    }
    c.art.addEventListener("keydown", (e) => { if (e.key === "Backspace") { e.preventDefault(); removeLast(); } });
    c.onReset(() => { stopFlight(); legs.forEach((p) => p.remove()); legs = []; route = ["KUNV"]; trail.removeAttribute("d"); park(); update(); });
  };

  /* =========================================================
     02 · Soccer: build the move
     ========================================================= */
  const initBall = (tile) => {
    const c = chrome(tile), svg = c.svg;
    const START = [[40, 70], [70, 104], [132, 48], [196, 92], [262, 66]];
    const DEF = [[108, 96], [214, 50], [244, 102]];
    const GOAL = { x: 310, y0: 58, y1: 82 };
    const PITCH = { x0: 12, x1: 308, y0: 12, y1: 128 };
    const FRICTION = 520;   // rolling deceleration, chart units per s²
    const BR = 3.4;         // ball radius
    let pos = START.map(([x, y]) => ({ x, y }));
    let holder = 0, passes = 0, shot = false, busy = false, mode = "held", rollTask = null;

    el("rect", { class: "goal", x: 310, y: GOAL.y0, width: 6, height: GOAL.y1 - GOAL.y0 }, svg);
    const keeper = el("path", { class: "keeper", d: "M305 64 V76" }, svg);
    DEF.forEach(([x, y]) => el("circle", { class: "def", cx: x, cy: y, r: 5 }, svg));
    const gMap = el("g", { class: "pass-map" }, svg);
    const gLines = el("g", { class: "ball-lines" }, svg);
    const goalBtn = el("g", { class: "goal-btn", role: "button", tabindex: "0", "aria-label": "Shoot" }, svg);
    el("rect", { class: "goal-hit", x: 288, y: 46, width: 30, height: 48 }, goalBtn);
    const players = pos.map((p, i) => {
      const g = el("g", { class: "plr", role: "button", tabindex: "0", "aria-label": `Player ${i + 1}` }, svg);
      el("circle", { class: "plr-hit", r: 13 }, g);
      el("circle", { class: "plr-dot", r: 5 }, g);
      el("text", { class: "plr-num", y: -9, "text-anchor": "middle" }, g).textContent = i + 1;
      return g;
    });
    // The ball: a circle and a seam, so you can see it roll.
    const ballG = el("g", { class: "ball-g" }, svg);
    el("circle", { class: "ball", r: BR }, ballG);
    el("path", { class: "ball-seam", d: "M-2.2 -1.2 L2.2 1.2" }, ballG);
    const B = { x: 0, y: 0, spin: 0 };
    const drawB = () => ballG.setAttribute("transform", `translate(${B.x.toFixed(2)} ${B.y.toFixed(2)}) rotate(${(B.spin % 360).toFixed(1)})`);
    const held = (i) => ({ x: pos[i].x + 5, y: pos[i].y + 4 });

    // At the feet, the ball sits on a pair of underdamped springs: drag a player and it trails, then catches up.
    const hx = M.spring({ k: 240, c: 12, from: held(0).x, onFrame: (x) => { if (mode === "held") { B.x = x; drawB(); } } });
    const hy = M.spring({ k: 240, c: 12, from: held(0).y, onFrame: (y) => { if (mode === "held") { B.y = y; drawB(); } } });
    const receive = (i, vx, vy) => {
      mode = "held";
      const t = held(i);
      hx.x = B.x; hy.x = B.y;
      if (!M.reduced()) { hx.v = vx * 0.55; hy.v = vy * 0.55; }
      hx.set(t.x); hy.set(t.y);
    };
    const snapHeld = () => { mode = "held"; const t = held(holder); hx.set(t.x, true); hy.set(t.y, true); B.x = t.x; B.y = t.y; drawB(); };
    // Keeper: a spring on its vertical offset.
    const kp = M.spring({ k: 260, c: 16, onFrame: (y) => keeper.setAttribute("transform", `translate(0 ${y.toFixed(2)})`) });

    /* ---------- Pass map: who passed to whom, accumulated across moves until reset ---------- */
    const links = new Map();
    let moves = 0, mapOn = false;
    const bar = chipBar(c.stage, "ball-bar");
    const mapBtn = chip(bar, "Pass map");
    mapBtn.setAttribute("aria-pressed", "false");
    mapBtn.hidden = true;
    const drawMap = () => {
      gMap.textContent = "";
      links.forEach((n, key) => {
        const [i, j] = key.split("-").map(Number), a = pos[i], b = pos[j];
        el("line", { class: "map-line", x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: b.x.toFixed(1), y2: b.y.toFixed(1), "stroke-width": Math.min(7, 1 + (n - 1) * 1.4).toFixed(1) }, gMap);
        if (mapOn) {
          const t = el("text", { class: "map-n", x: ((a.x + b.x) / 2).toFixed(1), y: ((a.y + b.y) / 2 - 3).toFixed(1), "text-anchor": "middle" }, gMap);
          t.textContent = n;
        }
      });
    };
    const mapLine = () => {
      let total = 0, best = null, bn = 0;
      links.forEach((n, k) => { total += n; if (n > bn) { bn = n; best = k; } });
      if (!total) return "Pass map: nothing yet. Make a pass.";
      const [i, j] = best.split("-").map(Number);
      return `Pass map · ${total} pass${total === 1 ? "" : "es"} over ${moves + 1} move${moves ? "s" : ""} · busiest lane ${i + 1} ↔ ${j + 1} (${bn})`;
    };
    mapBtn.addEventListener("click", () => {
      mapOn = !mapOn;
      mapBtn.setAttribute("aria-pressed", String(mapOn));
      tile.classList.toggle("show-map", mapOn);
      drawMap();
      c.say(mapOn ? mapLine() : passes ? status() : "");
    });

    const render = () => {
      players.forEach((g, i) => g.setAttribute("transform", `translate(${pos[i].x.toFixed(1)} ${pos[i].y.toFixed(1)})`));
      if (mode === "held" && !shot) { const b = held(holder); hx.set(b.x); hy.set(b.y); }
      if (links.size) drawMap();
    };
    const chance = () => {
      const p = pos[holder], d = Math.hypot(GOAL.x - p.x, (GOAL.y0 + GOAL.y1) / 2 - p.y);
      const a1 = Math.atan2(GOAL.y0 - p.y, GOAL.x - p.x), a2 = Math.atan2(GOAL.y1 - p.y, GOAL.x - p.x);
      const th = clamp(0, Math.PI / 2, Math.abs(a2 - a1));
      return clamp(0.03, 0.6, 0.75 * Math.exp(-d / 55) * Math.sin(th));
    };
    const status = () => `${passes} pass${passes === 1 ? "" : "es"} · chance ${chance().toFixed(2)}`;
    const line = (a, b) => el("path", { class: "ball-line is-draft", d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}` }, gLines);
    const segDist = (a, b, p) => {
      const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
      const t = clamp(0, 1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2);
      return { d: Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y), t };
    };
    const clear = () => { gLines.textContent = ""; };

    /* ---------- Physics ----------
       roll(): a kick sized so friction brings the ball to `to` still moving at vEnd.
       loose(): free rolling with friction, bouncing off the box it's given. */
    const cancelRoll = () => { if (rollTask) { M.halt(rollTask); rollTask = null; } busy = false; };
    const roll = (to, vEnd, arrive) => {
      cancelRoll();
      mode = "roll"; busy = true;
      const x0 = B.x, y0 = B.y, dx = to.x - x0, dy = to.y - y0, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      if (M.reduced() || document.hidden) { B.x = to.x; B.y = to.y; drawB(); busy = false; arrive(ux * vEnd, uy * vEnd); return; }
      let s = 0, v = Math.sqrt(2 * FRICTION * d + vEnd * vEnd);
      const task = (dt) => {
        if (rollTask !== task) return false;
        v = Math.max(vEnd, v - FRICTION * dt);
        s += v * dt;
        B.spin += (v * dt / BR) * (180 / Math.PI);
        if (s >= d) { B.x = to.x; B.y = to.y; drawB(); rollTask = null; busy = false; arrive(ux * v, uy * v); return false; }
        B.x = x0 + ux * s; B.y = y0 + uy * s; drawB();
        return true;
      };
      rollTask = task;
      M.run(task);
    };
    const loose = (vx, vy, box, fr, settle) => {
      cancelRoll();
      mode = "roll"; busy = true;
      if (M.reduced() || document.hidden) {
        const sp = Math.hypot(vx, vy) || 1, reach = (sp * sp) / (2 * fr);
        B.x = clamp(box.x0, box.x1, B.x + (vx / sp) * reach); B.y = clamp(box.y0, box.y1, B.y + (vy / sp) * reach); drawB();
        busy = false; settle(); return;
      }
      const task = (dt) => {
        if (rollTask !== task) return false;
        const sp = Math.hypot(vx, vy);
        if (sp < 6) { rollTask = null; busy = false; settle(); return false; }
        const k = Math.max(0, sp - fr * dt) / sp;
        vx *= k; vy *= k;
        B.x += vx * dt; B.y += vy * dt;
        if (B.x < box.x0) { B.x = box.x0; vx = -vx * 0.6; } else if (B.x > box.x1) { B.x = box.x1; vx = -vx * 0.6; }
        if (B.y < box.y0) { B.y = box.y0; vy = -vy * 0.6; } else if (B.y > box.y1) { B.y = box.y1; vy = -vy * 0.6; }
        B.spin += (sp * dt / BR) * (180 / Math.PI);
        drawB();
        return true;
      };
      rollTask = task;
      M.run(task);
    };

    let gen = 0;
    const fresh = () => { gen++; cancelRoll(); clear(); holder = 0; passes = 0; shot = false; kp.set(0); snapHeld(); render(); };

    const pass = (i) => {
      if (busy) return;
      c.touched();
      if (shot) { moves++; fresh(); }
      if (i === holder) { c.say(passes ? status() : ""); return; }
      const a = held(holder), b = held(i);
      let hit = null, best = 9, bt = 0;
      DEF.forEach(([x, y]) => { const r = segDist(pos[holder], pos[i], { x, y }); if (r.d < best) { best = r.d; bt = r.t; hit = { x, y }; } });
      if (hit) {
        // Roll to the defender's shin, deflect off it, then the move restarts from player 1.
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const along = clamp(0, L, bt * L - 7);
        const contact = { x: a.x + ux * along, y: a.y + uy * along };
        const ln = line(a, contact);
        c.say("Read by the defender. Try another lane.");
        roll(contact, 150, (vx, vy) => {
          let nx = contact.x - hit.x, ny = contact.y - hit.y; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          const dot = vx * nx + vy * ny;
          let rx = (vx - 2 * dot * nx) * 0.55, ry = (vy - 2 * dot * ny) * 0.55;
          rx += (Math.random() - 0.5) * 40; ry += (Math.random() - 0.5) * 40;
          const g0 = gen;
          // Stay busy through the pause before the restart, so a pass pressed meanwhile is ignored rather than
          // started and then cut off (a reset bumps gen and clears busy through cancelRoll).
          loose(rx, ry, PITCH, FRICTION, () => {
            busy = true;
            setTimeout(() => {
              if (g0 !== gen) return;
              busy = false;
              clear(); gLines.append(ln); holder = 0; passes = 0;
              roll(held(0), 40, (vx2, vy2) => receive(0, vx2, vy2));
            }, M.reduced() ? 0 : 300);
          });
        });
        return;
      }
      const ln = line(a, b);
      roll(b, 70, (vx, vy) => {
        ln.classList.remove("is-draft");
        const key = Math.min(holder, i) + "-" + Math.max(holder, i);
        links.set(key, (links.get(key) || 0) + 1);
        holder = i; passes++;
        receive(i, vx, vy);
        mapBtn.hidden = false;
        drawMap();
        c.say(mapOn ? mapLine() : status());
      });
    };
    const shoot = () => {
      if (busy || shot) return;
      c.touched();
      const p = chance(), goal = Math.random() < p, st = status();
      const a = held(holder);
      const aimY = GOAL.y0 + 4 + Math.random() * (GOAL.y1 - GOAL.y0 - 8);
      const ln = line(a, { x: goal ? 314 : 303, y: aimY });
      shot = true;
      if (goal) {
        kp.set(clamp(-6, 6, (aimY > 70 ? -1 : 1) * 5));                 // dives the wrong way
        roll({ x: 312, y: aimY }, 140, (vx, vy) => {
          ln.classList.remove("is-draft");
          // The net takes it: a small box with heavy friction.
          loose(vx, vy, { x0: 311, x1: 316.5, y0: GOAL.y0 + 2, y1: GOAL.y1 - 2 }, FRICTION * 6, () => {});
          c.say(`${st} · Goal.`);
        });
      } else {
        kp.set(clamp(-6, 6, aimY - 70));                                  // gets across
        roll({ x: 302, y: aimY }, 170, (vx, vy) => {
          ln.classList.remove("is-draft");
          loose(-vx * 0.5, vy * 0.6 + (Math.random() - 0.5) * 60, PITCH, FRICTION, () => {});
          c.say(`${st} · Saved. Unlucky.`);
        });
      }
    };

    players.forEach((g, i) => {
      let drag = null;
      g.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        drag = { x0: e.clientX, y0: e.clientY, moved: false };
        try { g.setPointerCapture(e.pointerId); } catch (_) {}
      });
      g.addEventListener("pointermove", (e) => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
        drag.moved = true;
        const p = svgPt(svg, e);
        pos[i] = { x: clamp(14, 306, p.x), y: clamp(14, 126, p.y) };
        render();
      });
      const up = () => {
        if (!drag) return;
        const moved = drag.moved;
        drag = null;
        if (moved) { c.touched(); if (passes && !shot) c.say(mapOn ? mapLine() : status()); } else pass(i);
      };
      g.addEventListener("pointerup", up);
      g.addEventListener("pointercancel", () => { drag = null; });
      g.addEventListener("keydown", (e) => {
        const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pass(i); return; }
        if (!m) return;
        e.preventDefault();
        pos[i] = { x: clamp(14, 306, pos[i].x + m[0]), y: clamp(14, 126, pos[i].y + m[1]) };
        c.touched();
        render();
        if (passes && !shot) c.say(mapOn ? mapLine() : status());
      });
    });
    goalBtn.addEventListener("click", shoot);
    btnKeys(goalBtn, shoot);
    snapHeld();
    render();
    c.onReset(() => {
      cancelRoll(); pos = START.map(([x, y]) => ({ x, y }));
      links.clear(); moves = 0; mapOn = false; mapBtn.hidden = true; mapBtn.setAttribute("aria-pressed", "false");
      tile.classList.remove("show-map"); gMap.textContent = "";
      kp.set(0, true); fresh();
    });
  };

  /* =========================================================
     03 · Chipotle: build the bowl
     ========================================================= */
  const ING = {
    rice: "M2 8h12c0 3.5-2.5 6-6 6s-6-2.5-6-6zM5 6h.1M8 5h.1M11 6h.1",
    beans: "M3 6C3 3.5 7 3 8 5S7 10 5 10 3 8 3 6zM9 9c0-2 3-3 4-1s-1 5-3 5-1-2-1-4z",
    chicken: "M9 2a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7zM7 8.5 3.5 12M2.5 11l1.5 1.5",
    salsa: "M3 9.5a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM6 4.5l2 1 2-1",
    guac: "M8 2C5.5 2 4.5 5 4.5 7.5 3.5 8.5 3 10 3 11c0 2 2.2 3 5 3s5-1 5-3c0-1-.5-2.5-1.5-3.5C11.5 5 10.5 2 8 2zM8 8a1.8 1.8 0 1 0 0 3.6A1.8 1.8 0 0 0 8 8z",
    cheese: "M2 12h12V9L2 5zM2 5v7M6 10h.1M10 11h.1",
  };
  const DISH = [
    [["rice", "beans", "chicken", "salsa", "guac", "cheese"], "the usual", true],
    [["rice", "beans", "chicken", "salsa"], "a respectable bowl"],
    [["rice", "beans", "chicken"], "the classic"],
    [["chicken", "salsa", "guac"], "the low-carb one"],
    [["rice", "beans", "cheese"], "a vegetarian base"],
    [["salsa", "guac"], "chips and dip, no chips"],
    [["rice"], "plain rice (bold)", true],
    [["chicken"], "just protein (committed)", true],
    [["guac"], "guac, extra (yes, it's extra)", true],
  ];
  // Per serving: [kcal, protein g, carbs g, fat g]. Rounded from typical published figures;
  // shown as illustrative, not as nutrition advice.
  const MACRO = { rice: [210, 4, 40, 4], beans: [130, 8, 22, 1.5], chicken: [180, 32, 0, 7], salsa: [25, 0, 4, 0], guac: [230, 2, 8, 22], cheese: [110, 6, 1, 8] };
  const glyph = (name, size) => `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true"><path d="${ING[name]}"/></svg>`;

  const initCook = (tile) => {
    const c = chrome(tile), svg = c.svg;
    svg.setAttribute("preserveAspectRatio", "xMaxYMid meet");
    // Move the bowl to the right; the item rail sits on the left.
    const pot = el("g", { class: "cook-pot", transform: "translate(194 8) scale(.64) translate(-84 0)" });
    svg.querySelectorAll(".steam, .pot").forEach((n) => pot.append(n));
    svg.append(pot);
    el("path", { class: "steam steam--x", d: "M106 70 C 96 56, 116 48, 106 34" }, pot);
    el("path", { class: "steam steam--x", d: "M214 70 C 204 56, 224 48, 214 34" }, pot);
    // Order left to right: s1..s5.
    const all = [...pot.querySelectorAll(".steam")].sort((a, b) => a.getBBox().x - b.getBBox().x);
    all.forEach((p, i) => p.classList.add("s" + (i + 1)));
    const inPot = {};
    Object.keys(ING).forEach((k, i) => {
      const g = el("g", { class: "in-pot", transform: `translate(${106 + i * 17} 90) scale(.95)` }, pot);
      el("path", { d: ING[k] }, g);
      inPot[k] = g;
    });
    // The bowl rocks on a spring when something lands in it.
    const POT_T = pot.getAttribute("transform");
    const rock = M.spring({ k: 320, c: 9, eps: 0.005, onFrame: (r) => pot.setAttribute("transform", Math.abs(r) < 0.005 ? POT_T : `${POT_T} rotate(${r.toFixed(3)} 160 122)`) });
    const lid = el("g", { class: "cook-lid" }, pot);
    el("path", { d: "M90 76 H230 M100 76 C112 62 208 62 220 76 M152 66 H168" }, lid);
    el("path", { class: "puff", d: "M86 72c-5-2-3-7-8-9M234 72c5-2 3-7 8-9" }, pot);

    const rail = h("div", "cook-rail", c.stage);
    const chips = h("div", "cook-chips", rail);
    const set = new Set();
    let heat = 0, lidOn = false;
    // Heat is its own setting (the salsa chip is the ingredient), so the readout names it as heat, and says nothing at 0.
    const HEAT = ["", " · heat: mild", " · heat: medium", " · heat: hot"];
    const btn = {};
    Object.keys(ING).forEach((k) => {
      const b = h("button", "cook-chip", chips);
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = glyph(k, 16) + `<span>${k}</span>`;
      b.addEventListener("click", () => toggle(k));
      btn[k] = b;
    });
    const ctl = h("div", "cook-ctl", rail);
    const lab = h("div", "cook-heat", ctl);
    // "Salsa" is a control too: each press turns the heat up one notch, and from hot back to none.
    const heatBtn = h("button", "cook-heat-b", lab, "Salsa");
    heatBtn.type = "button";
    heatBtn.setAttribute("aria-label", "Salsa heat: off. Press to turn it up");
    const range = h("input", "", lab);
    Object.assign(range, { type: "range", min: 0, max: 3, step: 1, value: 0 });
    range.setAttribute("aria-label", "Salsa heat");
    range.setAttribute("aria-valuetext", "off");
    const lidBtn = h("button", "cook-lidbtn", ctl, "Lid");
    lidBtn.type = "button";
    lidBtn.setAttribute("aria-pressed", "false");

    /* Running totals, counted on springs; a stacked bar shows where the calories come from. */
    const mac = h("div", "cook-mac", c.stage);
    mac.setAttribute("aria-hidden", "true");
    mac.innerHTML = `<p class="cook-mac-k"><b>0</b> kcal</p><p class="cook-mac-g">P <b>0</b> · C <b>0</b> · F <b>0</b> g</p>` +
      `<span class="cook-mac-bar"><i class="m-p"></i><i class="m-c"></i><i class="m-f"></i></span><p class="cook-mac-n">approx. · illustrative</p>`;
    const [kOut, pOut, cOut, fOut] = mac.querySelectorAll("b");
    const segs = mac.querySelectorAll(".cook-mac-bar i");
    const mv = { k: 0, p: 0, c: 0, f: 0 };
    const paintMac = M.painter(() => {
      kOut.textContent = Math.round(mv.k); pOut.textContent = Math.round(mv.p); cOut.textContent = Math.round(mv.c); fOut.textContent = Math.round(mv.f);
      const pk = mv.p * 4, ck = mv.c * 4, fk = mv.f * 9, tot = pk + ck + fk || 1;
      segs[0].style.flexGrow = (pk / tot).toFixed(4); segs[1].style.flexGrow = (ck / tot).toFixed(4); segs[2].style.flexGrow = (fk / tot).toFixed(4);
    });
    /* The box sits in the free corner under the bowl and right of the rail, measured, never over the drawing:
       full → without the "illustrative" line (the readout below says it) → smaller type → kcal and bar only → hidden (the readout
       below still gives the kcal). Re-fit whenever the stage changes size. */
    const LEVELS = ["", "is-short", "is-short is-tight", "is-short is-tight is-mini"];
    const fitMac = () => {
      const sr = c.stage.getBoundingClientRect();
      if (!sr.width || !sr.height) return;
      const rr = rail.getBoundingClientRect();
      let bottom = -Infinity;
      pot.querySelectorAll(".pot").forEach((n) => { const r = n.getBoundingClientRect(); if (r.width || r.height) bottom = Math.max(bottom, r.bottom); });
      if (bottom === -Infinity) return;
      const top = Math.ceil(bottom - sr.top + 8);
      const besideRail = rr.bottom > sr.top + top && rr.top < sr.bottom;   // the rail shares these rows
      const x0 = besideRail ? Math.ceil(rr.right - sr.left + 10) : 10;
      const w = Math.floor(Math.min(190, sr.width - 10 - x0));
      mac.style.top = top + "px"; mac.style.bottom = "auto"; mac.style.width = Math.max(0, w) + "px";
      mac.classList.remove("is-short", "is-tight", "is-mini", "is-off");
      const room = sr.height - 4 - top;
      const fits = () => mac.offsetHeight <= room && [...mac.querySelectorAll("p")].every((p) => p.scrollWidth <= p.clientWidth + 1);
      if (w < 80 || room < 24) { mac.classList.add("is-off"); return; }
      // Measure with the widest figures the bowl can reach (every item in), then put the live ones back.
      const outs = [kOut, pOut, cOut, fOut], was = outs.map((o) => o.textContent), most = Object.values(MACRO).reduce((t, m) => t.map((v, i) => v + m[i]), [0, 0, 0, 0]);
      outs.forEach((o, i) => (o.textContent = String(Math.round(most[i]))));
      let ok = false;
      for (const lv of LEVELS) {
        mac.classList.remove("is-short", "is-tight", "is-mini");
        if (lv) mac.classList.add(...lv.split(" "));
        if ((ok = fits())) break;
      }
      outs.forEach((o, i) => (o.textContent = was[i]));
      if (!ok) mac.classList.add("is-off");
    };
    if ("ResizeObserver" in window) new ResizeObserver(() => fitMac()).observe(c.stage);
    let fitT = 0;
    addEventListener("resize", () => { fitMac(); clearTimeout(fitT); fitT = setTimeout(fitMac, 150); }, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMac);
    requestAnimationFrame(fitMac);
    const ms = {};
    Object.keys(mv).forEach((k) => (ms[k] = M.spring({ k: 90, c: 17, eps: 0.2, onFrame: (x) => { mv[k] = Math.max(0, x); paintMac(); } })));
    const totals = () => {
      const t = [0, 0, 0, 0];
      set.forEach((k) => MACRO[k].forEach((v, i) => (t[i] += v)));
      return t;
    };
    const countMac = () => {
      const t = totals();
      ms.k.set(t[0]); ms.p.set(t[1]); ms.c.set(t[2]); ms.f.set(t[3]);
      tile.classList.toggle("has-macro", set.size > 0);
    };

    const dish = () => {
      const has = (a) => a.every((k) => set.has(k));
      for (const [need, name, exact] of DISH) if (has(need) && (!exact || set.size === need.length)) return name;
      return set.size >= 2 ? "something new" : "";
    };
    const sync = () => {
      tile.classList.remove("heat-0", "heat-1", "heat-2", "heat-3");
      tile.classList.add("heat-" + heat);
      tile.classList.toggle("lid-on", lidOn);
      tile.classList.add("is-played");
      range.setAttribute("aria-valuetext", ["off", "mild", "medium", "hot"][heat]);
      heatBtn.setAttribute("aria-label", `Salsa heat: ${["off", "mild", "medium", "hot"][heat]}. Press to turn it ${heat === 3 ? "off" : "up"}`);
      heatBtn.dataset.heat = String(heat);
      const names = [...Object.keys(ING)].filter((k) => set.has(k));
      const list = names.length ? names.join(", ").replace(/^./, (m) => m.toUpperCase()) : "Empty bowl";
      const d = dish();
      const t = totals();
      c.say(`${list}${HEAT[heat]}${d ? ` → ${d}?` : ""}${set.size ? ` · ≈ ${t[0]} kcal, illustrative` : ""}`);
      countMac();
    };
    /* The drop: a ballistic throw from the chip to the item's slot in the bowl (gravity, a solved
       launch velocity), a damped bounce or two on landing, a spin that reverses on impact, and the
       bowl rocks on its spring. Reduced motion: it simply appears. */
    const KEYS = Object.keys(ING);
    const drops = new Set();
    const drop = (k, done) => {
      if (M.reduced() || document.hidden) { done(); return; }
      const sr = c.stage.getBoundingClientRect(), from = btn[k].querySelector("svg").getBoundingClientRect();
      const i = KEYS.indexOf(k);
      const pt = svg.createSVGPoint(); pt.x = 106 + i * 17 + 7.6; pt.y = 90 + 7.6;
      const to = pt.matrixTransform(pot.getScreenCTM());
      const g = h("span", "cook-fly", c.stage);
      g.innerHTML = glyph(k, 16);
      let x = from.left - sr.left, y = from.top - sr.top;
      const x1 = to.x - sr.left - 8, y1 = to.y - sr.top - 8, G = 1900, T = 0.52;
      let vx = (x1 - x) / T, vy = (y1 - y - 0.5 * G * T * T) / T, rot = 0, vr = (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 300), hits = 0;
      const put = () => { g.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`; };
      put();
      const finish = () => { M.halt(task); drops.delete(finish); g.remove(); done(); };
      const task = (dt) => {
        if (!g.isConnected) return false;
        vy += G * dt; x += vx * dt; y += vy * dt; rot += vr * dt;
        if (hits) x += (x1 - x) * Math.min(1, dt * 12);   // settle into the slot after the first touch
        if (vy > 0 && y >= y1) {
          y = y1; hits++;
          if (hits === 1) rock.kick((i < 3 ? -1 : 1) * Math.min(60, vy * 0.05));   // lands left of centre, tips left
          vy = -vy * 0.3; vx = 0; vr *= -0.45;
          if (Math.abs(vy) < 80 || hits > 2) { put(); finish(); return false; }
        }
        put();
        return true;
      };
      drops.add(finish);
      M.run(task);
    };
    const toggle = (k) => {
      c.touched();
      const on = !set.has(k);
      btn[k].setAttribute("aria-pressed", String(on));
      if (on) { set.add(k); sync(); drop(k, () => { if (set.has(k)) inPot[k].classList.add("is-on"); }); }
      else { set.delete(k); inPot[k].classList.remove("is-on"); sync(); }
    };
    range.addEventListener("input", () => { heat = +range.value; c.touched(); sync(); });
    heatBtn.addEventListener("click", () => {
      heat = (heat + 1) % 4; range.value = heat; c.touched(); sync();
      heatBtn.classList.remove("is-pop"); void heatBtn.offsetWidth; heatBtn.classList.add("is-pop");
    });
    lidBtn.addEventListener("click", () => { lidOn = !lidOn; lidBtn.setAttribute("aria-pressed", String(lidOn)); c.touched(); sync(); });
    c.onReset(() => {
      set.clear(); heat = 0; lidOn = false; range.value = 0;
      heatBtn.dataset.heat = "0"; heatBtn.setAttribute("aria-label", "Salsa heat: off. Press to turn it up");
      [...drops].forEach((f) => f());
      countMac();
      Object.keys(ING).forEach((k) => { btn[k].setAttribute("aria-pressed", "false"); inPot[k].classList.remove("is-on"); });
      lidBtn.setAttribute("aria-pressed", "false");
      tile.classList.remove("is-played", "lid-on", "heat-0", "heat-1", "heat-2", "heat-3");
    });
  };

  /* =========================================================
     04 · The Weeknd: 30-second previews from Apple Music
     ========================================================= */
  const SONGS = [
    [1793654358, "Open Hearts", "AudioPreview221/v4/b0/4a/fb/b04afba9-3f11-6048-a4ca-dd963056aba4/mzaf_16682125676512392317", "open-hearts/1793654348"],
    [1440871712, "Secrets", "AudioPreview211/v4/be/99/62/be9962ca-1738-3c2b-49fb-96f389e188c8/mzaf_4141446771080766375", "secrets/1440871397"],
    [1603171970, "Less Than Zero", "AudioPreview221/v4/c0/e2/7e/c0e27e45-d9bd-0d01-e977-68726d066fa0/mzaf_1415464860944209003", "less-than-zero/1603171516"],
    [1499386246, "Scared To Live", "AudioPreview211/v4/c0/4d/b7/c04db72a-0027-5643-e321-f39f718f9e97/mzaf_5251157666951368335", "scared-to-live/1499385848"],
    [1714909177, "Montreal", "AudioPreview221/v4/2d/d5/e4/2dd5e4e2-d444-676b-8e02-0e29797d67d6/mzaf_1900297398858856055", "montreal/1714908584"],
  ].map(([id, title, p, album]) => ({
    id, title,
    url: `https://audio-ssl.itunes.apple.com/itunes-assets/${p}.plus.aac.p.m4a`,
    link: `https://music.apple.com/us/album/${album}?i=${id}`,
  }));
  const LOOKUP = "https://itunes.apple.com/lookup?country=US&id=" + SONGS.map((s) => s.id).join(",");
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  const initWave = (tile) => {
    const c = chrome(tile), svg = c.svg;
    c.art.classList.add("is-player");
    const bars = [...svg.querySelectorAll("rect")];
    const N = bars.length, X0 = 20, X1 = 300;
    const baseH = bars.map((r) => +r.getAttribute("height"));
    /* Live layers over the bars: a soft mirrored envelope traced through the bar tops, peak caps
       that hang and then fall under gravity, and a low glow that breathes with the bass. */
    const MID = 70, HALF = 48;
    const env = el("path", { class: "wv-env" });
    svg.insertBefore(env, bars[0]);
    const cx = bars.map((r) => +r.getAttribute("x") + +r.getAttribute("width") / 2);
    const caps = bars.map((r) => {
      const a = { x: r.getAttribute("x"), width: r.getAttribute("width"), height: 1.4, y: MID, rx: 0.6 };
      return [el("rect", { class: "wv-cap", ...a }, svg), el("rect", { class: "wv-cap", ...a }, svg)];
    });
    const lvl = new Float32Array(N), peak = new Float32Array(N), pv = new Float32Array(N);
    let lastT = 0, bassS = 0;
    const smooth = (pts) => {
      // Catmull-Rom through the points, as cubic Béziers.
      let d = "";
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      return d;
    };
    const drawLive = (dt) => {
      const top = [], bot = [];
      let bass = 0;
      for (let i = 0; i < N; i++) {
        const y = lvl[i];
        if (y >= peak[i]) { peak[i] = y; pv[i] = 0; } else { pv[i] += 2.4 * dt; peak[i] = Math.max(y, peak[i] - pv[i] * dt); }
        caps[i][0].setAttribute("y", (MID - HALF * peak[i] - 3).toFixed(2));
        caps[i][1].setAttribute("y", (MID + HALF * peak[i] + 1.6).toFixed(2));
        bars[i].style.opacity = (0.45 + 0.55 * y).toFixed(3);
        top.push([cx[i], MID - HALF * y - 1.5]);
        bot.push([cx[i], MID + HALF * y + 1.5]);
        if (i < 5) bass += y / 5;
      }
      bot.reverse();
      env.setAttribute("d", `M${top[0][0].toFixed(1)} ${MID}` + ` L${top[0][0].toFixed(1)} ${top[0][1].toFixed(1)}` + smooth(top) +
        ` L${bot[0][0].toFixed(1)} ${bot[0][1].toFixed(1)}` + smooth(bot) + " Z");
      bassS += (bass - bassS) * Math.min(1, dt * 10);
      c.stage.style.setProperty("--bass", bassS.toFixed(3));
    };
    const clearLive = () => {
      env.removeAttribute("d");
      peak.fill(0); pv.fill(0); lvl.fill(0); bassS = 0; lastT = 0;
      caps.forEach(([a, b]) => { a.setAttribute("y", MID); b.setAttribute("y", MID); });
      bars.forEach((r) => (r.style.opacity = ""));
      c.stage.style.setProperty("--bass", "0");
    };
    svg.setAttribute("role", "slider");
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("aria-label", "Position in preview");
    svg.setAttribute("aria-valuemin", "0");
    svg.setAttribute("aria-valuemax", "30");
    svg.setAttribute("aria-valuenow", "0");
    svg.setAttribute("aria-valuetext", "0:00 of 0:30");

    // Controls
    const bar = h("div", "wv-ctl", c.art);
    const play = h("button", "wv-play", bar);
    play.type = "button";
    play.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path class="i-play" d="M5 3.5v9l7.5-4.5z"/><path class="i-stop" d="M4.5 4.5h7v7h-7z"/></svg><span class="sr-only">Play preview</span>';
    const playLbl = play.querySelector(".sr-only");
    const pick = h("select", "wv-pick", bar);
    pick.setAttribute("aria-label", "Song");
    SONGS.forEach((s, i) => { const o = h("option", "", pick, s.title); o.value = i; });
    const time = h("span", "wv-time", bar, "0:00 / 0:30");
    const volL = h("label", "wv-vol", bar);
    h("span", "sr-only", volL, "Volume");
    volL.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2zM11 5.5c1.5 1.5 1.5 3.5 0 5"/></svg>');
    const vol = h("input", "", volL);
    let v0 = 0.6;
    try { const sv = sessionStorage.getItem("ak-vol"); if (sv !== null && !isNaN(+sv)) v0 = clamp(0, 1, +sv); } catch (e) {}
    Object.assign(vol, { type: "range", min: 0, max: 1, step: 0.05, value: v0 });
    const link = h("a", "wv-link", bar, "Full song on Apple Music ↗");
    link.target = "_blank"; link.rel = "noopener noreferrer";
    h("p", "tile-credit", tile.querySelector(".tile-txt"), "30-second previews provided courtesy of iTunes.");

    let cur = 0, audio = null, ctx = null, an = null, gain = null, data = null, raf = 0;
    let playing = false, live = false, zeroT = 0, fresh = null, looking = null, tried = false;
    const bad = new Set();
    const setSong = (i) => {
      cur = i;
      link.href = SONGS[i].link;
      play.disabled = bad.has(i);
      time.textContent = "0:00 / 0:30";
      paint(0);
    };
    const dur = () => (audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30);
    const paint = (t) => {
      const f = t / dur(), cut = Math.floor(f * N + 0.0001);
      bars.forEach((r, i) => r.classList.toggle("past", playing && i < cut));
      time.textContent = `${mmss(t)} / ${mmss(dur())}`;
      svg.setAttribute("aria-valuenow", Math.round(t));
      svg.setAttribute("aria-valuetext", `${mmss(t)} of ${mmss(dur())}`);
    };
    const setVol = () => {
      const v = +vol.value;
      if (gain) gain.gain.value = v; else if (audio) audio.volume = v;
      try { sessionStorage.setItem("ak-vol", String(v)); } catch (e) {}
    };
    // Apple's answer is data: a preview address is used only if it is https on Apple's own audio hosts
    // (the page's CSP media-src allows exactly those), and the ask gives up after 8 s.
    const okPreview = (u) => {
      try { const x = new URL(u); return x.protocol === "https:" && /^audio-ssl\.itunes\.apple\.com$|(^|\.)mzstatic\.com$/.test(x.hostname) ? x.href : null; } catch (e) { return null; }
    };
    const lookup = () => looking || (looking = (() => {
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const t = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
      return fetch(LOOKUP, ctl ? { signal: ctl.signal } : undefined)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j) => {
          fresh = {};
          ((j && Array.isArray(j.results)) ? j.results : []).forEach((r) => {
            const u = r && r.trackId && okPreview(r.previewUrl);
            if (u) fresh[r.trackId] = u;
          });
        })
        .catch(() => {})
        .finally(() => clearTimeout(t));
    })());
    const urlFor = (s) => (fresh && fresh[s.id]) || s.url;

    const loop = (now) => {
      raf = 0;
      if (!playing || document.hidden) return;
      const dt = lastT ? Math.min(0.064, Math.max(0.001, (now - lastT) / 1000)) : 1 / 60;
      lastT = now;
      if (an && live) {
        an.getByteFrequencyData(data);
        const top = Math.floor(data.length * 0.75);
        let sum = 0;
        for (let i = 0; i < N; i++) {
          const f = Math.pow(i / (N - 1), 1.35) * (top - 1), lo = Math.floor(f), w = f - lo;
          const v = data[lo] * (1 - w) + data[Math.min(top - 1, lo + 1)] * w;
          sum += v;
          // Square to widen the dynamic range; lift the treble, which carries less energy.
          const y = clamp(0.05, 1, Math.pow(v / 255, 2) * (0.75 + 0.9 * i / (N - 1)));
          bars[i].style.transform = `scaleY(${y.toFixed(3)})`;
          lvl[i] = y;
        }
        drawLive(dt);
        if (sum > 0) zeroT = -1;
        else if (zeroT >= 0 && audio.currentTime > 0.5) { live = false; liveMode(false); tile.classList.add("is-fallback"); }
      }
      paint(audio.currentTime);
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf && playing && !document.hidden) raf = requestAnimationFrame(loop); };
    const liveMode = (on) => {
      tile.classList.toggle("is-live", on);
      if (!on) clearLive();
      bars.forEach((r, i) => {
        if (on) { r.setAttribute("y", 22); r.setAttribute("height", 96); }
        else { r.setAttribute("y", (70 - baseH[i] / 2).toFixed(2)); r.setAttribute("height", baseH[i].toFixed(2)); r.style.transform = ""; }
      });
    };
    const stop = () => {
      if (!audio) return;
      audio.pause();
      if (playing) { try { audio.currentTime = 0; } catch (e) {} }
      playing = false;
      cancelAnimationFrame(raf); raf = 0;
      tile.classList.remove("is-playing", "is-fallback");
      liveMode(false);
      play.classList.remove("is-on");
      playLbl.textContent = "Play preview";
      paint(0);
    };
    const fail = () => {
      stop();
      bad.add(cur);
      play.disabled = true;
      c.say("Couldn’t load the preview. The Apple Music link still works.");
    };
    const retryOrFail = () => {
      // The hard-coded URL may have gone stale; try the one the lookup returned, once.
      if (!playing) return;
      const s = SONGS[cur];
      if (!tried) {
        tried = true;
        lookup().then(() => {
          const u = urlFor(s);
          if (playing && u !== audio.src) { audio.src = u; audio.play().catch(fail); } else fail();
        });
      } else fail();
    };
    const start = () => {
      if (bad.has(cur)) return;
      tile.classList.add("was-played");
      c.say("");
      if (!audio) {
        audio = new Audio();
        audio.crossOrigin = "anonymous";
        audio.preload = "none";
        audio.addEventListener("ended", stop);
        audio.addEventListener("error", () => { if (playing) retryOrFail(); });
        audio.addEventListener("timeupdate", () => { if (playing && !raf) paint(audio.currentTime); });
        audio.addEventListener("playing", () => { zeroT = 0; kick(); });
      }
      if (!ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          ctx = new AC();
          an = ctx.createAnalyser();
          an.fftSize = 128;
          an.smoothingTimeConstant = 0.8;
          an.minDecibels = -85;
          an.maxDecibels = -15;
          gain = ctx.createGain();
          ctx.createMediaElementSource(audio).connect(an);
          an.connect(gain).connect(ctx.destination);
          data = new Uint8Array(an.frequencyBinCount);
        } catch (e) { ctx = ctx || {}; an = null; gain = null; }
      }
      if (ctx.resume) ctx.resume().catch(() => {});
      tried = false;
      const u = urlFor(SONGS[cur]);
      if (audio.src !== u) audio.src = u;
      setVol();
      playing = true;
      live = !!an && !reduce;
      if (live) liveMode(true); else if (!reduce) tile.classList.add("is-fallback");
      tile.classList.add("is-playing");
      play.classList.add("is-on");
      playLbl.textContent = "Stop";
      audio.play().then(kick).catch((e) => { if (e && e.name === "AbortError") return; retryOrFail(); });
      lookup(); // fetch fresh preview URLs at click time, never on page load
    };
    play.addEventListener("click", () => (playing ? stop() : start()));
    pick.addEventListener("change", () => { stop(); c.say(""); setSong(+pick.value); });
    vol.addEventListener("input", setVol);

    // Seek by clicking or dragging across the bars while playing.
    const seekTo = (t) => { if (!playing || !audio) return; audio.currentTime = clamp(0, dur() - 0.1, t); paint(audio.currentTime); };
    const seekX = (e) => seekTo(((svgPt(svg, e).x - X0) / (X1 - X0)) * dur());
    let seeking = false;
    svg.addEventListener("pointerdown", (e) => { if (!playing) return; seeking = true; try { svg.setPointerCapture(e.pointerId); } catch (_) {} seekX(e); });
    svg.addEventListener("pointermove", (e) => {
      if (seeking) { seekX(e); return; }
      if (playing || reduce || !fine) return;
      // Stopped: bars near the pointer lift with a cosine falloff, then spring back (CSS transition).
      const x = (svgPt(svg, e).x - X0) / (X1 - X0) * N;
      bars.forEach((r, i) => {
        const d = Math.abs(i + 0.5 - x);
        r.style.transform = d < 5 ? `scaleY(${(0.35 + 0.6 * (0.5 + 0.5 * Math.cos(Math.PI * d / 5))).toFixed(3)})` : "";
      });
    });
    const endSeek = () => { seeking = false; };
    svg.addEventListener("pointerup", endSeek);
    svg.addEventListener("pointercancel", endSeek);
    svg.addEventListener("pointerleave", () => { if (!playing) bars.forEach((r) => (r.style.transform = "")); });
    svg.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key];
      if (d && playing) { e.preventDefault(); seekTo(audio.currentTime + d); }
    });

    // Stop conditions.
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && playing) stop(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    addEventListener("pagehide", stop);
    new IntersectionObserver((en) => { if (!en[0].isIntersecting) stop(); }).observe(tile);
    setSong(0);
  };

  /* =========================================================
     05 · Volunteering: plant an hour, see what it grows to
     Three dots on a timeline. Planting one draws a plum curve from
     that dot to "today" and counts up what the hour is worth by then.
     Illustrative: worth doubles every D units of x, so earlier = more.
     ========================================================= */
  const initGive = (tile) => {
    const c = chrome(tile), svg = c.svg, art = c.art;
    const BASE = 108, TODAY = 278, TOP = 40, D = 121;
    const SPOTS = [{ id: "THON", x: 36 }, { id: "VITA", x: 116 }, { id: "LEAP", x: 196 }];
    const worth = (s, x) => Math.pow(2, (x - s) / D); // 1 on the day it's planted
    const S = (BASE - TOP) / (worth(SPOTS[0].x, TODAY) - 1);
    const yOf = (v) => BASE - S * (v - 1);
    const f1 = (v) => v.toFixed(1);
    const curve = (s, e) => {
      const p = [];
      for (let x = s; x < e; x += 4) p.push(x);
      p.push(e);
      return p.map((x, j) => `${j ? "L" : "M"}${x.toFixed(1)} ${yOf(worth(s, x)).toFixed(1)}`).join(" ");
    };

    // Top row: the instruction, and the reset beside it.
    const bar = h("div", "give-bar");
    art.prepend(bar);
    const how = h("p", "label give-how", bar);
    bar.append(c.reset);
    c.reset.innerHTML = `<span aria-hidden="true">↺</span> Reset`;
    c.reset.title = "Start over";
    c.reset.setAttribute("aria-label", "Reset: clear the hours you planted");
    c.read.removeAttribute("aria-live"); // the visible readout counts up; screen readers get the final line once
    const sr = h("span", "sr-only", art);
    sr.setAttribute("aria-live", "polite");
    const verb = fine ? "Click" : "Tap";

    const firstLbl = svg.querySelector("text.give-lbl");
    const ghost = el("path", { class: "give-ghost" });
    const gRuns = el("g", { class: "give-runs" });
    const gSpots = el("g", { class: "give-spots" });
    [ghost, gRuns, gSpots].forEach((n) => svg.insertBefore(n, firstLbl));
    const note = el("text", { class: "give-y", x: 24, y: 30 }, svg);
    note.textContent = "↑ worth, in hours · illustrative";

    let order = []; // ids, in the order the visitor planted them
    SPOTS.forEach((s, i) => {
      s.p = 0; s.stop = () => {};
      s.run = el("g", { class: "give-run" }, gRuns);
      s.path = el("path", { class: "give-curve" }, s.run);
      s.tip = el("circle", { class: "give-tip", r: 3.5 }, s.run);
      s.tag = el("text", { class: "give-tag" }, s.run);
      const g = el("g", { class: "give-spot", role: "button", tabindex: 0, "aria-pressed": "false",
        "aria-label": `Plant 1 hour at ${s.id}`, transform: `translate(${s.x} ${BASE})` }, gSpots);
      el("rect", { class: "give-spot-hit", x: -18, y: -20, width: 36, height: 29, rx: 8 }, g); // stops short of the label below
      el("circle", { class: "give-spot-ring", r: 9, style: `animation-delay:${i * 0.4}s` }, g);
      el("circle", { class: "give-spot-dot", r: 5 }, g);
      el("title", {}, g).textContent = `Plant 1 hour at ${s.id}`;
      s.btn = g;
      const peek = () => { if (s.p) return; ghost.setAttribute("d", curve(s.x, TODAY)); ghost.classList.add("is-on"); };
      const unpeek = () => ghost.classList.remove("is-on");
      g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") peek(); });
      g.addEventListener("pointerleave", unpeek);
      g.addEventListener("focus", () => { if (g.matches(":focus-visible")) peek(); });
      g.addEventListener("blur", unpeek);
      g.addEventListener("click", () => { unpeek(); toggle(s); });
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); unpeek(); toggle(s); }
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (d && SPOTS[i + d]) { e.preventDefault(); SPOTS[i + d].btn.focus(); }
      });
    });
    const byId = (id) => SPOTS.find((s) => s.id === id);

    const draw = (s) => {
      if (!s.p) { s.run.classList.remove("is-on"); return; }
      const e = s.x + (TODAY - s.x) * s.p, v = worth(s.x, e), y = yOf(v);
      s.run.classList.add("is-on");
      s.path.setAttribute("d", curve(s.x, e));
      s.tip.setAttribute("cx", e.toFixed(1)); s.tip.setAttribute("cy", y.toFixed(1));
      s.tag.setAttribute("x", (e + 7).toFixed(1)); s.tag.setAttribute("y", (y + 4).toFixed(1));
      s.tag.textContent = f1(v);
    };
    const line = (id, v) => {
      const others = order.filter((o) => o !== id).map((o) => byId(o))
        .sort((a, b) => a.x - b.x).map((o) => `~${f1(worth(o.x, TODAY))} at ${o.id}`);
      return `1 hour at ${id} → ~${f1(v)} hours by today` + (others.length ? ` · vs ${others.join(", ")}` : "");
    };
    const status = () => {
      const n = order.length;
      how.textContent = !n ? `${verb} a dot to plant an hour` : n === 1 ? `${verb} another to compare` : "Earlier hours grow longer";
      SPOTS.forEach((s) => {
        s.run.classList.toggle("is-last", s.id === order[n - 1]);
        s.btn.setAttribute("aria-pressed", String(order.includes(s.id)));
      });
    };
    const settle = () => {
      const id = order[order.length - 1];
      const text = id ? line(id, worth(byId(id).x, TODAY)) : "";
      c.say(text); sr.textContent = text;
    };
    const plant = (s) => {
      SPOTS.forEach((o) => o.stop(true));
      c.touched();
      tile.classList.add("is-played");
      order.push(s.id);
      status();
      sr.textContent = line(s.id, worth(s.x, TODAY));
      s.stop = tween(1100, (t) => {
        s.p = Math.max(0.001, ease(t)); draw(s);
        c.say(line(s.id, worth(s.x, s.x + (TODAY - s.x) * s.p)));
      }, () => { s.stop = () => {}; });
    };
    const unplant = (s) => {
      s.stop(); s.stop = () => {};
      s.p = 0; draw(s);
      order = order.filter((o) => o !== s.id);
      if (!order.length) tile.classList.remove("is-played");
      status(); settle();
    };
    const toggle = (s) => {
      if (!order.includes(s.id)) { plant(s); return; }
      // Finish any count still running elsewhere before the readout changes hands.
      SPOTS.forEach((o) => o.stop(true));
      unplant(s);
    };

    status();
    c.onReset(() => {
      SPOTS.forEach((s) => { s.stop(); s.stop = () => {}; s.p = 0; draw(s); });
      order = [];
      tile.classList.remove("is-played");
      status(); sr.textContent = "";
    });
  };

  /* ---------- Wake each tile when it scrolls in ---------- */
  const FD = "https://abhay-kumar.com/flight-deck/";
  const addFlightDeck = (tile) => {
    const AK = window.AK, txt = tile.querySelector(".tile-txt");
    if (!txt || !AK || !AK.openLive) return;
    const b = h("button", "tile-try", txt);
    b.type = "button";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Try Flight Deck, a browser simulator of aircraft systems");
    b.dataset.noCurtain = "";
    b.innerHTML = `Try Flight Deck <span aria-hidden="true">↗</span>`;
    b.addEventListener("click", () => AK.openLive({ title: "Flight Deck", url: FD, openUrl: FD, note: "A browser simulator of aircraft electrical, hydraulic, fuel and engine systems that I built. Large 3D models: give it a few seconds.", opener: b }));
  };
  const THON = "https://thon.org/";
  const openThon = (opener) => AK.openLive({ title: "Penn State THON", url: THON, openUrl: THON, note: "", opener });
  const addThon = (tile) => {
    const txt = tile.querySelector(".tile-txt");
    if (!txt || !AK.openLive) return;
    const b = h("button", "tile-try", txt);
    b.type = "button";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Peek at the THON website");
    b.dataset.noCurtain = "";
    b.innerHTML = `Peek THON <span aria-hidden="true">↗</span>`;
    b.addEventListener("click", () => openThon(b));
    const lbl = [...tile.querySelectorAll("svg text.give-lbl")].find((t) => t.textContent.trim() === "THON");
    if (!lbl) return;
    lbl.classList.add("give-lbl--link");
    lbl.setAttribute("role", "button");
    lbl.setAttribute("tabindex", "0");
    lbl.setAttribute("aria-haspopup", "dialog");
    lbl.setAttribute("aria-label", "Peek at the THON website");
    lbl.textContent = "THON ↗";
    // A finger-sized tap area under the label (≈35px tall on a phone): from just below the planting spot's own
    // hit box (which ends at y 117) down past the baseline, so the two never overlap.
    const hit = el("rect", { class: "give-lbl-hit", x: 6, y: 117.5, width: 60, height: 33, rx: 6 });
    lbl.before(hit);
    hit.addEventListener("click", (e) => { e.stopPropagation(); openThon(lbl); });
    lbl.addEventListener("click", (e) => { e.stopPropagation(); openThon(lbl); });
    lbl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); openThon(lbl); } });
  };
  const INIT = { fly: (t) => { initFly(t); addFlightDeck(t); }, ball: initBall, cook: initCook, wave: initWave, give: (t) => { initGive(t); addThon(t); } };
  document.querySelectorAll(".tile").forEach((tile) => {
    const key = Object.keys(INIT).find((k) => tile.classList.contains("tile--" + k));
    if (!key || !tile.querySelector(".tile-art svg")) return;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      try { INIT[key](tile); } catch (e) { console.error(e); }
    };
    if (tile.classList.contains("in")) go(); else tile.addEventListener("ak:in", go, { once: true });
  });
})();
