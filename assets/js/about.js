/* =========================================================
   04 — About & Contact
   · Interest tiles: line drawings and cue chips (the toys live in about-play.js)
   · The monogram plate: its line can be bent and plucked, and springs back; the plate tilts
   · Status board: a clock that compares University Park with the visitor's time, a day arc,
     and a semester rail that can be scrubbed through the degree
   · Correspondence: a calling card that flips (button or drag), copy pills with confirmation,
     a subject line every email link picks up, and the hour in University Park
   Motion runs on AK.detail's shared loop and springs when that layer is up (it loads late, so
   everything here asks for it at the moment it moves), with a local fallback of the same shape.
   Reduced motion keeps every control and drops the travel.
   ========================================================= */
(() => {
  const AK = window.AK || {};
  const EMAIL = AK.EMAIL || "codeabhay3@gmail.com";
  const LINKEDIN = AK.LINKEDIN || "https://www.linkedin.com/in/abhay-kumar2501/";
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");
  const reduced = () => mqReduce.matches;
  const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));
  const ac = new AbortController();
  const on = (t, type, fn, opt = {}) => t.addEventListener(type, fn, { ...opt, signal: ac.signal });
  const cleanups = [];

  // Keep links in sync with the shared runtime.
  if (AK.RESUME) document.querySelectorAll("[data-resume]").forEach((a) => (a.href = AK.RESUME));
  if (AK.LINKEDIN) document.querySelectorAll("[data-linkedin]").forEach((a) => (a.href = AK.LINKEDIN));
  document.querySelectorAll("[data-email]").forEach((a) => (a.href = "mailto:" + EMAIL));
  document.querySelectorAll("[data-email-text]").forEach((a) => (a.textContent = EMAIL));

  /* =========================================================
     Motion core: AK.detail's loop and springs, or a local twin
     ========================================================= */
  const D = () => (window.AK && window.AK.detail) || null;
  const local = new Set();
  let lraf = 0, llast = 0;
  const lloop = (now) => {
    const dt = Math.min(0.064, Math.max(0.001, (now - llast) / 1000)); llast = now;
    for (const t of [...local]) { let keep = false; try { keep = t(dt, now); } catch (e) { console.error(e); } if (!keep) local.delete(t); }
    lraf = local.size ? requestAnimationFrame(lloop) : 0;
  };
  const run = (task) => {
    const d = D();
    if (d) { d.wake(task); return; }
    local.add(task);
    if (!lraf) { llast = performance.now(); lraf = requestAnimationFrame(lloop); }
  };
  const halt = (task) => { const d = D(); if (d) d.sleep(task); local.delete(task); };
  // Same step as AK.detail.spring: semi-implicit Euler in 4 ms substeps.
  const localSpring = (o = {}) => {
    const s = { x: o.from || 0, v: 0, target: o.from || 0, k: o.k || 210, c: o.c || 24, eps: o.eps || 0.01 };
    const draw = o.onFrame || (() => {});
    const tick = (dt) => {
      while (dt > 0) { const h = Math.min(dt, 0.004); s.v += (-s.k * (s.x - s.target) - s.c * s.v) * h; s.x += s.v * h; dt -= h; }
      if (Math.abs(s.v) < s.eps * 4 && Math.abs(s.x - s.target) < s.eps) { s.x = s.target; s.v = 0; draw(s.x, 0); return false; }
      draw(s.x, s.v);
      return true;
    };
    s.set = (t, snap) => {
      s.target = t;
      if (snap || reduced() || document.hidden) { halt(tick); s.x = t; s.v = 0; draw(t, 0); return s; }
      if (s.x !== t || s.v) run(tick);
      return s;
    };
    s.kick = (v) => { if (reduced()) return s; s.v += v; run(tick); return s; };
    s.jump = (x) => { s.x = x; draw(x, s.v); if (x !== s.target) run(tick); return s; };
    s.stop = () => halt(tick);
    return s;
  };
  const spring = (o) => { const d = D(); return d ? d.spring(o) : localSpring(o); };
  // A one-shot draw per frame, however many springs asked for it.
  const painter = (fn) => { const task = () => { fn(); return false; }; return () => run(task); };
  // Shared with about-play.js.
  AK.abMotion = { run, halt, spring, painter, reduced };

  /* ---------- Toast + copy ---------- */
  const toast = document.querySelector(".toast");
  let toastT = 0;
  const say = (msg) => {
    if (!toast) return;
    clearTimeout(toastT);
    toast.textContent = msg;
    toast.classList.remove("show");
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("show")));
    toastT = setTimeout(() => toast.classList.remove("show"), 2400);
  };
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;left:-9999px";
      document.body.append(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (err) {}
      ta.remove();
      return ok;
    }
  };

  /* ---------- Waveform (The Weeknd tile) ---------- */
  const wave = document.querySelector(".wave");
  if (wave) {
    const NS = "http://www.w3.org/2000/svg";
    const N = 44, x0 = 20, x1 = 300, mid = 70, w = (x1 - x0) / N;
    const axis = document.createElementNS(NS, "path");
    axis.setAttribute("d", `M${x0} ${mid} H${x1}`);
    axis.setAttribute("class", "wave-axis");
    wave.append(axis);
    for (let i = 0; i < N; i++) {
      // Deterministic, music-like envelope — decorative, not data.
      const t = i / (N - 1);
      const env = Math.sin(Math.PI * t) * 0.75 + 0.25;
      const h = Math.max(6, (Math.abs(Math.sin(i * 1.7) * 0.6 + Math.sin(i * 0.43) * 0.4)) * 96 * env);
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", (x0 + i * w + w * 0.2).toFixed(2));
      r.setAttribute("width", (w * 0.6).toFixed(2));
      r.setAttribute("y", (mid - h / 2).toFixed(2));
      r.setAttribute("height", h.toFixed(2));
      r.setAttribute("rx", "1");
      r.style.setProperty("--wd", `${((i * 0.137) % 1.1).toFixed(3)}s`);
      wave.append(r);
    }
  }

  /* =========================================================
     Interest tiles: on touch there is no hover, so drawings draw when they scroll in
     ========================================================= */
  const noHover = matchMedia("(hover: none)").matches;
  document.querySelectorAll(".tile").forEach((tile) => {
    const art = tile.querySelector(".tile-art");
    if (!art) return;
    const cue = document.createElement("span");
    cue.className = "tile-cue";
    cue.setAttribute("aria-hidden", "true");
    cue.textContent = tile.dataset.cue || (noHover ? "Tap to play" : "Hover to draw");
    art.append(cue);
    on(tile, "mouseenter", () => tile.classList.add("was-on"));
    on(tile, "focusin", () => tile.classList.add("was-on"));
    if (noHover) on(tile, "ak:in", () => setTimeout(() => tile.classList.add("is-on", "was-on"), 350));
  });

  /* ---------- Bio: the six tools open live, in the dialog (live-dialog.js routes the click) ---------- */
  document.querySelectorAll(".ab-tool").forEach((a) => {
    a.setAttribute("aria-haspopup", "dialog");
    a.setAttribute("aria-label", `${a.textContent.trim()}: ${a.dataset.toolName}, opens live`);
    a.title = `${a.dataset.toolName} · opens live`;
  });

  /* =========================================================
     The monogram plate
     Its rising line is twenty-five points on springs. Drag across the plate to bend it (the
     pull falls off as a Gaussian around the pointer), tap to pluck it, let go and it rings
     back to its shape. Keyboard: ← → pick a point, ↑ ↓ pluck it.
     ========================================================= */
  const initPlate = (fig) => {
    const plate = fig.querySelector(".plate"), svg = plate && plate.querySelector(".plate-line");
    const path = svg && svg.querySelector("path");
    if (!path) return;
    const hint = fig.querySelector(".plate-hint");
    const nums = (path.getAttribute("d").match(/-?\d+(\.\d+)?/g) || []).map(Number);
    const raw = [];
    for (let i = 0; i + 1 < nums.length; i += 2) raw.push([nums[i], nums[i + 1]]);
    if (raw.length < 2) return;
    // Upsample: two points between each original pair, so a bend curves instead of kinking.
    const pts = [];
    for (let i = 0; i < raw.length - 1; i++) for (let j = 0; j < 3; j++) {
      const t = j / 3; pts.push([raw[i][0] + (raw[i + 1][0] - raw[i][0]) * t, raw[i][1] + (raw[i + 1][1] - raw[i][1]) * t]);
    }
    pts.push(raw[raw.length - 1]);
    const N = pts.length, W = 300, H = 80, SIG = 34;
    const baseAt = (x) => {
      for (let i = 0; i < N - 1; i++) if (x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / ((pts[i + 1][0] - pts[i][0]) || 1); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; }
      return pts[N - 1][1];
    };
    const cur = pts.map((p) => p[1]);
    const curAt = (x) => {
      for (let i = 0; i < N - 1; i++) if (x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / ((pts[i + 1][0] - pts[i][0]) || 1); return cur[i] + (cur[i + 1] - cur[i]) * t; }
      return cur[N - 1];
    };
    const dot = document.createElement("span");
    dot.className = "plate-dot"; dot.setAttribute("aria-hidden", "true");
    plate.append(dot);
    const sheen = document.createElement("i");
    sheen.className = "plate-sheen"; sheen.setAttribute("aria-hidden", "true");
    plate.append(sheen);
    let cursorX = -1, keyIdx = Math.round(N * 0.6);
    const placeDot = () => {
      if (cursorX < 0) { dot.classList.remove("is-on"); return; }
      const pr = plate.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      if (!sr.width) return;
      const x = sr.left - pr.left + (cursorX / W) * sr.width, y = sr.top - pr.top + (curAt(cursorX) / H) * sr.height;
      dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      dot.classList.add("is-on");
    };
    const draw = painter(() => {
      path.setAttribute("d", "M" + pts.map((p, i) => `${p[0].toFixed(1)} ${cur[i].toFixed(1)}`).join(" L"));
      placeDot();
    });
    const sp = pts.map((p, i) => spring({ k: 150, c: 6.5, from: p[1], eps: 0.02, onFrame: (x) => { cur[i] = x; draw(); } }));
    const say = (t) => { if (hint) hint.textContent = t; };
    const fineNow = () => mqFine.matches;
    say(fineNow() ? "Drag across it to bend the line." : "Tap the plate, or drag sideways, to bend the line.");

    const svgPos = (e) => {
      const r = svg.getBoundingClientRect();
      return { x: clamp(0, W, ((e.clientX - r.left) / (r.width || 1)) * W), y: ((e.clientY - r.top) / (r.height || 1)) * H };
    };
    const bendTo = (x, y) => {
      const off = clamp(-90, 110, y) - baseAt(x);
      pts.forEach((p, i) => { const w = Math.exp(-((p[0] - x) ** 2) / (2 * SIG * SIG)); sp[i].set(p[1] + off * w); });
    };
    const release = () => pts.forEach((p, i) => sp[i].set(p[1]));
    // "plucks: n" on the plate: every pluck (tap, Enter, ↑ ↓) counts, and the number hops.
    const countEl = fig.querySelector(".plate-n"), countB = countEl && countEl.querySelector("b");
    let plucks = 0;
    const pluck = (x, dir) => {
      if (countB) {
        countB.textContent = String(++plucks);
        countEl.classList.add("is-on");
        countEl.classList.remove("is-tick"); void countEl.offsetWidth; countEl.classList.add("is-tick");
      }
      if (reduced()) { bendTo(x, baseAt(x) + dir * 22); setTimeout(release, 450); return; }
      pts.forEach((p, i) => { const w = Math.exp(-((p[0] - x) ** 2) / (2 * SIG * SIG)); sp[i].kick(dir * 420 * w); });
    };

    // Tilt + sheen for fine pointers.
    const tilt = { rx: 0, ry: 0, lo: 0, lx: 0.5, ly: 0.3 };
    const putTilt = painter(() => {
      plate.style.transform = Math.abs(tilt.rx) + Math.abs(tilt.ry) < 0.01 ? "" : `perspective(900px) rotateX(${tilt.rx.toFixed(3)}deg) rotateY(${tilt.ry.toFixed(3)}deg)`;
      plate.style.setProperty("--lx", (tilt.lx * 100).toFixed(1) + "%");
      plate.style.setProperty("--ly", (tilt.ly * 100).toFixed(1) + "%");
      plate.style.setProperty("--lo", tilt.lo.toFixed(3));
    });
    const ts = {};
    ["rx", "ry", "lo", "lx", "ly"].forEach((k) => (ts[k] = spring({ k: 150, c: 19, from: tilt[k], eps: 0.002, onFrame: (x) => { tilt[k] = x; putTilt(); } })));

    plate.tabIndex = 0;
    plate.setAttribute("role", "group");
    plate.setAttribute("aria-label", "Monogram plate with a rising line. Left and right arrows pick a point on the line, up and down pluck it.");
    plate.setAttribute("aria-roledescription", "bendable drawing");

    let grab = null, bent = false;
    on(plate, "pointerdown", (e) => {
      if (e.button) return;
      grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, type: e.pointerType };
      try { plate.setPointerCapture(e.pointerId); } catch (_) {}
      if (e.pointerType === "mouse") { const p = svgPos(e); cursorX = p.x; bendTo(p.x, p.y); grab.moved = true; plate.classList.add("is-bending"); }
    });
    on(plate, "pointermove", (e) => {
      const p = svgPos(e);
      if (e.pointerType === "mouse" && fineNow()) {
        const r = plate.getBoundingClientRect();
        const px = clamp(0, 1, (e.clientX - r.left) / r.width), py = clamp(0, 1, (e.clientY - r.top) / r.height);
        ts.rx.set((0.5 - py) * 4); ts.ry.set((px - 0.5) * 5); ts.lx.set(px); ts.ly.set(py); ts.lo.set(1);
      }
      if (!grab) { if (e.pointerType === "mouse") { cursorX = p.x; placeDot(); } return; }
      grab.far = Math.max(grab.far || 0, Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0));
      if (!grab.moved) {
        if (Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 6) return;
        grab.moved = true; plate.classList.add("is-bending");
      }
      cursorX = p.x;
      bendTo(p.x, p.y);
      bent = true;
    });
    const end = (e, cancelled) => {
      if (!grab) return;
      const g = grab; grab = null;
      plate.classList.remove("is-bending");
      // A press that never travelled 6px from where it began is a pluck, whatever the pointer (a mouse bends the
      // line on press for feedback, so that bend is let go first and the pluck rings from the rest shape).
      const still = !cancelled && (g.far || 0) < 6 && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6;
      if (still) { const p = svgPos(e); cursorX = p.x; if (g.type === "mouse") release(); pluck(p.x, -1); say("Plucked. It rings, then settles."); }
      else if (bent || g.type === "mouse") { release(); say("Let go, and it finds its own shape again."); }
      bent = false;
      if (g.type !== "mouse") setTimeout(() => { if (!grab) { cursorX = -1; placeDot(); } }, 900);
    };
    on(plate, "pointerup", (e) => end(e, false));
    on(plate, "pointercancel", (e) => { if (grab) { grab.moved = true; end(e, true); } });
    on(plate, "pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      if (!grab) { cursorX = -1; placeDot(); }
      ts.rx.set(0); ts.ry.set(0); ts.lo.set(0);
    });
    on(plate, "keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], pl = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (step) { e.preventDefault(); keyIdx = clamp(0, N - 1, keyIdx + step); cursorX = pts[keyIdx][0]; placeDot(); return; }
      if (pl || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        cursorX = pts[keyIdx][0];
        pluck(cursorX, pl || -1);
        say("Plucked. It rings, then settles.");
      }
    });
    on(plate, "focus", () => { if (plate.matches(":focus-visible")) { cursorX = pts[keyIdx][0]; placeDot(); } });
    on(plate, "blur", () => { cursorX = -1; placeDot(); });
    on(window, "resize", () => placeDot(), { passive: true });
    cleanups.push(() => { sp.forEach((s) => s.stop()); Object.values(ts).forEach((s) => s.stop()); });
  };
  const portrait = document.querySelector(".portrait");
  if (portrait) initPlate(portrait);

  /* =========================================================
     Status board: the clock, the day arc, and a comparison with the visitor's time
     ========================================================= */
  const ET = "America/New_York";
  let fmtET = null, fmtYou = null, partsET = null;
  try {
    fmtET = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ET });
    fmtYou = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
    partsET = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hour12: false, timeZone: ET });
  } catch (e) {}
  const nowET = () => {
    // Minutes since midnight in University Park, and the visitor's offset from it.
    const d = new Date();
    if (!partsET) return { min: d.getHours() * 60 + d.getMinutes(), diff: 0 };
    const p = {};
    partsET.formatToParts(d).forEach((x) => (p[x.type] = +x.value));
    const h = p.hour === 24 ? 0 : p.hour;
    const asUTC = Date.UTC(p.year, p.month - 1, p.day, h, p.minute);
    const youUTC = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
    return { min: h * 60 + p.minute, diff: Math.round((youUTC - asUTC) / 60000) };
  };
  const hm = (d) => {
    const s = Math.abs(d), h = Math.floor(s / 60), m = s % 60;
    return (d < 0 ? "−" : "+") + (m ? `${h} h ${m} m` : `${h} h`);
  };
  const clockBtn = document.querySelector(".board-clock");
  const clock = document.querySelector("[data-clock]");
  const there = document.querySelector("[data-there]");
  const thereDot = document.querySelector(".compose-dot");
  let showYou = false;
  const tick = () => {
    const t = nowET(), d = new Date();
    const etStr = fmtET ? fmtET.format(d).replace(/^24/, "00") : `${String(Math.floor(t.min / 60)).padStart(2, "0")}:${String(t.min % 60).padStart(2, "0")}`;
    if (clockBtn) {
      const where = clockBtn.querySelector(".board-where"), tz = clockBtn.querySelector(".board-tz");
      if (showYou) {
        where.textContent = "Your time";
        clock.textContent = fmtYou ? fmtYou.format(d).replace(/^24/, "00") : etStr;
        tz.textContent = t.diff ? `(${hm(t.diff)} from here)` : "(same as here)";
      } else {
        where.textContent = "University Park";
        clock.textContent = etStr;
        tz.textContent = "ET";
      }
      // The day arc: sun from 06:00 to 20:00, moon otherwise.
      const day = t.min >= 360 && t.min < 1200;
      const f = day ? (t.min - 360) / 840 : ((t.min - 1200 + 1440) % 1440) / 600;
      const sky = clockBtn.querySelector(".board-sky");
      sky.style.setProperty("--f", f.toFixed(3));
      sky.classList.toggle("is-night", !day);
    }
    if (there) {
      const awake = t.min >= 420 && t.min < 1380;   // 07:00–23:00, the same night the Home page's clock shades
      there.textContent = `It’s ${etStr} in University Park, so I’m probably ${awake ? "awake" : "asleep, but email will wait"}.`;
      if (thereDot) thereDot.classList.toggle("is-asleep", !awake);
    }
  };
  if (clockBtn && clock) {
    on(clockBtn, "click", () => {
      showYou = !showYou;
      clockBtn.setAttribute("aria-pressed", String(showYou));
      clockBtn.classList.remove("is-flip"); void clockBtn.offsetWidth; clockBtn.classList.add("is-flip");
      tick();
    });
  }
  tick();
  const clockT = setInterval(tick, 15000);
  cleanups.push(() => clearInterval(clockT));

  /* =========================================================
     Semester rail: eight cells, a "now" mark from today's date, a knob you can scrub
     ========================================================= */
  const initDeg = (box) => {
    const rail = box.querySelector(".deg-rail"), knob = box.querySelector(".deg-knob"), fill = box.querySelector(".deg-fill");
    const now = box.querySelector(".deg-now"), read = box.querySelector(".deg-read"), back = box.querySelector(".deg-today");
    const ticks = [...box.querySelectorAll(".deg-ticks li")];
    // Semester k (0..7): fall = late Aug to mid Dec, spring = early Jan to early May. Derived from an expected May 2028 finish.
    const SEM = [];
    for (let k = 0; k < 8; k++) {
      const y = 2024 + Math.ceil(k / 2), fall = k % 2 === 0;
      SEM.push({ name: `${fall ? "Fall" : "Spring"} ${y}`, a: fall ? new Date(y, 7, 20) : new Date(y, 0, 8), b: fall ? new Date(y, 11, 20) : new Date(y, 4, 10) });
    }
    const YEAR = ["first", "second", "third", "fourth"];
    const today = (() => {
      const t = new Date();
      for (let k = 0; k < 8; k++) {
        if (t < SEM[k].a) return k;                       // in a break: sit on the boundary
        if (t <= SEM[k].b) return k + (t - SEM[k].a) / (SEM[k].b - SEM[k].a);
      }
      return 8;
    })();
    const cellNow = Math.min(7, Math.floor(today));
    now.style.left = `${(today / 8) * 100}%`;
    ticks.forEach((li, k) => { li.classList.toggle("is-past", k < cellNow); li.classList.toggle("is-now", k === cellNow && today < 8); });
    const text = (v) => {
      const k = clamp(0, 7, Math.floor(v));
      const s = SEM[k], tag = k === cellNow && today < 8 ? " · now" : k < cellNow ? "" : " · ahead";
      return `${s.name} · semester ${k + 1} of 8 · ${YEAR[Math.floor(k / 2)]} year${tag}`;
    };
    let val = today, settledK = "";
    const draw = (v) => {
      val = v;
      const f = clamp(0, 1, v / 8);
      knob.style.left = `${(f * 100).toFixed(3)}%`;
      fill.style.transform = `scaleX(${f.toFixed(4)})`;
      const k = clamp(0, 7, Math.floor(v)), atToday = Math.abs(v - today) < 0.02, key = k + (atToday ? "t" : "");
      if (key !== settledK) {
        settledK = key;
        read.textContent = text(v);
        ticks.forEach((li, j) => li.classList.toggle("is-sel", j === k));
        knob.setAttribute("aria-valuenow", String(k + 1));
        knob.setAttribute("aria-valuetext", text(v));
      }
    };
    const s = spring({ k: 200, c: 20, from: today, eps: 0.002, onFrame: (x) => draw(x) });
    const showBack = (yes) => { back.hidden = !yes; };
    const goCell = (k) => { s.set(clamp(0, 7, k) + 0.5); showBack(true); };
    const goToday = () => { s.set(today); showBack(false); };
    draw(today);
    read.textContent = text(today);
    read.removeAttribute("aria-hidden");
    read.setAttribute("aria-live", "off");

    const vOf = (e) => { const r = rail.getBoundingClientRect(); return clamp(0, 7.999, ((e.clientX - r.left) / (r.width || 1)) * 8); };
    let drag = null;
    on(rail, "pointerdown", (e) => {
      if (e.button) return;
      drag = { x0: e.clientX, y0: e.clientY, live: e.pointerType === "mouse", hist: [] };
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
      if (drag.live) { s.set(vOf(e), true); rail.classList.add("is-drag"); }
    });
    on(rail, "pointermove", (e) => {
      if (!drag) return;
      if (!drag.live) {
        if (Math.abs(e.clientX - drag.x0) < 8) return;
        drag.live = true; rail.classList.add("is-drag");
      }
      const v = vOf(e);
      drag.hist.push([e.timeStamp, v]); if (drag.hist.length > 5) drag.hist.shift();
      s.set(v, true);
      showBack(true);
    });
    const up = (e, cancel) => {
      if (!drag) return;
      const d = drag; drag = null;
      rail.classList.remove("is-drag");
      if (!d.live && !cancel) { goCell(Math.floor(vOf(e))); return; }   // a tap picks that semester
      if (cancel && !d.live) return;
      // Fling: project a little along the release velocity, then settle on the nearest cell.
      let vel = 0;
      if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1]; vel = (b[1] - a[1]) / Math.max(16, b[0] - a[0]) * 1000; }
      goCell(Math.floor(clamp(0, 7.999, val + vel * 0.12)));
    };
    on(rail, "pointerup", (e) => up(e, false));
    on(rail, "pointercancel", (e) => up(e, true));
    on(knob, "keydown", (e) => {
      const k = Math.floor(clamp(0, 7.999, val));
      const to = { ArrowLeft: k - 1, ArrowDown: k - 1, ArrowRight: k + 1, ArrowUp: k + 1, Home: 0, End: 7, PageUp: k + 2, PageDown: k - 2 }[e.key];
      if (to == null) return;
      e.preventDefault();
      goCell(to);
    });
    on(back, "click", () => { goToday(); knob.focus({ preventScroll: true }); });
    cleanups.push(() => s.stop());
  };
  const deg = document.querySelector("[data-deg]");
  if (deg) initDeg(deg);

  /* =========================================================
     Correspondence
     ========================================================= */
  /* ---------- Subject line: every mailto on the page picks it up ---------- */
  let subject = "";
  const mailHref = () => "mailto:" + EMAIL + (subject ? "?subject=" + encodeURIComponent(subject) : "");
  const syncMail = () => document.querySelectorAll("[data-email]").forEach((a) => (a.href = mailHref()));
  document.querySelectorAll('input[name="ab-subj"]').forEach((r) => on(r, "change", () => {
    if (!r.checked) return;
    subject = r.value;
    syncMail();
    const lab = r.closest(".compose-chip");
    if (lab) { lab.classList.remove("is-pop"); void lab.offsetWidth; lab.classList.add("is-pop"); }
  }));

  /* ---------- "Open to" on the status board goes to the subject chips and hands them focus ---------- */
  const subjSet = document.getElementById("subj");
  document.querySelectorAll("[data-to-subject]").forEach((a) => on(a, "click", (e) => {
    if (!subjSet) return;
    e.preventDefault();
    subjSet.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
    const r = subjSet.querySelector("input:checked") || subjSet.querySelector("input");
    if (r) r.focus({ preventScroll: true });
    subjSet.classList.remove("is-called"); void subjSet.offsetWidth; subjSet.classList.add("is-called");
  }));

  /* ---------- Copy pill: the address flashes, the pill confirms ---------- */
  const mailLink = document.querySelector(".mail-link");
  const btn = document.querySelector(".mail-copy");
  if (btn) {
    const label = btn.querySelector(".mail-copy-t");
    let t = 0;
    on(btn, "click", async () => {
      const ok = await copyText(EMAIL);
      say(ok ? `Copied ${EMAIL}` : "Couldn’t copy. Select the address instead.");
      if (!ok) return;
      clearTimeout(t);
      btn.classList.add("is-done");
      label.textContent = "Copied";
      if (mailLink) { mailLink.classList.remove("is-copied"); void mailLink.offsetWidth; mailLink.classList.add("is-copied"); }
      t = setTimeout(() => { btn.classList.remove("is-done"); label.textContent = "Copy"; if (mailLink) mailLink.classList.remove("is-copied"); }, 2000);
    });
  }

  /* ---------- Calling card: flips by button or by a sideways drag, on a spring ---------- */
  const initCard = (card) => {
    const wrap = card.closest(".ccard-wrap");
    const front = card.querySelector(".ccard-front"), backF = card.querySelector(".ccard-back");
    const flipBtn = wrap.querySelector(".ccard-flip"), flipT = wrap.querySelector(".ccard-flip-t"), how = wrap.querySelector(".ccard-how");
    if (how) how.textContent = mqFine.matches ? "or drag it sideways" : "or swipe it sideways";
    const st = { a: 0, tx: 0, ty: 0 };
    let showingBack = null;
    const face = () => { const m = ((st.a % 360) + 360) % 360; return m > 90 && m < 270; };
    const put = painter(() => {
      const lift = Math.abs(Math.sin(st.a * Math.PI / 180));
      card.style.transform = `rotateX(${st.tx.toFixed(2)}deg) rotateY(${(st.a + st.ty).toFixed(2)}deg) translateZ(${(lift * 18).toFixed(1)}px)`;
      card.style.setProperty("--lift", lift.toFixed(3));
      const b = face();
      if (b !== showingBack) {
        showingBack = b;
        card.classList.toggle("is-back", b);
        front.setAttribute("aria-hidden", String(b));
        backF.setAttribute("aria-hidden", String(!b));
        if ("inert" in backF) { backF.inert = !b; front.inert = b; }
        flipBtn.setAttribute("aria-pressed", String(b));
        flipT.textContent = b ? "Flip back" : "Flip for contact info";
      }
    });
    const sa = spring({ k: 120, c: 14, from: 0, eps: 0.05, onFrame: (x) => { st.a = x; put(); } });
    const sx = spring({ k: 160, c: 18, eps: 0.01, onFrame: (x) => { st.tx = x; put(); } });
    const sy = spring({ k: 160, c: 18, eps: 0.01, onFrame: (x) => { st.ty = x; put(); } });
    put();
    const flipTo = (target, vel) => { if (vel && !reduced()) sa.v = vel; sa.set(target); };
    on(flipBtn, "click", () => {
      const base = Math.round(sa.target / 180) * 180;
      flipTo(base + (face() ? -180 : 180));
    });

    let drag = null, swallow = false;
    on(card, "pointerdown", (e) => {
      if (e.button || e.target.closest("a, button")) return;
      drag = { x0: e.clientX, y0: e.clientY, a0: sa.x, live: false, hist: [], w: card.offsetWidth || 300 };
      try { card.setPointerCapture(e.pointerId); } catch (_) {}
    });
    on(card, "pointermove", (e) => {
      if (mqFine.matches && e.pointerType === "mouse" && !drag) {
        const r = card.getBoundingClientRect();
        const px = clamp(0, 1, (e.clientX - r.left) / r.width), py = clamp(0, 1, (e.clientY - r.top) / r.height);
        sx.set((0.5 - py) * 7); sy.set((px - 0.5) * 7 * (face() ? -1 : 1));
      }
      if (!drag) return;
      const dx = e.clientX - drag.x0;
      if (!drag.live) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(e.clientY - drag.y0) > Math.abs(dx)) { drag = null; return; }
        drag.live = true; card.classList.add("is-drag");
      }
      const a = drag.a0 + (dx / drag.w) * 180;
      drag.hist.push([e.timeStamp, a]); if (drag.hist.length > 5) drag.hist.shift();
      sa.set(a, true);
    });
    const up = () => {
      if (!drag) return;
      const d = drag; drag = null;
      card.classList.remove("is-drag");
      if (!d.live) return;
      swallow = true; setTimeout(() => (swallow = false), 350);
      let vel = 0;
      if (d.hist.length > 1) { const a = d.hist[0], b = d.hist[d.hist.length - 1]; vel = (b[1] - a[1]) / Math.max(16, b[0] - a[0]) * 1000; }
      const proj = sa.x + clamp(-400, 400, vel) * 0.25;
      flipTo(Math.round(proj / 180) * 180, clamp(-900, 900, vel));
    };
    on(card, "pointerup", up);
    on(card, "pointercancel", up);
    on(card, "pointerleave", (e) => { if (e.pointerType === "mouse") { sx.set(0); sy.set(0); } });
    on(card, "click", (e) => { if (swallow) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });

    // Copy pills on the back.
    const ALL = () => [
      "Abhay Kumar",
      "Finance & Economics, Penn State (Class of 2028)",
      "Email: " + EMAIL,
      "LinkedIn: " + LINKEDIN,
      "Site: https://abhay-kumar-2501.github.io/",
    ].join("\n");
    card.querySelectorAll(".ccard-copy").forEach((b) => {
      const label = b.textContent;
      let t = 0;
      on(b, "click", async () => {
        const what = b.dataset.copy;
        const text = what === "email" ? EMAIL : what === "linkedin" ? LINKEDIN : ALL();
        const ok = await copyText(text);
        say(ok ? (what === "all" ? "Copied the card as text" : `Copied ${text}`) : "Couldn’t copy. Select it instead.");
        if (!ok) return;
        clearTimeout(t);
        b.classList.add("is-done"); b.textContent = "Copied";
        t = setTimeout(() => { b.classList.remove("is-done"); b.textContent = label; }, 1800);
      });
    });
    cleanups.push(() => { sa.stop(); sx.stop(); sy.stop(); });
  };
  const card = document.querySelector("[data-ccard]");
  if (card) initCard(card);

  /* ---------- Teardown ---------- */
  addEventListener("pagehide", (e) => {
    if (e.persisted) return; // the back/forward cache keeps the page as it was
    cleanups.forEach((fn) => { try { fn(); } catch (_) {} });
    ac.abort();
  });
})();
