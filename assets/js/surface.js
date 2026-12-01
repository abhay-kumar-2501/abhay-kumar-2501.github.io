/* Sentiment case: strategy minus buy-and-hold as a wireframe surface,
   by end date (x) and holding window (y), from the holdout rows in sentiment.json.
   Canvas 2D, orthographic, hidden-line by painter's order. Built only if the data loads.
   Collapsed behind "Show the 3D view" so it never dominates the page; the hovered cell's read-out
   sits in the empty left third of the frame on wide screens, and under the frame on phones. */
(() => {
  const AK = window.AK, anchor = document.querySelector(".cs-pull");
  if (!AK || !anchor) return;
  const reduce = AK.reduce, D2R = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const when = (y) => MON[Math.min(11, Math.floor((y % 1) * 12))] + " " + Math.floor(y);
  const VR = 0.62, ZS = 0.011, ZF = -45; // height units per point

  fetch(AK.root + "assets/data/sentiment.json?v=2").then((r) => r.ok ? r.json() : Promise.reject(r.status)).then((data) => {
    const rows = data.holdout.rows, B = rows.map((r) => r[1]), S = rows.map((r) => r[2]);
    const DAYS = 522 / (rows.length - 1);   // trading days per row (1: a $1 start row, then one row per holdout day)
    const W = [], T = [];
    for (let w = 12; w <= 180; w += 12) W.push(w);   // windows in rows (about 12 to 180 trading days)
    for (let t = 9; t < rows.length; t += 9) T.push(t);
    const NI = T.length, NJ = W.length;
    // Z[j][i] in percentage points; L[j][i] actual window used (clipped at the holdout start)
    const Z = W.map((w) => T.map((t) => { const a = Math.max(0, t - w); return 100 * ((S[t] / S[a] - 1) - (B[t] / B[a] - 1)); }));
    const L = W.map((w) => T.map((t) => t - Math.max(0, t - w)));
    let below = 0, best = [-1e9], worst = [1e9];
    Z.forEach((row, j) => row.forEach((z, i) => {
      if (z < 0) below++;
      if (z > best[0]) best = [z, i, j];
      if (z < worst[0]) worst = [z, i, j];
    }));
    const cellTxt = (c) => `${Math.round(Math.abs(c[0]))} points ${c[0] < 0 ? "behind" : "ahead"} (${Math.round(L[c[2]][c[1]] * DAYS)}-day window ending ${when(rows[T[c[1]]][0])})`;

    /* ---------- DOM ---------- */
    const block = document.createElement("div");
    block.className = "wrap surf-block";
    block.innerHTML = `<div class="surf-lead" data-reveal><p class="body">One more way to check ourselves: does the result change if you pick a different window?</p>
        <button type="button" class="sx-btn surf-open" aria-expanded="false" aria-controls="surf-fig">Show the 3D view <span aria-hidden="true">↓</span></button></div>
      <figure class="surf" id="surf-fig" hidden>
        <div class="surf-stage"><div class="surf-frame" tabindex="0" role="img"><canvas></canvas></div>
          <p class="surf-read" aria-live="polite"><span class="label">Read a cell</span><span class="surf-read-t">Point at the surface (or tap it) to read one window.</span></p></div>
        <div class="surf-ctl"><button type="button" data-turn="-15" aria-label="Turn left">◀</button><button type="button" data-turn="15" aria-label="Turn right">▶</button><button type="button" data-reset>Reset view</button></div>
        <figcaption class="note"><span class="label">Fig. 5</span> Strategy minus buy-and-hold over the holdout, for every end date and holding window. <span class="surf-how">Drag to turn it; pull a point to try a what-if.</span> Computed from the instructor&rsquo;s daily holdout results.</figcaption>
      </figure>`;
    anchor.after(block);
    const frame = block.querySelector(".surf-frame"), cv = block.querySelector("canvas"), read = block.querySelector(".surf-read-t");
    const surfFig = block.querySelector(".surf"), openBtn = block.querySelector(".surf-open");
    const IDLE = matchMedia("(hover: none) and (pointer: coarse)").matches ? "Tap the surface to read one window." : "Point at the surface (or tap it) to read one window.";
    read.textContent = IDLE;
    openBtn.addEventListener("click", () => {
      const open = surfFig.hidden;
      surfFig.hidden = !open;
      openBtn.setAttribute("aria-expanded", String(open));
      openBtn.innerHTML = open ? `Hide the 3D view <span aria-hidden="true">↑</span>` : `Show the 3D view <span aria-hidden="true">↓</span>`;
      if (open) requestAnimationFrame(() => draw());
    });
    frame.setAttribute("aria-label", `Surface of strategy minus buy-and-hold returns. ${Math.round(100 * below / (NI * NJ))}% of cells are below zero. Best cell: ${cellTxt(best)}. Worst: ${cellTxt(worst)}.`);
    AK.observe(block);
    // Pulling a point needs a mouse or pen (on touch a drag turns the surface), so touch gets its own wording.
    const howEl = block.querySelector(".surf-how"), mqTouch = matchMedia("(hover: none) and (pointer: coarse)");
    const syncHow = () => { if (howEl) howEl.textContent = mqTouch.matches ? "Drag sideways to turn it; tap a cell to read it." : "Drag to turn it; pull a point to try a what-if."; };
    syncHow();
    if (mqTouch.addEventListener) mqTouch.addEventListener("change", syncHow);

    /* ---------- State ---------- */
    const YAW0 = -28, PITCH0 = 32;
    let yaw = reduce ? YAW0 : YAW0 - 20, pitch = PITCH0, vyaw = 0, raf = 0, anim = null, seen = false;
    let hov = null, pull = null; // pull: {i, j, dz, t0, z0}
    let C = {}, P = [], scale = 1, cx = 0, cy = 0, w = 0, h = 0;
    const colors = () => { ["--ink", "--ink-3", "--paper-2", "--up", "--down", "--mono"].forEach((k) => C[k] = AK.css(k)); C.play = AK.css("--play") || AK.css("--accent"); };
    colors();

    const off = (i, j) => {
      if (!pull || !pull.dz) return 0;
      const d2 = (i - pull.i) ** 2 + (j - pull.j) ** 2;
      return pull.dz * Math.exp(-d2 / 18); // sigma = 3 cells
    };
    // world: u (time) -1..1, v (window) -VR..VR, z up
    const proj = (u, v, z) => {
      const cy_ = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R), cp = Math.cos(pitch * D2R), sp = Math.sin(pitch * D2R);
      const x = u * cy_ - v * sy, d = u * sy + v * cy_;
      return { x: cx + x * scale, y: cy - (z * cp + d * sp) * scale, d: d * cp - z * sp };
    };
    // Fit once per size, at the default view, so turning never zooms.
    let fitW = 0, fitH = 0;
    const fit = () => {
      if (fitW === w && fitH === h) return;
      fitW = w; fitH = h;
      const y0 = yaw, p0 = pitch; yaw = YAW0; pitch = PITCH0; scale = 1; cx = cy = 0;
      const pts = [];
      [-1, 1].forEach((u) => [-VR, VR].forEach((v) => [ZF, 0].forEach((z) => pts.push(proj(u, v, z * ZS)))));
      Z.forEach((row, j) => row.forEach((z, i) => pts.push(proj(U(i), V(j), z * ZS))));
      yaw = y0; pitch = p0;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      // l r t b. Wide frames keep their left third clear for the cell read-out (surface.css places it there).
      const pad = w < 520 ? [40, 40, 26, 30] : w >= 700 ? [Math.round(w * 0.3), 104, 30, 34] : [56, 70, 30, 34];
      scale = Math.min((w - pad[0] - pad[1]) / (Math.max(...xs) - Math.min(...xs)), (h - pad[2] - pad[3]) / (Math.max(...ys) - Math.min(...ys)));
      cx = pad[0] - Math.min(...xs) * scale + (w - pad[0] - pad[1] - (Math.max(...xs) - Math.min(...xs)) * scale) / 2;
      cy = pad[2] - Math.min(...ys) * scale + (h - pad[2] - pad[3] - (Math.max(...ys) - Math.min(...ys)) * scale) / 2;
    };
    const U = (i) => -1 + 2 * i / (NI - 1), V = (j) => -VR + 2 * VR * j / (NJ - 1);

    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr)) cv.width = Math.round(w * dpr);
      if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
      const x = cv.getContext("2d");
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, w, h);
      const small = w < 520, fs = small ? 10 : 11;
      block.classList.toggle("is-wide", w >= 700);
      fit();
      x.font = `400 ${fs}px ${C["--mono"] || "monospace"}`;
      x.lineWidth = 1; x.lineJoin = "round";
      P = Z.map((row, j) => row.map((z, i) => proj(U(i), V(j), (z + off(i, j)) * ZS)));

      // box: floor frame (solid hairline), zero plane (dotted), value axis at the leftmost corner
      const K = [[-1, -VR], [1, -VR], [1, VR], [-1, VR]], fl = K.map((k) => proj(k[0], k[1], ZF * ZS)), zr = K.map((k) => proj(k[0], k[1], 0));
      const poly = (pts) => { x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.stroke(); };
      x.strokeStyle = C["--ink-3"]; x.globalAlpha = 0.45; poly(fl); x.globalAlpha = 1;
      x.setLineDash([1.5, 3]); poly(zr);
      const lc = fl.indexOf(fl.reduce((m, p) => p.x < m.x ? p : m)), ax = K[lc];
      const ticks = [20, 0, -20, -40].map((pt) => [pt, proj(ax[0], ax[1], pt * ZS)]);
      const top = proj(ax[0], ax[1], 22 * ZS);
      x.beginPath(); x.moveTo(fl[lc].x, fl[lc].y); x.lineTo(top.x, top.y); x.stroke();
      x.setLineDash([]);
      ticks.forEach(([, p]) => { x.beginPath(); x.moveTo(p.x - 4, p.y); x.lineTo(p.x, p.y); x.stroke(); });

      // quads, far to near
      const q = [];
      for (let j = 0; j < NJ - 1; j++) for (let i = 0; i < NI - 1; i++) {
        const a = P[j][i], b = P[j][i + 1], cc = P[j + 1][i + 1], d = P[j + 1][i];
        q.push({ a, b, cc, d, z: Z[j][i] + Z[j][i + 1] + Z[j + 1][i + 1] + Z[j + 1][i], dd: a.d + b.d + cc.d + d.d, wt: pull ? Math.abs(off(i + .5, j + .5)) / (Math.abs(pull.dz) || 1) : 0 });
      }
      q.sort((m, n) => n.dd - m.dd);
      x.fillStyle = C["--paper-2"]; x.lineWidth = 0.8;
      q.forEach((o) => {
        x.beginPath(); x.moveTo(o.a.x, o.a.y); x.lineTo(o.b.x, o.b.y); x.lineTo(o.cc.x, o.cc.y); x.lineTo(o.d.x, o.d.y); x.closePath();
        x.fill();
        const dashed = pull && pull.dz && o.wt > 0.2;
        x.setLineDash(dashed ? [3, 3] : []);
        x.strokeStyle = dashed ? C.play : o.z < 0 ? C["--down"] : C["--up"];
        x.globalAlpha = dashed ? 1 : 0.6; // the gain/loss wire is muted, so the visitor's own pull (plum) reads first
        x.stroke();
      });
      x.globalAlpha = 1; x.setLineDash([]); x.lineWidth = 1;

      // labels (drawn last so the surface never hides them)
      x.fillStyle = C["--ink-3"]; x.textBaseline = "middle"; x.textAlign = "right";
      ticks.forEach(([pt, p]) => x.fillText((pt > 0 ? "+" : pt < 0 ? "−" : "") + Math.abs(pt), p.x - 7, p.y));
      x.textAlign = "center"; x.fillText("pts", top.x, top.y - 9);
      // time axis on the lower long floor edge, window axis on the lower short floor edge
      const vn = proj(0, -VR, ZF * ZS).y > proj(0, VR, ZF * ZS).y ? -VR : VR, un = proj(-1, 0, ZF * ZS).y > proj(1, 0, ZF * ZS).y ? -1 : 1;
      [2024.5, 2025, 2025.5, 2026].forEach((yr) => {
        const i = T.findIndex((t) => rows[t][0] >= yr);
        if (i < 0) return;
        const p = proj(U(i), vn * 1.2, ZF * ZS);
        x.fillText(yr % 1 ? "Jul " + Math.floor(yr) : String(yr), p.x, p.y + 6);
      });
      [12, 96, 180].forEach((wv) => {
        const j = W.indexOf(wv), p = proj(un * 1.08, V(j), ZF * ZS);
        x.textAlign = p.x < cx ? "right" : "left";
        x.fillText(Math.round(wv * DAYS) + (wv === 180 && !small ? "-day window" : " d"), p.x, p.y + 6);
      });

      if (hov) {
        const p = P[hov.j][hov.i];
        x.fillStyle = pull ? C.play : C["--ink"];
        x.beginPath(); x.arc(p.x, p.y, 3.5, 0, 7); x.fill();
      }
    };

    const say = () => {
      if (!hov) return;
      if (pull && pull.held) {
        const v = Math.round(pull.dz);
        read.innerHTML = `<b class="surf-play">Your what-if: ${v < 0 ? "−" : "+"}${Math.abs(v)} pts</b> here. Let go to see what happened.`;
        return;
      }
      const z = Z[hov.j][hov.i], r = Math.round(Math.abs(z));
      read.innerHTML = `<b>${Math.round(L[hov.j][hov.i] * DAYS)}-day window</b> ending ${when(rows[T[hov.i]][0])}<span class="surf-read-v ${z < 0 ? "is-down" : "is-up"}">strategy ${r ? `${r} pts ${z < 0 ? "behind" : "ahead of"}` : "level with"} buy-and-hold</span>`;
    };

    /* ---------- Animation (only while something moves) ---------- */
    const loop = (now) => {
      raf = 0;
      let more = false;
      if (anim) {
        const k = clamp((now - anim.t0) / anim.ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
        yaw = anim.y0 + (anim.y1 - anim.y0) * e; pitch = anim.p0 + (anim.p1 - anim.p0) * e;
        if (k < 1) more = true; else anim = null;
      } else if (Math.abs(vyaw) > 0.02) {
        yaw = clamp(yaw + vyaw, -70, 70); vyaw *= 0.9; more = true;
      }
      if (pull && !pull.held) {
        const t = (now - pull.t0) / 1000;
        if (t >= 0.6) { pull = null; say(); } else { pull.dz = pull.z0 * Math.exp(-6 * t) * Math.cos(9 * t); more = true; }
      }
      draw();
      if (more && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const turnTo = (y1, p1, ms) => {
      y1 = clamp(y1, -70, 70); p1 = clamp(p1, 15, 65); vyaw = 0;
      if (reduce || !ms) { yaw = y1; pitch = p1; anim = null; draw(); return; }
      anim = { y0: yaw, p0: pitch, y1, p1, t0: performance.now(), ms }; kick();
    };

    /* ---------- Pointer ---------- */
    const nearest = (mx, my, lim) => {
      let bd = lim * lim, hit = null;
      P.forEach((row, j) => row.forEach((p, i) => { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < bd) { bd = d; hit = { i, j }; } }));
      return hit;
    };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let drag = null;
    cv.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const [mx, my] = pos(e), touch = e.pointerType === "touch";
      const hit = touch ? null : nearest(mx, my, 7);
      drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, moved: false, touch, id: e.pointerId };
      anim = null; vyaw = 0;
      if (hit) { hov = hit; pull = { i: hit.i, j: hit.j, dz: 0, held: true }; drag.pull = true; say(); }
      if (!touch) try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener("pointermove", (e) => {
      const [mx, my] = pos(e);
      if (!drag) {
        if (e.pointerType === "touch") return;
        const hit = nearest(mx, my, 18);
        cv.style.cursor = nearest(mx, my, 7) ? "ns-resize" : "";
        if ((hit && hov && hit.i === hov.i && hit.j === hov.j) || (!hit && !hov)) return;
        hov = hit; say(); draw();
        return;
      }
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
      if (drag.pull) {
        pull.dz = clamp(pull.dz - dy / (scale * Math.cos(pitch * D2R) * ZS), -60, 60);
      } else {
        yaw = clamp(yaw + dx * 0.4, -70, 70);
        if (!drag.touch) pitch = clamp(pitch + dy * 0.3, 15, 65);
        vyaw = dx * 0.4 * 16 / Math.max(8, e.timeStamp - drag.t);
      }
      drag.lx = e.clientX; drag.ly = e.clientY; drag.t = e.timeStamp;
      say(); draw();
    });
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (d.pull) {
        pull.held = false;
        if (reduce || !pull.dz) { pull = null; say(); draw(); } else { pull.z0 = pull.dz; pull.t0 = performance.now(); kick(); }
      } else if (e.type === "pointercancel") vyaw = 0;
      else if (!d.moved) {
        const [mx, my] = pos(e), hit = nearest(mx, my, d.touch ? 24 : 18);
        hov = hit; say(); draw();
      } else if (!reduce && e.timeStamp - d.t < 60 && e.type === "pointerup") kick();
      else vyaw = 0;
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => { if (!drag && hov && !pull) { hov = null; cv.style.cursor = ""; draw(); } });

    /* ---------- Keyboard + buttons ---------- */
    frame.addEventListener("keydown", (e) => {
      const m = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
      if (!m) return;
      e.preventDefault();
      turnTo(yaw + m[0], pitch + m[1], 0);
    });
    block.querySelectorAll("[data-turn]").forEach((b) => b.addEventListener("click", () => turnTo(yaw + +b.dataset.turn, pitch, 320)));
    block.querySelector("[data-reset]").addEventListener("click", () => { hov = null; read.textContent = IDLE; turnTo(YAW0, PITCH0, 500); });

    /* ---------- Lifecycle ---------- */
    addEventListener("ak:theme", () => { colors(); draw(); });
    if ("ResizeObserver" in window) new ResizeObserver(() => draw()).observe(cv); else addEventListener("resize", draw);
    new IntersectionObserver((en) => {
      if (!en[0].isIntersecting) return;
      draw();
      if (!seen && !reduce) turnTo(YAW0, PITCH0, 1400);
      seen = true;
    }, { threshold: 0.35 }).observe(frame);
    draw();
  }).catch(() => {});
})();
