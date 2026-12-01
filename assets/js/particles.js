/* =========================================================
   particles.js — the six tools as one cloud of points (Work page hero)
   A few thousand points in 3D, projected on one Canvas 2D. The cloud rests as a breathing
   sphere and morphs, in a top-to-bottom wave, into a point-sampled shape for each tool when
   its name (or its row / ring card further down) is hovered, focused or tapped.

   Touch: drag turns it with inertia; sliding the pointer leaves a wake (particles pushed along
   the direction of motion, scaled by speed, with a little side swirl) and a fading plum trail;
   a tap sends a shockwave ring out and is counted ("taps: n"); a double-tap (or the count, pressed)
   scatters the whole cloud. Everything springs back into the current shape.

   Engineering: struct-of-arrays in typed arrays; fixed 60 Hz simulation step with interpolated
   rendering; a screen-space spatial hash for the pointer neighbourhood; adaptive quality (fewer
   active points while our own work takes too much of each frame, and back up when it is cheap
   again; the points are walked in a fixed shuffled order, so any number of them is an even sample
   of every shape, never just its top half); pauses off-screen / in hidden
   tabs; listeners on one AbortController, torn down on pagehide and rebuilt on bfcache restore.
   Canvas 2D (no WebGL), so there is no context to lose. Reduced motion: formed, still, no
   drift; morphs snap and drag still turns it (without inertia).
   ========================================================= */
(() => {
  const fig = document.querySelector("[data-cloud]");
  if (!fig) return;
  const canvas = fig.querySelector("canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) { fig.hidden = true; return; }
  const reduce = (window.AK && typeof AK.reduce === "boolean") ? AK.reduce : matchMedia("(prefers-reduced-motion: reduce)").matches;
  const capEl = fig.querySelector(".wi-cloud-cap");
  const keys = [...fig.querySelectorAll("[data-k]")];
  const TAU = Math.PI * 2;

  /* ---------- Content: one shape and one true line per tool ---------- */
  const TOOLS = {
    meridian:    { name: "MERIDIAN",    no: "A.1", pitch: 0.95, yaw: 0,     text: "The dots are a map of the US: 970 industries on Census data, read county by county." },
    veritas:     { name: "VERITAS",     no: "A.2", pitch: 0.10, yaw: -0.3,  text: "A filing read line by line against the company’s own numbers; every flag links to its source." },
    tieout:      { name: "Tie-Out",     no: "A.3", pitch: 0.18, yaw: 0.35,  text: "Two companies’ purchases; only the overlap is saving that holds up. In the demo, $32M becomes $6–13M." },
    lookthrough: { name: "Lookthrough", no: "A.4", pitch: 0.62, yaw: 0,     text: "The pulled slice is 16%: an S&P 500 fund holds 16 cents of each dollar in the six AI builders." },
    riverbank:   { name: "Riverbank",   no: "A.5", pitch: 0.10, yaw: 0.45,  text: "A chip for home games: your chance to win from simulated deals, and whether to fold, call or raise." },
    flightdeck:  { name: "Flight Deck", no: "A.6", pitch: 0.55, yaw: -0.65, text: "Aircraft electrical, hydraulic, fuel and engine systems, simulated in the browser. Six aircraft." },
  };
  const BY_NAME = {};
  Object.keys(TOOLS).forEach((k) => { BY_NAME[TOOLS[k].name.toLowerCase()] = k; });
  const IDLE = { pitch: 0.28, yaw: null };
  const idleCap = capEl ? capEl.innerHTML : "";

  /* ---------- Shape generators (model units; the cloud spans about ±1.2) ---------- */
  const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const inPoly = (x, y, P) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  // Exactly n points, ordered by on-screen height so index i sits at a similar rank in every
  // shape: morphs flow as a wave instead of a criss-cross.
  const fit = (pts, n, r, pitch) => {
    for (let i = pts.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i % pts.length];
      out.push(i < pts.length ? p : [p[0] + (r() - 0.5) * 0.02, p[1] + (r() - 0.5) * 0.02, p[2] + (r() - 0.5) * 0.02]);
    }
    const s = Math.sin(pitch), c = Math.cos(pitch);
    out.sort((a, b) => (b[1] * c - b[2] * s + b[0] * 0.02) - (a[1] * c - a[2] * s + a[0] * 0.02));
    const f = new Float32Array(n * 3);
    out.forEach((p, i) => { f[i * 3] = p[0]; f[i * 3 + 1] = p[1]; f[i * 3 + 2] = p[2]; });
    return f;
  };
  const parts = (n, spec) => { // spec: [[weight, fn(r) -> [x,y,z]], ...]
    const tot = spec.reduce((a, s) => a + s[0], 0), pts = [], r = rng(7 + n);
    spec.forEach(([w, fn]) => { const m = Math.round((n * w) / tot); for (let i = 0; i < m; i++) pts.push(fn(r)); });
    return pts;
  };
  const disc = (r, R) => { const a = r() * TAU, d = R * Math.sqrt(r()); return [Math.cos(a) * d, Math.sin(a) * d]; };

  const SHAPES = {
    idle(n) {
      const pts = [], g = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - y * y), a = g * i;
        pts.push([Math.cos(a) * rr * 1.02, y * 1.02, Math.sin(a) * rr * 1.02]);
      }
      return pts;
    },
    meridian(n) {
      const LL = [[-124.7,48.4],[-123.2,49],[-95.2,49],[-89.5,48],[-84.6,46.5],[-82.5,45.3],[-82.4,43],[-79,43.3],[-76.5,44.2],[-75,45],[-71.5,45],[-69.2,47.4],[-67,45],[-70.6,43],[-70,41.8],[-71.9,41.3],[-74,40.5],[-74.9,38.9],[-75.9,37],[-75.6,35.2],[-78,33.9],[-80.9,32],[-81.4,30.4],[-80,26.8],[-80.4,25.2],[-81.8,26.1],[-82.7,27.8],[-84.3,30],[-86.5,30.4],[-89.4,30.2],[-89.2,29.1],[-91,29.5],[-94,29.6],[-97.2,27.7],[-97.4,26],[-99.5,27.5],[-101.4,29.8],[-103.1,29],[-104.5,29.6],[-106.5,31.8],[-108.2,31.8],[-111.1,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34],[-120.6,34.6],[-122.4,37.2],[-123.8,39.5],[-124.2,42],[-124,46.2]];
      const pr = ([lo, la]) => [((lo + 96) * 0.777 / 22.5) * 1.3, (-(la - 37.5) / 22.5) * 1.3];
      const P = LL.map(pr), r = rng(11);
      const grid = [];
      let s = 0.05;
      for (let k = 0; k < 4; k++) {
        grid.length = 0;
        for (let x = -1.35; x < 1.35; x += s) for (let z = -0.75; z < 0.8; z += s * 0.866) {
          const ox = (Math.round(z / (s * 0.866)) & 1) * s * 0.5;
          if (inPoly(x + ox, z, P)) grid.push([x + ox, -0.18, z]);
        }
        s *= Math.sqrt(grid.length / (n * 0.66));
      }
      const pins = [[-74,40.7,1],[-118.2,34,0.9],[-87.6,41.9,0.75],[-95.4,29.8,0.6],[-96.8,32.8,0.55],[-112,33.4,0.45],[-75.2,40,0.5],[-84.4,33.7,0.5],[-80.2,25.8,0.45],[-122.3,47.6,0.45],[-105,39.7,0.4],[-71.1,42.4,0.45],[-93.3,45,0.35],[-122.4,37.8,0.55],[-77.86,40.79,0.22]];
      const tw = pins.reduce((a, p) => a + p[2], 0), m = n - grid.length, out = grid.slice();
      pins.forEach(([lo, la, w]) => {
        const [x, z] = pr([lo, la]), h = 0.5 * w, cnt = Math.round((m * w) / tw);
        for (let i = 0; i < cnt; i++) {
          if (i < cnt * 0.7) { const a = r() * TAU; out.push([x + Math.cos(a) * 0.012, -0.18 + h * r(), z + Math.sin(a) * 0.012]); }
          else { const a = r() * TAU, b = Math.acos(2 * r() - 1); out.push([x + Math.sin(b) * Math.cos(a) * 0.035, -0.18 + h + Math.cos(b) * 0.035, z + Math.sin(b) * Math.sin(a) * 0.035]); }
        }
      });
      return out;
    },
    veritas(n) {
      const W = 0.72, H = 0.95, E = 0.26, curl = (x) => 0.06 * Math.cos(x * 2.2);
      const per = [[-W, H], [W - E, H], [W, H - E], [W, -H], [-W, -H]];
      const lines = [];
      let y = 0.5;
      [3, 4, 3, 2].forEach((ln, p) => { for (let l = 0; l < ln; l++) { lines.push([y, l === ln - 1 ? 0.45 + 0.15 * p : 1]); y -= 0.1; } y -= 0.07; });
      const flagged = 5;
      return parts(n, [
        [15, (r) => { const L = per.length, t = r() * L, i = t | 0, f = t - i, a = per[i], b = per[(i + 1) % L]; const x = a[0] + (b[0] - a[0]) * f; return [x, a[1] + (b[1] - a[1]) * f, curl(x)]; }],
        [5, (r) => { let x, yy; do { x = (r() * 2 - 1) * W; yy = (r() * 2 - 1) * H; } while (x + yy > W + H - E); return [x, yy, curl(x) - 0.004]; }],
        [5, (r) => { let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const x = W - E + E * u, yy = H - E * v; return [x, yy, curl(x) + 0.06 * (1 - u - v)]; }],
        [7, (r) => { const x = -0.56 + r() * 0.72; return [x, 0.72 + (r() - 0.5) * 0.05, curl(x)]; }],
        [60, (r) => { const [ly, f] = lines[(r() * lines.length) | 0]; const x = -0.56 + r() * 1.12 * f; return [x, ly + (r() - 0.5) * 0.012, curl(x)]; }],
        [8, (r) => { const ly = lines[flagged][0], a = r() * TAU; return [-0.9 + Math.cos(a) * 0.07, ly + Math.sin(a) * 0.07, 0.02]; }],
      ]);
    },
    tieout(n) {
      const R = 0.74, C = 0.46;
      const inA = (x, y) => (x + C) ** 2 + y * y < R * R, inB = (x, y) => (x - C) ** 2 + y * y < R * R;
      const halfW = R - C;
      return parts(n, [
        [36, (r) => { const a = r() * TAU, s = r() < 0.5 ? -1 : 1, d = R + (r() - 0.5) * 0.02; return [s * C + Math.cos(a) * d, Math.sin(a) * d, (r() - 0.5) * 0.03]; }],
        [20, (r) => { let x, y; do { const [dx, dy] = disc(r, R); x = (r() < 0.5 ? -C : C) + dx; y = dy; } while (inA(x, y) && inB(x, y)); return [x, y, (r() - 0.5) * 0.04]; }],
        [44, (r) => { let x, y; do { x = (r() * 2 - 1) * halfW; y = (r() * 2 - 1) * R; } while (!(inA(x, y) && inB(x, y))); const b = Math.max(0, 1 - (x / halfW) ** 2) * Math.max(0, 1 - (y / 0.6) ** 2); return [x, y, (r() < 0.5 ? -1 : 1) * 0.2 * Math.sqrt(b) * r()]; }],
      ]);
    },
    lookthrough(n) {
      const Rr = 1, h = 0.14, w0 = 0.75, w1 = w0 + 0.16 * TAU, mid = (w0 + w1) / 2, off = 0.32;
      const ang = (r, inW) => (inW ? w0 + r() * (w1 - w0) : w1 + r() * (TAU - (w1 - w0)));
      const place = (a, d, y, inW) => [Math.cos(a) * d + (inW ? Math.cos(mid) * off : 0), y + (inW ? 0.14 : 0), Math.sin(a) * d + (inW ? Math.sin(mid) * off : 0)];
      const pick = (r) => r() < 0.2;
      return parts(n, [
        [22, (r) => { const w = pick(r), a = ang(r, w); return place(a, Rr, h, w); }],
        [32, (r) => { const w = pick(r), a = ang(r, w); return place(a, Rr * Math.sqrt(r()), h, w); }],
        [24, (r) => { const w = pick(r), a = ang(r, w); return place(a, Rr, h - r() * 2 * h, w); }],
        [8,  (r) => { const w = pick(r), a = ang(r, w); return place(a, Rr, -h, w); }],
        [14, (r) => { const w = r() < 0.5, e = r() < 0.5 ? w0 : w1; return place(e, Rr * r(), h - r() * 2 * h, w); }],
      ]);
    },
    riverbank(n) {
      const T = 0.08, k = 8;
      const spade = (r) => {
        for (;;) {
          const x = (r() * 2 - 1) * 1.25, y = (r() * 2 - 1) * 1.3;
          const yy = -y, f = (x * x + yy * yy - 1) ** 3 - x * x * yy ** 3; // heart flipped: point up, lobes down
          if (f <= 0 && (f > -0.12 || r() < 0.3)) return [x * 0.44, y * 0.44 + 0.1, T + 0.002];   // crisp edge, light fill
        }
      };
      const stem = (r) => { const t = r(), wv = (1 - t) * 0.03 + t * 0.16; return [(r() * 2 - 1) * wv, -0.24 - t * 0.26, T + 0.002]; };
      return parts(n, [
        [30, (r) => { for (;;) { const a = r() * TAU, d = 0.8 + r() * 0.2, seg = (a / TAU) * k * 2; if (((seg | 0) & 1) === 0 || r() < 0.25) return [Math.cos(a) * d, Math.sin(a) * d, T]; } }],
        [14, (r) => { const a = r() * TAU; return [Math.cos(a), Math.sin(a), (r() * 2 - 1) * T]; }],
        [6, (r) => { for (;;) { const a = r() * TAU; if (((a / TAU) * 36 | 0) % 2 === 0) { const d = 0.68 + (r() - 0.5) * 0.02; return [Math.cos(a) * d, Math.sin(a) * d, T]; } } }],
        [34, spade],
        [6, stem],
        [12, (r) => { const [x, y] = disc(r, 1); return [x, y, -T]; }],
      ]);
    },
    flightdeck(n) {
      const fr = (x) => (x > 0.85 ? 0.14 * Math.sqrt(Math.max(0, 1 - ((x - 0.85) / 0.42) ** 2)) : x < -0.75 ? 0.14 * (1 - ((-0.75 - x) / 0.55) * 0.75) : 0.14);
      const fy = (x) => (x < -0.75 ? (-0.75 - x) * 0.18 : 0);
      const trap = (r, rootF, rootB, tipF, tipB, span) => { const u = r(), f = rootF + (tipF - rootF) * u, b = rootB + (tipB - rootB) * u; return [b + (f - b) * r(), u * span]; };
      return parts(n, [
        [30, (r) => { const x = -1.27 + r() * 2.52, a = r() * TAU, rr = fr(x); return [x, fy(x) + Math.sin(a) * rr, Math.cos(a) * rr]; }],
        [34, (r) => { const [x, z] = trap(r, 0.42, -0.14, -0.36, -0.56, 1.3); const s = r() < 0.5 ? -1 : 1; return [x, -0.04 + 0.07 * (z / 1.3), s * z]; }],
        [8,  (r) => { const x = 0.06 + r() * 0.4, a = r() * TAU, s = r() < 0.5 ? -1 : 1; return [x, -0.15 + Math.sin(a) * 0.06, s * 0.5 + Math.cos(a) * 0.06]; }],
        [10, (r) => { const [x, z] = trap(r, -1.02, -1.3, -1.24, -1.38, 0.46); const s = r() < 0.5 ? -1 : 1; return [x, 0.07, s * z]; }],
        [10, (r) => { const u = r(), f = -0.92 + (-1.2 + 0.92) * u, b = -1.3 + (-1.38 + 1.3) * u; return [b + (f - b) * r(), 0.1 + u * 0.46, 0]; }],
        [8,  (r) => { const u = r(), s = r() < 0.5 ? -1 : 1; return [0.42 - u * 0.78, -0.04 + 0.07 * u, s * u * 1.3]; }],
      ]).map((p) => [p[0] * 0.92, p[1] - 0.06, p[2] * 0.92]);
    },
  };

  /* ---------- State (struct of arrays) ---------- */
  const STEP = 1 / 60;
  let N = 0, active = 0;
  let PX, PY, PZ, QX, QY, QZ, VX, VY, VZ, TX, TY, TZ, KS, DL, PH, HA, HP, SX, SY, SD;
  let ORD = null;                          // shuffled walk order: the first `active` entries are an even sample of every shape
  let targets = {};                        // key -> Float32Array(3N), built lazily
  let shape = "idle", hoverKey = null, pinKey = null;
  let yaw = 0.4, pitch = IDLE.pitch, yawV = 0, pitchV = 0, yawGoal = null, tiltX = 0, tiltY = 0, tiltGX = 0, tiltGY = 0;
  let W = 0, H = 0, dpr = 1, S = 1, cx = 0, cy = 0;
  let ink = "#14182b", accent = "#2347c5", play = "#7a3e8f", dark = false, glow = null;
  let raf = 0, last = 0, acc = 0, simT = 0, running = false, onScreen = false, formed = false, dirty = true;
  let ptr = null, drag = null, trail = [], waves = [], wake = null;
  let ctl = null, io = null, ro = null, mo = null;
  const perf = { ema: 0, over: 0, under: 0, raised: -1e9, ceil: 0 };

  const alloc = (n) => {
    N = n; active = n;
    const F = () => new Float32Array(n);
    [PX, PY, PZ, QX, QY, QZ, VX, VY, VZ, TX, TY, TZ, KS, DL, PH, HA, HP, SX, SY, SD] = Array.from({ length: 20 }, F);
    const r = rng(3);
    ORD = new Int32Array(n);
    for (let i = 0; i < n; i++) ORD[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = ORD[i]; ORD[i] = ORD[j]; ORD[j] = t; }
    for (let i = 0; i < n; i++) {
      KS[i] = 0.75 + r() * 0.5; PH[i] = r() * TAU;
      const a = r() * TAU, b = Math.acos(2 * r() - 1), d = 1.6 + r() * 1.6;  // first arrival: from a loose haze
      PX[i] = QX[i] = Math.sin(b) * Math.cos(a) * d; PY[i] = QY[i] = Math.cos(b) * d * 0.7; PZ[i] = QZ[i] = Math.sin(b) * Math.sin(a) * d;
    }
    targets = {};
  };
  const target = (k) => targets[k] || (targets[k] = fit(SHAPES[k](N), N, rng(k.length * 97 + N), k === "idle" ? IDLE.pitch : TOOLS[k].pitch));

  /* The caption follows the shape, but it is only rebuilt when it changes, and never while focus is inside it
     (rebuilding would destroy the focused "See it" link and drop focus to the page). */
  let capKey = null, capPending = false;
  const setCap = (k) => {
    if (!capEl || k === capKey) { capPending = false; return; }
    if (capEl.contains(document.activeElement)) { capPending = true; return; }
    capKey = k; capPending = false;
    capEl.innerHTML = k === "idle" ? idleCap : `<b>${TOOLS[k].no} ${TOOLS[k].name}</b> ${TOOLS[k].text} <a class="link-u" href="#shipped" data-cloud-go>See it&nbsp;\u2193</a>`;
  };
  const syncPressed = () => keys.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === pinKey)));
  const setShape = (k) => {
    syncPressed();
    if (k === shape && formed) { setCap(k); return; }
    shape = k;
    const T = target(k);
    for (let i = 0; i < N; i++) {
      TX[i] = T[i * 3]; TY[i] = T[i * 3 + 1]; TZ[i] = T[i * 3 + 2];
      // a wave from the top of the shape to the bottom (index = on-screen rank), plus a little grain
      DL[i] = reduce ? 0 : (i / N) * 0.42 + ((PH[i] * 1000) % 1) * 0.06;
    }
    const v = k === "idle" ? IDLE : TOOLS[k];
    if (v.yaw != null) yawGoal = yaw + (((v.yaw - yaw) % TAU) + TAU + Math.PI) % TAU - Math.PI; else yawGoal = null;
    if (reduce || !formed) {
      if (reduce) { for (let i = 0; i < N; i++) { PX[i] = QX[i] = TX[i]; PY[i] = QY[i] = TY[i]; PZ[i] = QZ[i] = TZ[i]; VX[i] = VY[i] = VZ[i] = 0; } pitch = v.pitch; if (yawGoal != null) yaw = yawGoal; yawGoal = null; }
    }
    formed = true;
    setCap(k);
    dirty = true; kick();
  };
  const want = () => setShape(hoverKey || pinKey || "idle");

  /* ---------- Colours (read from the theme tokens) ---------- */
  const readColours = () => {
    const cs = getComputedStyle(document.documentElement), g = (v, d) => cs.getPropertyValue(v).trim() || d;
    ink = g("--ink", ink); accent = g("--accent", accent); play = g("--play", play);
    dark = document.documentElement.dataset.theme === "dark";
    const s = 48, c = document.createElement("canvas"); c.width = c.height = s;
    const x = c.getContext("2d"), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, accent); gr.addColorStop(1, "transparent");
    x.globalAlpha = 1; x.fillStyle = gr; x.fillRect(0, 0, s, s);
    glow = c; dirty = true; kick();
  };

  /* ---------- Camera ---------- */
  const D = 4.2;
  let cY, sY, cP, sP;
  const cam = (yw, pt) => { cY = Math.cos(yw); sY = Math.sin(yw); cP = Math.cos(pt); sP = Math.sin(pt); };

  /* ---------- Spatial hash over the projected points (screen space) ---------- */
  const CELL = 28;
  let gw = 0, gh = 0, cellStart = null, cellItems = null;
  const buildHash = () => {
    gw = Math.max(1, Math.ceil(W / CELL)); gh = Math.max(1, Math.ceil(H / CELL));
    const nc = gw * gh;
    if (!cellStart || cellStart.length !== nc + 1) cellStart = new Int32Array(nc + 1);
    if (!cellItems || cellItems.length !== N) cellItems = new Int32Array(N);
    cellStart.fill(0);
    const cellOf = (i) => { const gx = (SX[i] / CELL) | 0, gy = (SY[i] / CELL) | 0; return gx < 0 || gy < 0 || gx >= gw || gy >= gh ? -1 : gy * gw + gx; };
    for (let j = 0; j < active; j++) { const c = cellOf(ORD[j]); if (c >= 0) cellStart[c + 1]++; }
    for (let c = 0; c < nc; c++) cellStart[c + 1] += cellStart[c];
    const fillAt = cellStart.slice(0, nc);
    for (let j = 0; j < active; j++) { const i = ORD[j], c = cellOf(i); if (c >= 0) cellItems[fillAt[c]++] = i; }
  };
  const query = (x0, y0, x1, y1, fn) => {
    const a = Math.max(0, (x0 / CELL) | 0), b = Math.min(gw - 1, (x1 / CELL) | 0), c = Math.max(0, (y0 / CELL) | 0), d = Math.min(gh - 1, (y1 / CELL) | 0);
    for (let gy = c; gy <= d; gy++) for (let gx = a; gx <= b; gx++) { const k = gy * gw + gx; for (let j = cellStart[k]; j < cellStart[k + 1]; j++) fn(cellItems[j]); }
  };

  /* screen-space push (px/s) -> model-space velocity, via the camera's right/up axes */
  const push = (i, sx, sy, scale) => {
    const ux = sx / S, uy = -sy / S;
    VX[i] += (ux * cY + uy * sP * sY) * scale; VY[i] += uy * cP * scale; VZ[i] += (ux * sY - uy * sP * cY) * scale;
    const sp = Math.hypot(VX[i], VY[i], VZ[i]);
    if (sp > 3.2) { const k = 3.2 / sp; VX[i] *= k; VY[i] *= k; VZ[i] *= k; }   // never fling a point far: calm, not explosive
  };

  /* ---------- Pointer effects (applied once per frame from the hash) ---------- */
  const applyWake = () => {
    if (!wake || reduce) { wake = null; return; }
    const { x0, y0, x1, y1, dt } = wake; wake = null;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    const speed = Math.min(2400, len / Math.max(dt, 0.008)), R = 34 + Math.min(40, speed * 0.02);
    const nx = dx / len, ny = dy / len, gain = Math.min(1, speed / 1400) * 0.9 + 0.12;
    query(Math.min(x0, x1) - R, Math.min(y0, y1) - R, Math.max(x0, x1) + R, Math.max(y0, y1) + R, (i) => {
      const px = SX[i] - x0, py = SY[i] - y0, t = Math.max(0, Math.min(1, (px * nx + py * ny) / len));
      const ex = px - nx * len * t, ey = py - ny * len * t, d = Math.hypot(ex, ey);
      if (d >= R) return;
      const f = (1 - d / R) ** 2, side = (ex * -ny + ey * nx) >= 0 ? 1 : -1;
      // along the motion, scaled by speed, plus a little swirl off to each side and a hint of depth
      const along = speed * 0.22 * gain * f, swirl = speed * 0.08 * gain * f * side;
      push(i, nx * along - ny * swirl, ny * along + nx * swirl, 1);
      VZ[i] += (((i * 2654435761) >>> 0) / 4294967296 - 0.5) * f * gain * 0.6;
      HA[i] = Math.min(1, HA[i] + f * (0.4 + gain));
    });
  };
  const applyWaves = (dt) => {
    for (let w = waves.length - 1; w >= 0; w--) {
      const wv = waves[w], age = simT - wv.t0;
      if (age > 1.2) { waves.splice(w, 1); continue; }
      const r1 = 40 + age * 380, r0 = r1 - 40;
      query(wv.x - r1, wv.y - r1, wv.x + r1, wv.y + r1, (i) => {
        const ex = SX[i] - wv.x, ey = SY[i] - wv.y, d = Math.hypot(ex, ey);
        if (d < r0 || d > r1 || d < 1) return;
        const f = Math.sin(((d - r0) / 40) * Math.PI) * Math.max(0, 1 - age / 1.2);
        push(i, (ex / d) * 1700 * f * dt, (ey / d) * 1700 * f * dt, 1);
        HP[i] = Math.min(1, HP[i] + f * 0.5);
      });
    }
  };

  /* ---------- Fixed-step simulation ---------- */
  const step = () => {
    simT += STEP;
    const t = simT, idle = shape === "idle";
    const breathe = reduce ? 1 : 1 + (idle ? 0.03 : 0.012) * Math.sin(t * 0.9);
    const amp = reduce ? 0 : idle ? 0.035 : 0.01;
    const K = 34, C = 7.2;
    for (let j = 0; j < active; j++) {
      const i = ORD[j];
      QX[i] = PX[i]; QY[i] = PY[i]; QZ[i] = PZ[i];
      let tx = TX[i] * breathe, ty = TY[i] * breathe, tz = TZ[i] * breathe;
      if (amp) { // curl-style drift: each component ignores its own axis, so the field is divergence-free
        const ph = PH[i];
        tx += amp * (Math.sin(1.9 * ty + 0.31 * t + ph) - Math.sin(1.6 * tz + 0.23 * t));
        ty += amp * (Math.sin(1.6 * tz + 0.27 * t + ph) - Math.sin(1.8 * tx + 0.2 * t));
        tz += amp * (Math.sin(1.8 * tx + 0.25 * t) - Math.sin(1.9 * ty + 0.29 * t + ph));
      }
      let k = K * KS[i];
      if (DL[i] > 0) { DL[i] -= STEP; k *= 0.04; }
      VX[i] += (k * (tx - PX[i]) - C * VX[i]) * STEP; VY[i] += (k * (ty - PY[i]) - C * VY[i]) * STEP; VZ[i] += (k * (tz - PZ[i]) - C * VZ[i]) * STEP;
      PX[i] += VX[i] * STEP; PY[i] += VY[i] * STEP; PZ[i] += VZ[i] * STEP;
      if (HA[i] > 0) HA[i] = Math.max(0, HA[i] - STEP * 1.3);
      if (HP[i] > 0) HP[i] = Math.max(0, HP[i] - STEP * 1.6);
    }
    // camera: inertia, auto-orbit at rest, springs to each shape's best angle, pointer parallax
    const v = shape === "idle" ? IDLE : TOOLS[shape];
    if (!drag) {
      if (yawGoal != null) { yawV += (18 * (yawGoal - yaw) - 8 * yawV) * STEP; if (Math.abs(yawGoal - yaw) < 0.001 && Math.abs(yawV) < 0.01) yawGoal = null; }
      else { const spin = idle && !reduce ? 0.12 : 0; yawV += (spin - yawV) * (1 - Math.exp(-STEP * 1.6)); }
      pitchV += (14 * (v.pitch - pitch) - 7 * pitchV) * STEP;
      yaw += yawV * STEP; pitch += pitchV * STEP;
    }
    tiltX += (tiltGX - tiltX) * (1 - Math.exp(-STEP * 4)); tiltY += (tiltGY - tiltY) * (1 - Math.exp(-STEP * 4));
  };

  /* ---------- Render (interpolated between the last two sim states) ---------- */
  const LV = 6;
  let bucket = null, bucketN = null;
  const draw = (alpha) => {
    const w = W * dpr, h = H * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    cam(yaw + tiltX, pitch + tiltY);
    if (!bucket || bucket.length !== 3 * LV * N) { bucket = new Int32Array(3 * LV * N); }
    if (!bucketN) bucketN = new Int32Array(3 * LV); else bucketN.fill(0);
    let ng = 0; const gl = [];
    for (let j = 0; j < active; j++) {
      const i = ORD[j];
      const x = QX[i] + (PX[i] - QX[i]) * alpha, y = QY[i] + (PY[i] - QY[i]) * alpha, z = QZ[i] + (PZ[i] - QZ[i]) * alpha;
      const x1 = x * cY + z * sY, z1 = -x * sY + z * cY;
      const y2 = y * cP - z1 * sP, z2 = y * sP + z1 * cP;
      const pr = D / (D - Math.max(-3, Math.min(3, z2)));
      SX[i] = cx + x1 * S * pr; SY[i] = cy - y2 * S * pr;
      const dn = Math.max(0, Math.min(1, (z2 + 1.3) / 2.6));     // 0 = far, 1 = near
      SD[i] = (0.9 + 1.25 * dn) * pr;                           // depth of field: near points larger
      const lv = Math.min(LV - 1, (dn * LV) | 0);
      const col = HA[i] > 0.22 ? 1 : HP[i] > 0.25 ? 2 : 0;
      const b = col * LV + lv;
      bucket[b * N + bucketN[b]++] = i;
      if (HA[i] > 0.15) gl.push(i), ng++;
    }
    const cols = [ink, accent, play];
    for (let lv = 0; lv < LV; lv++) {
      const a = 0.16 + 0.62 * ((lv + 0.5) / LV) ** 1.3;
      for (let c = 0; c < 3; c++) {
        const b = c * LV + lv, m = bucketN[b];
        if (!m) continue;
        ctx.globalAlpha = c ? Math.min(1, a + 0.25) : a;
        ctx.fillStyle = cols[c];
        ctx.beginPath();
        if (dpr < 1.5) for (let j = 0; j < m; j++) { const i = bucket[b * N + j], s = SD[i] * 0.62 * dpr, x = SX[i] * dpr, y = SY[i] * dpr; ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, TAU); }   // round dots on 1x screens
        else for (let j = 0; j < m; j++) { const i = bucket[b * N + j], s = SD[i] * dpr; ctx.rect(SX[i] * dpr - s / 2, SY[i] * dpr - s / 2, s, s); }       // 2x: squares this small read as dots
        ctx.fill();
      }
    }
    if (ng && glow) { // soft glow under the disturbed points; additive on the dark theme
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const i of gl) { const s = (7 + 5 * HA[i]) * dpr; ctx.globalAlpha = (dark ? 0.16 : 0.06) * HA[i]; ctx.drawImage(glow, SX[i] * dpr - s / 2, SY[i] * dpr - s / 2, s, s); }
      ctx.globalCompositeOperation = "source-over";
    }
    // visitor marks, in plum: the swipe trail and the tap rings
    const now = performance.now();
    while (trail.length && now - trail[0].t > 520) trail.shift();
    if (trail.length > 1) {
      ctx.strokeStyle = play; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (let j = 1; j < trail.length; j++) {
        const k = 1 - (now - trail[j].t) / 520;
        if (trail[j].gap) continue;
        ctx.globalAlpha = 0.4 * k * k; ctx.lineWidth = (0.6 + 1.4 * k) * dpr;
        ctx.beginPath(); ctx.moveTo(trail[j - 1].x * dpr, trail[j - 1].y * dpr); ctx.lineTo(trail[j].x * dpr, trail[j].y * dpr); ctx.stroke();
      }
    }
    for (const wv of waves) {
      const age = simT - wv.t0, k = Math.max(0, 1 - age / 1.2);
      ctx.globalAlpha = 0.45 * k * k; ctx.strokeStyle = play; ctx.lineWidth = 1 * dpr;
      ctx.beginPath(); ctx.arc(wv.x * dpr, wv.y * dpr, (20 + age * 380) * dpr, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    buildHash();
  };

  /* ---------- Loop ---------- */
  const settled = () => {
    if (drag || trail.length || waves.length || wake || yawGoal != null || Math.abs(yawV) > 0.002 || Math.abs(pitchV) > 0.002 || Math.abs(tiltGX - tiltX) > 0.0005 || Math.abs(tiltGY - tiltY) > 0.0005) return false;
    for (let j = 0; j < active; j += 7) { const i = ORD[j]; if (Math.abs(VX[i]) + Math.abs(VY[i]) + Math.abs(VZ[i]) > 0.002 || HA[i] > 0 || HP[i] > 0 || DL[i] > 0) return false; }
    return true;
  };
  const frame = (now) => {
    raf = 0;
    if (!running) return;
    const t0 = performance.now();
    const gap = (now - last) / 1000;
    const dt = Math.min(0.1, gap || STEP); last = now;
    acc += dt;
    applyWake();
    let steps = 0;
    while (acc >= STEP && steps < 5) { applyWaves(STEP); step(); acc -= STEP; steps++; }
    if (steps === 5) acc = 0;
    draw(Math.min(1, acc / STEP));
    dirty = false;
    adapt(performance.now() - t0, gap, now);
    // reduced motion: draw only while something is actually moving
    if (!reduce || !settled()) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (running && !raf) { last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); } };
  const setRunning = () => {
    const r = onScreen && !document.hidden;
    if (r === running) return;
    running = r;
    if (r) kick(); else { cancelAnimationFrame(raf); raf = 0; }
  };

  /* Adaptive quality, on real cost only: the share of each frame interval spent in our own work (simulation + drawing).
     A 30 fps cap (iOS Low Power) or a busy page elsewhere makes frames longer, not our work heavier, so neither sheds.
     Over ~55% for 2.5 s: drop a quarter of the points. Under ~25% for 4 s: add them back (a third more), never past a
     level that already proved too heavy. Because the points are walked in a shuffled order, every level is an even
     sample of the whole shape. */
  const minActive = () => Math.min(N, 700);
  const setActive = (m) => {
    const was = active;
    active = Math.max(minActive(), Math.min(N, m | 0));
    for (let j = was; j < active; j++) { const i = ORD[j]; PX[i] = QX[i] = TX[i]; PY[i] = QY[i] = TY[i]; PZ[i] = QZ[i] = TZ[i]; VX[i] = VY[i] = VZ[i] = 0; DL[i] = 0; }   // returning points appear in place
    perf.over = perf.under = 0; perf.ema = 0;
    if (active === N) delete fig.dataset.quality; else fig.dataset.quality = String(active);
  };
  const adapt = (work, dt, now) => {
    if (!(dt > 0) || dt > 0.5) return;                  // first frame, or a pause (hidden tab, off-screen): no signal
    const duty = Math.min(1, work / (dt * 1000));       // throttled frames have a low duty by nature, so they never shed
    dt = Math.min(dt, 0.1);
    perf.ema = perf.ema ? perf.ema * 0.93 + duty * 0.07 : duty;
    if (perf.ema > 0.55) { perf.over += dt; perf.under = 0; }
    else { perf.over = Math.max(0, perf.over - dt * 0.5); perf.under = perf.ema < 0.25 ? perf.under + dt : 0; }
    if (perf.over > 2.5 && active > minActive()) {
      if (now - perf.raised < 10000) perf.ceil = active - 1;   // we just climbed here and it was too much: stay below it
      setActive(Math.floor(active * 0.75));
    } else if (perf.under > 4 && active < N && (!perf.ceil || active < perf.ceil)) {
      perf.raised = now;
      setActive(Math.min(perf.ceil || N, Math.ceil(active / 0.75)));
    }
  };

  /* ---------- Size ---------- */
  // A change of device pixel ratio (browser zoom, moving the window to another screen) without a change of CSS size
  // never reaches the ResizeObserver, so watch the resolution itself and re-arm the query for the new ratio each time.
  let dprMQ = null;
  const onDpr = () => { resize(); armDpr(); };
  const armDpr = () => {
    if (dprMQ) dprMQ.removeEventListener("change", onDpr);
    dprMQ = null;
    if (!ctl || !window.matchMedia) return;
    try { dprMQ = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`); dprMQ.addEventListener("change", onDpr); } catch (e) { dprMQ = null; }
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.min(W, H) * (W < 420 ? 0.36 : 0.34); cx = W / 2; cy = H / 2;
    dirty = true; kick();
  };

  /* ---------- Input ---------- */
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const addTrail = (x, y, gap) => { trail.push({ x, y, t: performance.now(), gap }); if (trail.length > 64) trail.shift(); };
  const onMove = (e) => {
    const [x, y] = local(e), now = performance.now();
    if (ptr && ptr.id === e.pointerId) {
      const dt = (now - ptr.t) / 1000;
      if (wake) { wake.x1 = x; wake.y1 = y; wake.dt += dt; } else wake = { x0: ptr.x, y0: ptr.y, x1: x, y1: y, dt };
      if (!reduce) addTrail(x, y, false);
    } else if (!reduce) addTrail(x, y, true);
    ptr = { id: e.pointerId, x, y, t: now };
    if (drag && drag.id === e.pointerId) {
      const dx = x - drag.x, dy = y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.moved) {
        const k = 4.2 / Math.max(260, W);
        const dyaw = (x - drag.lx) * k, dt = Math.max(0.004, (now - drag.lt) / 1000);
        yaw += dyaw; yawGoal = null;
        drag.v = 0.7 * (dyaw / dt) + 0.3 * drag.v;
        if (e.pointerType !== "touch") pitch = Math.max(-0.35, Math.min(1.25, pitch + (y - drag.ly) * k * 0.8));
      }
      drag.lx = x; drag.ly = y; drag.lt = now;
    } else if (e.pointerType === "mouse" && !reduce) {
      tiltGX = (x / W - 0.5) * 0.22; tiltGY = (y / H - 0.5) * 0.14;   // gentle parallax while hovering
    }
    kick();
  };
  const onDown = (e) => {
    if (e.button) return;
    const [x, y] = local(e);
    drag = { id: e.pointerId, x, y, lx: x, ly: y, lt: performance.now(), t0: performance.now(), v: 0, moved: false };
    ptr = { id: e.pointerId, x, y, t: performance.now() };
    yawV = 0;
    if (e.pointerType !== "touch") { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
    fig.classList.add("is-dragging");
    kick();
  };
  const onUp = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    fig.classList.remove("is-dragging");
    if (!d.moved && e.type === "pointerup" && performance.now() - d.t0 < 500) {
      const now = performance.now();
      tapCount(1);
      const dbl = lastTap && now - lastTap.t < 340 && Math.hypot(d.x - lastTap.x, d.y - lastTap.y) < 40;
      lastTap = dbl ? null : { t: now, x: d.x, y: d.y };
      if (dbl) scatter(d.x, d.y);
      else if (!reduce) { waves.push({ x: d.x, y: d.y, t0: simT }); if (waves.length > 4) waves.shift(); }
    } else if (d.moved && !reduce) yawV = Math.max(-6, Math.min(6, d.v));
    if (e.pointerType === "touch") ptr = null;
    kick();
  };
  /* Taps are counted (a small readout); a double-tap scatters the cloud and it gathers again, as a wave. */
  const tapsBtn = fig.querySelector(".wi-cloud-taps"), tapsN = tapsBtn && tapsBtn.querySelector("b");
  let taps = 0, lastTap = null;
  const tapCount = (k) => {
    taps += k;
    if (tapsN) tapsN.textContent = String(taps);
    if (tapsBtn && !reduce) { tapsBtn.classList.remove("is-bump"); void tapsBtn.offsetWidth; tapsBtn.classList.add("is-bump"); }
  };
  const scatter = (x, y) => {
    if (tapsBtn) { tapsBtn.classList.remove("is-scatter"); void tapsBtn.offsetWidth; tapsBtn.classList.add("is-scatter"); }
    if (reduce) return;   // reduced motion: the count still answers; the points stay put
    const r = rng((taps * 7919) >>> 0 || 1);
    for (let i = 0; i < N; i++) {
      let dx = PX[i] + (r() - 0.5) * 0.6, dy = PY[i] + (r() - 0.5) * 0.6, dz = PZ[i] + (r() - 0.5) * 0.6;
      const d = Math.hypot(dx, dy, dz) || 1, sp = 5 + r() * 4;
      VX[i] += (dx / d) * sp; VY[i] += (dy / d) * sp; VZ[i] += (dz / d) * sp;
      DL[i] = 0.35 + (i / N) * 0.5 + r() * 0.1;   // hang apart a moment, then gather top to bottom
      HP[i] = Math.min(1, 0.6 + r() * 0.4);
    }
    if (x != null) { waves.push({ x, y, t0: simT }); if (waves.length > 4) waves.shift(); }
    kick();
  };
  const onLeave = (e) => { if (e.pointerType === "mouse") { ptr = null; tiltGX = tiltGY = 0; kick(); } };

  /* hover / focus anywhere that names a tool drives the shape. Letting go waits a moment (so the pointer can cross the
     gap to the caption's "See it" link), and the caption holds the hovered shape while the pointer or focus is inside it. */
  let offT = 0, capHold = 0;   // capHold: bit 1 = pointer inside the caption, bit 2 = focus inside it
  const release = () => { clearTimeout(offT); offT = setTimeout(() => { offT = 0; if (capHold) return; if (hoverKey) { hoverKey = null; want(); } }, 300); };
  const bindNamed = (el, k, sig) => {
    const on = () => { clearTimeout(offT); offT = 0; hoverKey = k; want(); }, off = () => { if (hoverKey === k) release(); };
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") on(); }, sig);
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") off(); }, sig);
    el.addEventListener("focusin", on, sig);
    el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) off(); }, sig);
  };
  const bindCap = (sig) => {
    if (!capEl) return;
    capEl.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { capHold |= 1; clearTimeout(offT); offT = 0; } }, sig);
    capEl.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { capHold &= ~1; if (hoverKey) release(); } }, sig);
    capEl.addEventListener("focusin", () => { capHold |= 2; clearTimeout(offT); offT = 0; }, sig);
    capEl.addEventListener("focusout", (e) => {
      if (capEl.contains(e.relatedTarget)) return;
      capHold &= ~2;
      // wait for focus to land, then bring the caption up to date (it was not rebuilt while it held focus)
      setTimeout(() => { if (capEl.contains(document.activeElement)) return; if (hoverKey && !keys.includes(document.activeElement)) release(); if (capPending) setCap(shape); }, 0);
    }, sig);
  };

  /* ---------- Lifecycle ---------- */
  const init = () => {
    ctl = new AbortController();
    const sig = { signal: ctl.signal }, psig = { signal: ctl.signal, passive: true };
    alloc(innerWidth < 480 ? 1000 : innerWidth < 700 ? 1300 : 2600);
    formed = false; shape = ""; simT = 0; trail = []; waves = []; wake = null; drag = null; ptr = null;
    perf.ema = 0; perf.over = 0; perf.under = 0; perf.ceil = 0; perf.raised = -1e9; capKey = null; capPending = false;
    readColours(); resize();
    setShape(hoverKey || pinKey || "idle");
    if (!reduce) for (let i = 0; i < N; i++) DL[i] = 0.15 + (i / N) * 0.6;   // the first gathering, also as a wave

    canvas.addEventListener("pointerdown", onDown, sig);
    canvas.addEventListener("pointermove", onMove, psig);
    canvas.addEventListener("pointerup", onUp, sig);
    canvas.addEventListener("pointercancel", onUp, sig);
    canvas.addEventListener("pointerleave", onLeave, sig);
    keys.forEach((b) => {
      const k = b.dataset.k;
      bindNamed(b, k, sig);
      // a click pins (or unpins) the tool, and shows it as pressed even when its shape is already up from the hover
      b.addEventListener("click", () => { pinKey = pinKey === k ? null : k; hoverKey = null; clearTimeout(offT); offT = 0; want(); }, sig);
    });
    document.querySelectorAll(".wi-item[data-live-name] .wi-row, .wi-card[data-live-name]").forEach((el) => {
      const host = el.closest("[data-live-name]"), k = BY_NAME[(host.dataset.liveName || "").toLowerCase()];
      if (k) bindNamed(el, k, sig);
    });
    bindCap(sig);
    if (tapsBtn) tapsBtn.addEventListener("click", () => { lastTap = null; scatter(W / 2, H / 2); }, sig);
    fig.addEventListener("click", (e) => { // "See it ↓": bring the tool's ring card forward
      const a = e.target.closest("[data-cloud-go]");
      if (!a) return;
      const k = shape, card = k && TOOLS[k] && document.querySelector(`.wi-card[data-live-name="${TOOLS[k].name}"]`);
      if (!card || card.hidden) return;
      e.preventDefault();
      document.getElementById("shipped").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      const l = card.querySelector("a[href], button");
      setTimeout(() => { if (l) l.focus({ preventScroll: true }); const g = card.parentElement; if (g.classList.contains("is-row")) g.scrollLeft = card.offsetLeft - g.firstElementChild.offsetLeft; }, reduce ? 0 : 450);
    }, sig);
    document.addEventListener("visibilitychange", setRunning, sig);

    ro = new ResizeObserver(resize); ro.observe(canvas);
    armDpr();
    io = new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; setRunning(); }, { rootMargin: "60px" });
    io.observe(canvas);
    mo = new MutationObserver(readColours); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  };
  const destroy = () => {
    running = false; cancelAnimationFrame(raf); raf = 0;
    if (ctl) ctl.abort();
    ctl = null; armDpr();
    [io, ro, mo].forEach((o) => o && o.disconnect());
    io = ro = mo = ctl = null;
    clearTimeout(offT); offT = 0; capHold = 0;
    targets = {}; bucket = null; cellStart = cellItems = null; trail = []; waves = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  addEventListener("pagehide", destroy);
  addEventListener("pageshow", (e) => { if (e.persisted) { onScreen = false; init(); } });
  init();
})();
