/* =========================================================
   detail.js: the tactile layer
   Small things that answer when touched. Loaded by site.js on every page, after AK exists.

   One shared core drives every effect:
     · pointer   a single tracker (position, smoothed velocity, pointer type) fed by one listener
     · loop      one requestAnimationFrame for every animation on the page; it sleeps when nothing moves
     · spring    damped springs (semi-implicit Euler, 4 ms substeps) that run on that loop
     · seen      IntersectionObserver gating, so off-screen things cost nothing
     · reduce    a live prefers-reduced-motion switch: springs snap, but every control still works
     · on/later  listeners and teardown tied to one AbortController, released on pagehide
                 and rebuilt if the page comes back from the back/forward cache

   Effects (each opts out under [data-ak-still]):
     magnet   buttons lean a few pixels toward a nearby pointer
     tilt     cards tilt and catch a little light where the pointer is
     letters  big serif headings thicken under the pointer (Fraunces wght + SOFT), width-compensated
     scrub    counted figures can be dragged sideways to count them again
     rail     the reading-progress hairline is also a scrubber (a real slider for keyboards)
     sect     § numbers open a slip about their section: size, reading time, a link to it
     cite     selected text offers "copy as citation" and "copy link to this text"
     flick    tags can be flicked and spring back
     sweep    underlines draw in from the side the pointer came from, and leave the way it went
     lost     the 404 line can be pulled back up
     meters   colophon: frame rate, long tasks and the shared loop, measured live
   ========================================================= */
(() => {
  "use strict";
  const AK = window.AK;
  if (!AK || window.__akDetail) return;
  window.__akDetail = true;

  const root = AK.root || "";
  const doc = document.documentElement, body = document.body;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const still = (el) => !!el.closest("[data-ak-still]");

  const css = document.createElement("link");
  css.rel = "stylesheet"; css.href = root + "assets/css/detail.css?v=1";
  document.head.append(css);

  /* =========================================================
     Core
     ========================================================= */
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");

  const core = {
    reduce: mqReduce.matches,
    fine: mqFine.matches,
    frames: 0,           // frames the shared loop has run on this visit
    tasks: new Set(),    // tick(dt, now) → true to stay awake
    ac: null,
  };

  /* ---------- Listeners + teardown ---------- */
  let teardowns = [];
  const on = (target, type, fn, opt = {}) => target.addEventListener(type, fn, { passive: true, ...opt, signal: core.ac.signal });
  const later = (fn) => teardowns.push(fn);

  /* ---------- The loop ---------- */
  let raf = 0, last = 0;
  const loop = (now) => {
    const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000)); last = now;
    core.frames++;
    for (const t of [...core.tasks]) {
      let keep = false;
      try { keep = t(dt, now); } catch (e) { console.error(e); }
      if (!keep) core.tasks.delete(t);
    }
    raf = core.tasks.size ? requestAnimationFrame(loop) : 0;
  };
  const wake = (task) => {
    core.tasks.add(task);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  };
  const sleep = (task) => core.tasks.delete(task);

  /* ---------- Springs on the loop ----------
     spring({ k, c, from, eps, onFrame(x, v) }) → { set(target, snap), kick(v), x, v, target }
     The step is the same as AK.spring (so motion here feels like motion elsewhere), but it never
     owns a frame of its own. */
  const spring = (o = {}) => {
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
      if (snap || core.reduce || document.hidden) { sleep(tick); s.x = t; s.v = 0; draw(t, 0); return s; }
      if (s.x !== t || s.v) wake(tick);
      return s;
    };
    s.kick = (v) => { if (core.reduce) return s; s.v += v; wake(tick); return s; };
    s.jump = (x) => { s.x = x; draw(x, s.v); if (x !== s.target) wake(tick); return s; };
    s.stop = () => sleep(tick);
    return s;
  };

  /* ---------- Pointer tracker ----------
     One pointermove listener for the whole page. Velocity is an exponentially smoothed px/s that
     decays to zero once the pointer has been still for a moment. */
  const ptr = { x: -1e5, y: -1e5, vx: 0, vy: 0, t: 0, type: "mouse", active: false };
  const moveSubs = new Set();
  const track = (e) => {
    const t = e.timeStamp || performance.now(), dt = Math.max(1, t - ptr.t);
    if (ptr.t && dt < 100) {
      const a = Math.min(1, dt / 40);
      ptr.vx = lerp(ptr.vx, ((e.clientX - ptr.x) / dt) * 1000, a);
      ptr.vy = lerp(ptr.vy, ((e.clientY - ptr.y) / dt) * 1000, a);
    } else { ptr.vx = ptr.vy = 0; }
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = t; ptr.type = e.pointerType || "mouse"; ptr.active = true;
    moveSubs.forEach((fn) => fn(ptr, e));
  };
  ptr.speed = () => (performance.now() - ptr.t > 90 ? 0 : Math.hypot(ptr.vx, ptr.vy));

  /* ---------- Seen (IntersectionObserver gating) ---------- */
  const seenCbs = new WeakMap(), seenNow = new WeakMap();
  let io = null;
  const seen = (el, fn) => {
    if (!io) io = new IntersectionObserver((ens) => ens.forEach((en) => {
      seenNow.set(en.target, en.isIntersecting);
      (seenCbs.get(en.target) || []).forEach((f) => f(en.isIntersecting, en));
    }), { rootMargin: "160px 0px" });
    const list = seenCbs.get(el) || [];
    if (fn) list.push(fn);
    seenCbs.set(el, list);
    io.observe(el);
  };
  const isSeen = (el) => seenNow.get(el) !== false;

  /* ---------- Small shared UI: a tip that follows things ---------- */
  const tip = document.createElement("div");
  tip.className = "ak-tip"; tip.setAttribute("aria-hidden", "true");
  tip.innerHTML = '<span class="ak-tip-v"></span><span class="ak-tip-m"></span>';
  const tipV = tip.firstChild, tipM = tip.lastChild;
  const showTip = (x, y, v, m) => {
    if (!tip.isConnected) body.append(tip);
    tipV.textContent = v; tipM.textContent = m || "";
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + "px";
    tip.style.top = (y - h - 12 < 8 ? y + 22 : y - h - 12) + "px";
    tip.classList.add("show");
  };
  const hideTip = () => tip.classList.remove("show");

  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      body.append(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  };

  // A drag that moved should not also count as a click on whatever link it started over.
  let swallowUntil = 0;
  const swallowNextClick = () => { swallowUntil = performance.now() + 400; };

  /* =========================================================
     Effects
     ========================================================= */
  const fx = {};

  /* ---------- magnet: buttons lean toward a nearby pointer ---------- */
  fx.magnet = () => {
    if (!core.fine) return;
    const els = [...document.querySelectorAll(".btn, .kbtn, .theme-toggle, .ak-sec")].filter((el) => !still(el) && !el.closest(".mk, dialog, .call"));
    const items = els.map((el) => {
      const it = { el, near: false };
      const put = () => { el.style.translate = Math.abs(it.sx.x) + Math.abs(it.sy.x) < 0.05 ? "" : `${it.sx.x.toFixed(2)}px ${it.sy.x.toFixed(2)}px`; };
      it.sx = spring({ k: 260, c: 20, onFrame: put });
      it.sy = spring({ k: 260, c: 20, onFrame: put });
      seen(el);
      return it;
    });
    const sub = (p) => {
      if (p.type !== "mouse") return;
      for (const it of items) {
        if (!isSeen(it.el)) continue;
        const r = it.el.getBoundingClientRect();
        const cx = r.left + r.width / 2 - it.sx.x, cy = r.top + r.height / 2 - it.sy.x;
        const dx = p.x - cx, dy = p.y - cy, reach = 28;
        const inside = Math.abs(dx) < r.width / 2 + reach && Math.abs(dy) < r.height / 2 + reach;
        if (inside) {
          const pull = Math.min(1, r.height / 46) * 0.2;
          it.sx.set(clamp(dx * pull, -7, 7)); it.sy.set(clamp(dy * pull, -5, 5)); it.near = true;
        } else if (it.near) { it.sx.set(0); it.sy.set(0); it.near = false; }
      }
    };
    moveSubs.add(sub);
    later(() => { moveSubs.delete(sub); items.forEach((it) => { it.sx.stop(); it.sy.stop(); it.el.style.translate = ""; }); });
  };

  /* ---------- tilt: cards lean and catch the light ---------- */
  fx.tilt = () => {
    const cards = [...document.querySelectorAll(".case.card, .cs-doc.card, .col-commit.card, .off-strip")].filter((el) => !still(el));
    cards.forEach((card) => {
      if (card.parentElement) card.parentElement.classList.add("ak-persp");
      card.classList.add("ak-tilt");
      let sheen = card.querySelector(":scope > .ak-sheen");
      if (!sheen) { sheen = document.createElement("i"); sheen.className = "ak-sheen"; sheen.setAttribute("aria-hidden", "true"); card.append(sheen); }
      const max = card.classList.contains("off-strip") ? 1.6 : 3.2;
      const draw = () => {
        const ax = rx.x, ay = ry.x, ang = Math.hypot(ax, ay);
        card.style.rotate = ang < 0.01 || core.reduce ? "" : `${(ax / ang).toFixed(4)} ${(ay / ang).toFixed(4)} 0 ${ang.toFixed(3)}deg`;
        card.style.setProperty("--ak-lx", (lx.x * 100).toFixed(2) + "%");
        card.style.setProperty("--ak-ly", (ly.x * 100).toFixed(2) + "%");
        card.style.setProperty("--ak-lo", lo.x.toFixed(3));
      };
      const rx = spring({ k: 170, c: 18, onFrame: draw }), ry = spring({ k: 170, c: 18, onFrame: draw });
      const lx = spring({ k: 120, c: 20, from: 0.5, eps: 0.002, onFrame: draw }), ly = spring({ k: 120, c: 20, from: 0.3, eps: 0.002, onFrame: draw });
      const lo = spring({ k: 120, c: 22, eps: 0.002, onFrame: draw });
      let rect = null;
      on(card, "pointerenter", (e) => { if (e.pointerType === "mouse") rect = null; });
      on(card, "pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        // Measure without our own rotation in the way: undo it once per entry, then reuse.
        if (!rect) { const keep = card.style.rotate; card.style.rotate = ""; rect = card.getBoundingClientRect(); card.style.rotate = keep; }
        const px = clamp((e.clientX - rect.left) / rect.width), py = clamp((e.clientY - rect.top) / rect.height);
        rx.set((0.5 - py) * 2 * max * 0.7); ry.set((px - 0.5) * 2 * max);
        lx.set(px); ly.set(py); lo.set(1);
      });
      on(card, "pointerleave", () => { rect = null; rx.set(0); ry.set(0); lo.set(0); });
      on(window, "scroll", () => { rect = null; });
      on(card, "focusin", () => { lx.set(0.5, true); ly.set(0, true); lo.set(0.7); });
      on(card, "focusout", () => lo.set(0));
      later(() => { [rx, ry, lx, ly, lo].forEach((s) => s.stop()); card.style.rotate = ""; card.style.removeProperty("--ak-lo"); });
    });
  };

  /* ---------- letters: headings thicken under the pointer ----------
     Each letter's weight (wght 400→480) and softness (SOFT 40→100) follow a spring toward a
     Gaussian of its distance from the pointer. Fraunces grows wider as it gets heavier, so each
     letter gets an exact negative letter-spacing, measured once in em, that pays the width back:
     the line never reflows. On touch, a tap sends a ripple across the word instead. */
  const LET_W = 80, LET_S = 60;
  fx.letters = () => {
    const heads = [...document.querySelectorAll(".split.display, .split.h1, .split.h2")].filter((h) => !still(h) && h.closest("main"));
    heads.forEach((h) => {
      const cs = getComputedStyle(h);
      if (parseFloat(cs.fontWeight) > 450) return;
      if (!h.dataset.akLetters) {
        h.querySelectorAll(".w > span").forEach((s) => {
          if (s.querySelector(".ak-ch")) return;
          s.innerHTML = [...s.textContent].map((c) => `<span class="ak-ch">${c.replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m])}</span>`).join("");
        });
        h.dataset.akLetters = "1";
      }
      const chs = [...h.querySelectorAll(".ak-ch")];
      if (!chs.length) return;
      h.classList.add("ak-letters");
      // Measure the advance each letter gains at full weight, in em of the heading's size.
      const fs = parseFloat(cs.fontSize) || 16;
      const base = (cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) / fs) || 0;
      // Neighbouring letters in different instances of the font are shaped apart, so they lose their
      // kerning; and both axes (wght and SOFT) change the advance. Measure the letters at rest (kerned),
      // then split at s = 0, ½ and 1 along the path the effect takes, and fit each letter's width as a
      // quadratic in s (the two axes interpolate bilinearly, so a quadratic is exact on the diagonal).
      // Each letter then pays back its kerning loss and its growth as letter-spacing, in em.
      // A hundredth of SOFT, alternating, is enough to split the shaping without changing a glyph.
      const fvs = (s, i) => `"SOFT" ${(40 + LET_S * s + (i % 2) * 0.01).toFixed(3)}, "WONK" 0, "wght" ${(400 + LET_W * s).toFixed(3)}`;
      const widths = () => chs.map((c) => c.getBoundingClientRect().width);
      const at = (s) => { chs.forEach((c, i) => { c.style.fontVariationSettings = fvs(s, i); }); return widths(); };
      const wK = widths(), wA = at(0), wH = at(0.5), wF = at(1);
      chs.forEach((c) => { c.style.fontVariationSettings = ""; });
      const kern = wK.map((k, i) => (k - wA[i]) / fs);
      const qc = wA.map((a, i) => (2 * (wF[i] - 2 * wH[i] + a)) / fs);
      const qb = wA.map((a, i) => (wF[i] - a) / fs - qc[i]);

      let centers = null, near = false, ripple = null, engaged = false;
      const paint = (i, t) => {
        const c = chs[i];
        const s = clamp(t);
        c.style.fontVariationSettings = fvs(s, i);
        c.style.letterSpacing = (base + kern[i] - qb[i] * s - qc[i] * s * s).toFixed(5) + "em";
        c.style.color = s < 0.004 ? "" : `color-mix(in oklab, var(--accent) ${(s * 38).toFixed(1)}%, currentColor)`;
      };
      const engage = () => { if (engaged) return; engaged = true; chs.forEach((c, i) => paint(i, sp[i].x)); };
      const rest = () => { engaged = false; chs.forEach((c) => { c.style.fontVariationSettings = ""; c.style.letterSpacing = ""; c.style.color = ""; }); };
      const sp = chs.map((c, i) => spring({ k: 190, c: 17, eps: 0.004, onFrame: (t, v) => {
        if (engaged) paint(i, t);
        // Everything home and nothing near: hand the word back to the font, kerning and all.
        if (engaged && !near && !ripple && v === 0 && sp.every((s) => s.v === 0 && Math.abs(s.x) < 0.004)) rest();
      } }));
      const measure = () => { centers = chs.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
      const sigma = () => (parseFloat(getComputedStyle(h).fontSize) || 40) * 0.85;

      const sub = (p) => {
        if (p.type !== "mouse" || !isSeen(h)) return;
        const r = h.getBoundingClientRect(), pad = sigma();
        const inside = p.x > r.left - pad && p.x < r.right + pad && p.y > r.top - pad && p.y < r.bottom + pad;
        if (!inside) {
          if (near) { near = false; centers = null; sp.forEach((s) => s.set(0)); if (sp.every((s) => s.v === 0 && s.x === 0)) rest(); }
          return;
        }
        if (!centers) measure();
        near = true; engage();
        const s2 = 2 * sigma() ** 2;
        centers.forEach(([cx, cy], i) => sp[i].set(Math.exp(-((p.x - cx) ** 2 + ((p.y - cy) * 1.6) ** 2) / s2)));
      };
      moveSubs.add(sub);
      seen(h, (vis) => { if (!vis && engaged) { near = false; sp.forEach((s) => s.set(0, true)); rest(); } centers = null; });
      on(window, "scroll", () => { centers = null; });
      on(window, "resize", () => { centers = null; });

      // Touch: a ripple from the tap, travelling outward along the line.
      on(h, "pointerdown", (e) => {
        if (e.pointerType === "mouse" || core.reduce) return;
        measure();
        const x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), sg = sigma();
        if (ripple) sleep(ripple);
        engage();
        ripple = (dt, now) => {
          const rad = ((now - t0) / 1000) * sg * 9;
          centers.forEach(([cx, cy], i) => { const d = Math.hypot(cx - x0, cy - y0); sp[i].set(Math.exp(-((d - rad) ** 2) / (2 * sg * sg * 0.5)) * 0.9); });
          if (rad > innerWidth * 1.2) { sp.forEach((s) => s.set(0)); ripple = null; return false; }
          return true;
        };
        wake(ripple);
      });
      later(() => { moveSubs.delete(sub); if (ripple) sleep(ripple); ripple = null; near = false; sp.forEach((s) => { s.stop(); s.x = s.target = s.v = 0; }); rest(); });
    });
  };

  /* ---------- scrub: figures that can be counted again by hand ---------- */
  const NUM = /^([^\d]*?)([−-]?)(\d[\d,]*(?:\.\d+)?|\.\d+)(.*)$/s;
  const parseFig = (el) => {
    const m = NUM.exec(el.textContent.trim());
    if (!m) return null;
    const raw = m[3], dec = (raw.split(".")[1] || "").length;
    return { pre: m[1] + m[2], val: parseFloat(raw.replace(/,/g, "")), dec, comma: raw.includes(",") || parseFloat(raw.replace(/,/g, "")) >= 10000, suf: m[4] };
  };
  const fmtFig = (f, v) => f.pre + (f.comma ? v.toLocaleString("en-US", { minimumFractionDigits: f.dec, maximumFractionDigits: f.dec }) : v.toFixed(f.dec)) + f.suf;
  const meaningOf = (el) => {
    if (el.dataset.scrubLabel) return el.dataset.scrubLabel;
    const box = el.closest("li, dl > div, .fig, figure");
    const lab = box && (box.querySelector(".label:not(.ak-tip *)") || box.querySelector("dt"));
    return lab ? lab.textContent.trim().replace(/\s+/g, " ") : "";
  };
  fx.scrub = () => {
    const els = [...document.querySelectorAll("[data-count], [data-scrub]")].filter((el) => !still(el) && !el.closest(".mk, .call, .figs"));
    els.forEach((el) => {
      el.classList.add("ak-scrub");
      // A counted figure is left alone until site.js has finished counting it up (1.6 s after it appears).
      let fig = null, ready = el.dataset.count === undefined || core.reduce, down = null, active = false, idle = 0, lastDec = -1;
      const settleIn = () => { const tm = setTimeout(() => { ready = true; }, 1750); later(() => clearTimeout(tm)); };
      if (!ready) { if (el.classList.contains("in")) settleIn(); else on(el, "ak:in", settleIn, { once: true }); }
      const f = spring({ k: 150, c: 14, from: 1, eps: 0.0006, onFrame: (k) => {
        if (!fig) return;
        if (Math.abs(k - 1) < 0.0006 && !active) { el.textContent = fmtFig(fig, fig.val); fig = null; return; } // home: re-read next time, in case the page updated it
        el.textContent = fmtFig(fig, fig.val * clamp(k, 0, 1.2));
        if (active || (tip.classList.contains("show") && tip._for === el)) {
          const r = el.getBoundingClientRect();
          showTip(r.left + r.width / 2, r.top, `${Math.round(clamp(k, 0, 1.2) * 100)}%`, meaningOf(el));
          tip._for = el;
        }
        const d = Math.floor(clamp(k) * 10);
        if (active && d !== lastDec && ptr.type === "touch" && navigator.vibrate) { try { navigator.vibrate(3); } catch (e) {} }
        lastDec = d;
      } });
      const begin = () => { fig = fig || parseFig(el); return !!fig; };
      const release = () => {
        active = false; el.classList.remove("is-scrubbing"); body.classList.remove("ak-scrubbing");
        f.set(1);
        clearTimeout(idle); idle = setTimeout(() => { if (tip._for === el) hideTip(); }, core.reduce ? 600 : 900);
      };
      on(el, "pointerdown", (e) => {
        if (!ready || e.button !== 0) return;
        down = { x: e.clientX, y: e.clientY, k: f.x, id: e.pointerId };
      });
      on(el, "pointermove", (e) => {
        if (!down || e.pointerId !== down.id) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!active) {
          if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
          if (!begin()) { down = null; return; }
          active = true; el.classList.add("is-scrubbing"); el.setPointerCapture(e.pointerId);
          body.classList.add("ak-scrubbing"); // the source card steps aside while the figure moves
        }
        const w = Math.max(160, Math.min(320, innerWidth * 0.4));
        let k = down.k + dx / w;
        if (k > 1) k = 1 + 0.2 * Math.tanh((k - 1) / 0.2); // a little give past the true value
        f.set(clamp(k, 0, 1.2), true);
      });
      const up = (e) => {
        if (!down) return;
        if (active) { swallowNextClick(); release(); }
        down = null;
      };
      on(el, "pointerup", up); on(el, "pointercancel", up);
      on(el, "lostpointercapture", up);
      on(el, "click", (e) => { if (performance.now() < swallowUntil) { e.preventDefault(); e.stopImmediatePropagation(); } }, { passive: false, capture: true });
      // Keyboard parity, where the figure is already focusable (craft.js makes sourced figures tabbable).
      on(el, "keydown", (e) => {
        if (!ready || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        if (!begin()) return;
        e.preventDefault();
        active = true;
        f.set(clamp(f.target + (e.key === "ArrowLeft" ? -0.1 : 0.1), 0, 1));
        active = false; tip._for = el;
        const r = el.getBoundingClientRect();
        showTip(r.left + r.width / 2, r.top, `${Math.round(f.target * 100)}%`, meaningOf(el));
        clearTimeout(idle); idle = setTimeout(release, 1600);
      }, { passive: false });
      on(el, "blur", () => { if (fig && f.target !== 1) release(); });
      later(() => { f.stop(); clearTimeout(idle); if (fig) el.textContent = fmtFig(fig, fig.val); el.classList.remove("is-scrubbing"); });
    });
  };

  /* ---------- rail: the reading hairline is a scrubber ---------- */
  fx.rail = () => {
    const progress = document.querySelector(".progress");
    if (!progress || doc.scrollHeight - innerHeight < innerHeight * 0.5) return;
    let rail = document.querySelector(".ak-rail");
    if (!rail) {
      rail = document.createElement("div");
      rail.className = "ak-rail";
      rail.tabIndex = 0;
      rail.setAttribute("role", "slider");
      rail.setAttribute("aria-label", "Reading position");
      rail.setAttribute("aria-valuemin", "0"); rail.setAttribute("aria-valuemax", "100");
      rail.innerHTML = '<i class="ak-rail-knob" aria-hidden="true"></i>';
      body.append(rail);
    }
    const knob = rail.firstChild;
    let marks = [];
    const where = () => {
      // Section titles in document order, by their top edge.
      marks = [...document.querySelectorAll("main h1, main .sect-head .title, main .cs-chapter-head h2, main [data-scene] .label .accent, .next .h1")]
        .map((el) => {
          const sh = el.closest(".sect-head");
          const t = (sh ? (sh.querySelector(".num") ? sh.querySelector(".num").textContent.trim() + " " : "") + el.textContent : (el.closest("[data-scene] .label") || el).textContent).trim().replace(/\s+/g, " ");
          return { y: el.getBoundingClientRect().top + scrollY, t: t.length > 46 ? t.slice(0, 44) + "…" : t };
        }).sort((a, b) => a.y - b.y);
    };
    const label = (y) => { let t = marks.length ? marks[0].t : ""; for (const m of marks) if (m.y <= y + innerHeight * 0.35) t = m.t; return t; };
    const max = () => Math.max(1, doc.scrollHeight - innerHeight);
    const sync = () => {
      const p = clamp(scrollY / max());
      rail.style.setProperty("--p", p.toFixed(4));
      rail.setAttribute("aria-valuenow", Math.round(p * 100));
      if (!marks.length) where();
      rail.setAttribute("aria-valuetext", `${Math.round(p * 100)}%, ${label(scrollY)}`);
      return p;
    };
    const go = (p) => { scrollTo({ top: clamp(p) * max(), behavior: "instant" }); };
    const say = (x, p) => { const y = p * max(); showTip(x, 18, `${Math.round(p * 100)}%`, label(y)); tip._for = rail; };
    let drag = null;
    on(rail, "pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      where();
      drag = { id: e.pointerId };
      rail.setPointerCapture(e.pointerId);
      rail.classList.add("is-drag"); body.classList.add("ak-railing");
      const p = clamp(e.clientX / innerWidth); go(p); say(e.clientX, p);
    }, { passive: false });
    on(rail, "pointermove", (e) => {
      if (drag) { const p = clamp(e.clientX / innerWidth); go(p); say(e.clientX, p); return; }
      if (e.pointerType === "mouse") { if (!marks.length) where(); const p = clamp(e.clientX / innerWidth); rail.style.setProperty("--h", p.toFixed(4)); say(e.clientX, p); }
    });
    const end = () => { if (!drag) return; drag = null; rail.classList.remove("is-drag"); body.classList.remove("ak-railing"); hideTip(); };
    on(rail, "pointerup", end); on(rail, "pointercancel", end); on(rail, "lostpointercapture", end);
    on(rail, "pointerleave", () => { if (!drag && tip._for === rail) hideTip(); });
    on(rail, "keydown", (e) => {
      const p = scrollY / max(), step = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageDown: 0.1, PageUp: -0.1 }[e.key];
      let to = null;
      if (step !== undefined) to = p + step;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = 1;
      if (to === null) return;
      e.preventDefault(); where(); go(to);
      const x = clamp(to) * innerWidth; say(x, clamp(to));
    }, { passive: false });
    on(rail, "blur", () => { if (tip._for === rail) hideTip(); });
    on(window, "scroll", sync);
    on(window, "resize", () => { marks = []; sync(); });
    sync();
    later(() => { rail.classList.remove("is-drag"); body.classList.remove("ak-railing"); });
  };

  /* ---------- sect: § numbers open a slip about their section ---------- */
  const arrivals = new WeakMap(); // section → performance.now() when first seen (0 is when the page was requested)
  fx.sect = () => {
    const nums = [...document.querySelectorAll(".sect-head > .num, .cs-chapter-head > .cs-num")].filter((n) => !still(n) && (n.querySelector(".ak-sec") || !n.querySelector("a, button")));
    if (!nums.length) return;
    const slip = document.createElement("div");
    slip.className = "ak-slip"; slip.id = "ak-slip"; slip.setAttribute("role", "dialog"); slip.setAttribute("aria-label", "About this section"); slip.hidden = true;
    body.append(slip);
    let openFor = null;
    const secOf = (n) => n.closest("section") || n.parentElement.parentElement;
    const headOf = (n) => { const h = n.parentElement.querySelector(".title, h2"); return h; };
    const btns = nums.map((n) => {
      let b = n.querySelector(".ak-sec");
      if (!b) {
        const label = n.textContent.trim();
        n.textContent = "";
        b = document.createElement("button");
        b.type = "button"; b.className = "ak-sec"; b.textContent = label;
        n.append(b);
      }
      const h = headOf(n);
      b.setAttribute("aria-label", `${b.textContent}: about this section${h ? ", " + h.textContent.trim() : ""}`);
      b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "ak-slip");
      const sec = secOf(n);
      seen(sec, (vis) => { if (vis && !arrivals.has(sec)) arrivals.set(sec, performance.now()); });
      return b;
    });
    const ago = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
    const fill = (b) => {
      const n = b.parentElement, sec = secOf(n), h = headOf(n);
      // Count the section itself; leave out our own UI and anything only screen readers hear twice.
      const text = [...sec.querySelectorAll("p, li, h2, h3, dd, dt, figcaption, blockquote, td")]
        .filter((el) => !el.closest(".ak-slip, [aria-hidden='true']") && !el.querySelector("p, li"))
        .map((el) => el.textContent).join(" ");
      const words = (text.match(/[\p{L}\p{N}’'%$.,−-]+/gu) || []).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      const mins = Math.max(1, Math.round(words / 230));
      const figs = sec.querySelectorAll(".figure, [data-count]").length;
      const links = sec.querySelectorAll("a[href]").length;
      const toys = sec.querySelectorAll("button:not(.ak-sec), input, [role='slider'], .ak-scrub, .ak-tilt, .tag, [draggable='true']").length;
      const arrived = arrivals.get(sec);
      const id = (h && h.id) || sec.id || "";
      const url = location.origin + location.pathname + (id ? "#" + id : "");
      const idx = btns.indexOf(b), nxt = btns[idx + 1];
      slip.innerHTML = `
        <p class="label ak-slip-k">${b.textContent} · in numbers</p>
        <dl class="ak-slip-dl">
          <div><dt>Words</dt><dd class="figure">${words.toLocaleString("en-US")}</dd></div>
          <div><dt>Reading</dt><dd class="figure">~${mins} min</dd></div>
          <div><dt>Figures</dt><dd class="figure">${figs}</dd></div>
          <div><dt>Links</dt><dd class="figure">${links}</dd></div>
          <div><dt>To touch</dt><dd class="figure">${toys}</dd></div>
        </dl>
        <p class="ak-slip-p">${!arrived ? "Counted from the page as it is now." : arrived < 2500 ? "It was on screen as the page opened. Counted from the page as it is now." : `You reached it ${ago(arrived)} into your visit. Counted from the page as it is now.`}</p>
        <p class="ak-slip-acts">${id ? '<button type="button" class="ak-slip-b" data-do="copy">Copy a link to it</button>' : ""}${nxt ? `<button type="button" class="ak-slip-b" data-do="next">Next: ${nxt.textContent} ↓</button>` : ""}</p>`;
      slip._url = url; slip._next = nxt;
    };
    const place = (b) => {
      const r = b.getBoundingClientRect(), w = slip.offsetWidth, h = slip.offsetHeight;
      const x = clamp(r.left - 8, 12, innerWidth - w - 12);
      const below = r.bottom + h + 16 < innerHeight || r.top < h + 16;
      slip.style.left = x + "px";
      slip.style.top = (below ? r.bottom + 10 : r.top - h - 10) + scrollY + "px";
      slip.style.transformOrigin = `${r.left - x + r.width / 2}px ${below ? "0" : "100%"}`;
    };
    const lift = spring({ k: 320, c: 26, eps: 0.002, onFrame: (k) => { slip.style.opacity = clamp(k).toFixed(3); slip.style.scale = (0.94 + 0.06 * k).toFixed(4); if (k < 0.01 && !openFor) slip.hidden = true; } });
    const close = (focusBack) => {
      if (!openFor) return;
      const b = openFor; openFor = null;
      b.setAttribute("aria-expanded", "false");
      lift.set(0);
      if (core.reduce) slip.hidden = true;
      if (focusBack) b.focus({ preventScroll: true });
    };
    const open = (b) => {
      if (openFor === b) { close(true); return; }
      if (openFor) openFor.setAttribute("aria-expanded", "false");
      openFor = b; fill(b); slip.hidden = false; place(b);
      b.setAttribute("aria-expanded", "true");
      lift.set(1);
    };
    btns.forEach((b) => on(b, "click", () => open(b)));
    on(slip, "click", async (e) => {
      const a = e.target.closest("[data-do]");
      if (!a) return;
      if (a.dataset.do === "copy") {
        const ok = await copy(slip._url);
        a.textContent = ok ? "Link copied" : "Couldn’t copy"; a.classList.add("is-done");
      } else if (a.dataset.do === "next" && slip._next) {
        const nb = slip._next; close(false);
        const r = nb.getBoundingClientRect();
        scrollTo({ top: r.top + scrollY - (parseFloat(AK.css("--header-h")) || 64) - 24, behavior: core.reduce ? "instant" : "smooth" });
        nb.focus({ preventScroll: true });
      }
    });
    on(document, "pointerdown", (e) => { if (openFor && !slip.contains(e.target) && !e.target.closest(".ak-sec")) close(false); });
    on(document, "keydown", (e) => { if (e.key === "Escape" && openFor) close(true); });
    on(window, "resize", () => { if (openFor) place(openFor); });
    later(() => { lift.stop(); slip.remove(); btns.forEach((b) => b.setAttribute("aria-expanded", "false")); });
  };

  /* ---------- cite: copy a selection as a citation, or as a link to the exact words ---------- */
  fx.cite = () => {
    const pill = document.createElement("div");
    pill.className = "ak-cite"; pill.hidden = true;
    pill.setAttribute("role", "toolbar"); pill.setAttribute("aria-label", "Selected text");
    pill.innerHTML = '<button type="button" data-c="cite">Copy as citation</button><button type="button" data-c="link">Copy link to it</button>';
    body.append(pill);
    let sel = "", t = 0;
    const title = () => (document.title.split(" — ")[0] || document.title).trim();
    const today = () => new Date().toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
    const enc = (s) => encodeURIComponent(s).replace(/-/g, "%2D").replace(/,/g, "%2C").replace(/&/g, "%26");
    const fragment = (s) => {
      const w = s.replace(/\s+/g, " ").trim().split(" ");
      return w.length <= 8 ? "#:~:text=" + enc(w.join(" ")) : "#:~:text=" + enc(w.slice(0, 4).join(" ")) + "," + enc(w.slice(-4).join(" "));
    };
    const hide = () => { pill.hidden = true; pill.classList.remove("show"); };
    const check = () => {
      const s = getSelection();
      if (!s || s.isCollapsed || !s.rangeCount) { hide(); return; }
      const r = s.getRangeAt(0), anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
      if (!anc || !anc.closest("main") || anc.closest("input, textarea, [contenteditable], .ak-cite, dialog, [data-ak-still]")) { hide(); return; }
      sel = s.toString().replace(/\s+/g, " ").trim();
      if (sel.length < 3 || sel.length > 900) { hide(); return; }
      const rects = r.getClientRects(), end = rects[rects.length - 1] || r.getBoundingClientRect();
      if (!end || (!end.width && !end.height)) { hide(); return; }
      pill.hidden = false;
      pill.querySelectorAll("button").forEach((b) => { b.classList.remove("is-done"); b.textContent = b.dataset.c === "cite" ? "Copy as citation" : "Copy link to it"; });
      const w = pill.offsetWidth;
      pill.style.left = clamp(end.right - w / 2, 10, innerWidth - w - 10) + "px";
      pill.style.top = end.bottom + scrollY + (ptr.type === "touch" ? 36 : 10) + "px";
      requestAnimationFrame(() => pill.classList.add("show"));
    };
    on(document, "selectionchange", () => { clearTimeout(t); t = setTimeout(check, 160); });
    on(pill, "pointerdown", (e) => e.preventDefault(), { passive: false }); // keep the selection alive
    on(pill, "click", async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const url = location.origin + location.pathname + fragment(sel);
      const text = b.dataset.c === "cite"
        ? `“${sel}” Abhay Kumar, “${title()},” ${location.host}${location.pathname}, accessed ${today()}.`
        : url;
      const ok = await copy(text);
      b.textContent = ok ? (b.dataset.c === "cite" ? "Citation copied" : "Link copied") : "Couldn’t copy";
      b.classList.toggle("is-done", ok);
    });
    on(document, "keydown", (e) => { if (e.key === "Escape") hide(); });
    later(() => { clearTimeout(t); pill.remove(); });
  };

  /* ---------- flick: tags can be thrown and spring home ---------- */
  fx.flick = () => {
    if (core.reduce) return;
    const tags = [...document.querySelectorAll('body[data-page="home"] .tag, body[data-page="case"] .tag, [data-flick] .tag')].filter((t) => !still(t));
    tags.forEach((tag) => {
      tag.classList.add("ak-flick");
      const draw = () => {
        const x = sx.x, y = sy.x;
        tag.style.translate = Math.abs(x) + Math.abs(y) < 0.05 ? "" : `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        tag.style.rotate = Math.abs(sx.v) < 2 && Math.abs(x) < 0.3 ? "" : `${clamp(sx.v * 0.012 + x * 0.04, -14, 14).toFixed(2)}deg`;
      };
      const sx = spring({ k: 230, c: 11, eps: 0.02, onFrame: draw }), sy = spring({ k: 230, c: 11, eps: 0.02, onFrame: draw });
      let down = null, moved = false;
      on(tag, "pointerdown", (e) => { if (e.button === 0) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false; } });
      on(tag, "pointermove", (e) => {
        if (!down || e.pointerId !== down.id) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!moved) {
          if (Math.hypot(dx, dy) < 5) return;
          if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) { down = null; return; }
          moved = true; tag.setPointerCapture(e.pointerId); tag.classList.add("is-held");
        }
        const band = (d, L) => (d * L) / (L + Math.abs(d)); // rubber band: it gives, then resists
        sx.set(band(dx, 90), true); sy.set(band(dy, 50), true);
        sx.v = ptr.vx * 0.5; sy.v = ptr.vy * 0.5;
      });
      const up = () => {
        if (!down) return;
        down = null;
        if (moved) { swallowNextClick(); tag.classList.remove("is-held"); sx.set(0); sy.set(0); }
      };
      on(tag, "pointerup", up); on(tag, "pointercancel", up); on(tag, "lostpointercapture", up);
      on(tag, "dragstart", (e) => e.preventDefault(), { passive: false });
      later(() => { sx.stop(); sy.stop(); tag.style.translate = ""; tag.style.rotate = ""; });
    });
  };

  /* ---------- sweep: underlines follow the pointer's side ---------- */
  fx.sweep = () => {
    const side = (el, e) => { const r = el.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? "0%" : "100%"; };
    on(document, "pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const a = e.target.closest && e.target.closest(".link-u");
      if (!a || a.contains(e.relatedTarget)) return;
      a.classList.add("ak-u");
      a.style.setProperty("--ak-u", side(a, e));
    });
    on(document, "pointerout", (e) => {
      if (e.pointerType !== "mouse") return;
      const a = e.target.closest && e.target.closest(".link-u");
      if (!a || a.contains(e.relatedTarget)) return;
      a.style.setProperty("--ak-u", side(a, e));
    });
  };

  /* ---------- lost: the 404 line can be pulled back up ---------- */
  fx.lost = () => {
    const box = document.querySelector(".lost-chart");
    if (!box) return;
    const drop = box.querySelector(".drop"), more = box.querySelector(".more"), knob = box.querySelector(".lost-knob"), note = document.querySelector(".lost-note");
    if (!drop || !knob) return;
    const X0 = 600, Y0 = 36, X1 = 640, LOW = 150, HIGH = 12, OK = 40;
    let saved = false;
    const draw = (y) => {
      y = clamp(y, HIGH - 8, LOW + 6);
      drop.setAttribute("d", `M${X0} ${Y0} L${X1} ${y.toFixed(2)}`);
      knob.style.top = (y / 160 * 100).toFixed(3) + "%";
      const up = clamp((LOW - y) / (LOW - OK));
      box.style.setProperty("--up", up.toFixed(3));
      box.classList.toggle("is-ok", y <= OK);
      const pct = Math.round(clamp((LOW - y) / (LOW - HIGH)) * 100);
      knob.setAttribute("aria-valuenow", pct);
      knob.setAttribute("aria-valuetext", y <= OK ? `${pct}%: back on the chart` : `${pct}%: still off the chart`);
    };
    const s = spring({ k: 140, c: 9, from: LOW, eps: 0.05, onFrame: draw });
    const settle = () => {
      if (s.target <= OK || s.x <= OK) { s.set(28); if (!saved) { saved = true; box.classList.add("is-saved"); if (note) note.hidden = false; } }
      else { s.set(LOW); if (saved) { saved = false; box.classList.remove("is-saved"); if (note) note.hidden = true; } }
    };
    let drag = null;
    on(knob, "pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      drag = { id: e.pointerId }; knob.setPointerCapture(e.pointerId); knob.classList.add("is-held");
    }, { passive: false });
    on(knob, "pointermove", (e) => {
      if (!drag) return;
      const r = box.querySelector("svg").getBoundingClientRect();
      s.set(clamp(((e.clientY - r.top) / r.height) * 160, HIGH, LOW + 6), true);
      s.v = ptr.vy * 0.3;
    });
    const end = () => { if (!drag) return; drag = null; knob.classList.remove("is-held"); s.target = s.x; settle(); };
    on(knob, "pointerup", end); on(knob, "pointercancel", end); on(knob, "lostpointercapture", end);
    on(knob, "keydown", (e) => {
      const d = { ArrowUp: -12, ArrowRight: -12, ArrowDown: 12, ArrowLeft: 12, PageUp: -40, PageDown: 40 }[e.key];
      let y = null;
      if (d !== undefined) y = s.target + d; else if (e.key === "Home") y = LOW; else if (e.key === "End") y = HIGH;
      if (y === null) return;
      e.preventDefault();
      s.set(clamp(y, HIGH, LOW));
      clearTimeout(knob._t); knob._t = setTimeout(settle, 700);
    }, { passive: false });
    draw(LOW);
    if (more) more.setAttribute("pathLength", "1");
    later(() => { s.stop(); clearTimeout(knob._t); });
  };

  /* ---------- meters: live chips on the colophon ---------- */
  fx.meters = () => {
    const box = document.querySelector("[data-ak-meters]");
    if (!box) return;
    box.innerHTML = `
      <button type="button" class="ak-meter" data-m="fps" aria-pressed="false"><span class="label">Frame rate</span><b class="figure">—</b><svg viewBox="0 0 60 16" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" points=""/></svg></button>
      <button type="button" class="ak-meter" data-m="long" aria-pressed="false"><span class="label">Long tasks</span><b class="figure">—</b></button>
      <button type="button" class="ak-meter" data-m="loop" aria-pressed="false"><span class="label">Shared loop</span><b class="figure">—</b></button>`;
    const chip = (m) => box.querySelector(`[data-m="${m}"]`);
    const out = (m, v) => { const c = chip(m); if (c.getAttribute("aria-pressed") !== "true") c.querySelector("b").textContent = v; };
    box.querySelectorAll(".ak-meter").forEach((c) => on(c, "click", () => {
      const held = c.getAttribute("aria-pressed") !== "true";
      c.setAttribute("aria-pressed", held);
      c.title = held ? "Held. Press again to let it run." : "";
    }));
    // Frame rate: measured only while the chips are on screen, so the loop can still sleep elsewhere.
    const line = chip("fps").querySelector("polyline"), gaps = [];
    let prev = 0, acc = 0, n = 0, visible = false;
    const meter = (dt, now) => {
      if (prev) { const g = now - prev; gaps.push(g); if (gaps.length > 60) gaps.shift(); acc += g; n++; }
      prev = now;
      if (acc > 500) {
        out("fps", `${Math.round((n * 1000) / acc)} fps`);
        if (chip("fps").getAttribute("aria-pressed") !== "true") line.setAttribute("points", gaps.map((g, i) => `${i},${(16 - clamp(g / 50) * 16).toFixed(1)}`).join(" "));
        acc = 0; n = 0;
        const others = [...core.tasks].filter((t) => t !== meter).length;
        out("loop", others ? `${others} moving · ${core.frames.toLocaleString("en-US")} frames` : `idle · ${core.frames.toLocaleString("en-US")} frames`);
      }
      return visible && !document.hidden;
    };
    seen(box, (vis) => { visible = vis; if (vis) { prev = 0; wake(meter); } });
    on(document, "visibilitychange", () => { if (!document.hidden && visible) { prev = 0; wake(meter); } });
    // Long tasks: anything that held the main thread for 50 ms or more.
    let count = 0, worst = 0, po = null;
    try {
      po = new PerformanceObserver((list) => {
        list.getEntries().forEach((en) => { count++; worst = Math.max(worst, en.duration); });
        out("long", count ? `${count} · longest ${Math.round(worst)} ms` : "none");
      });
      po.observe({ type: "longtask", buffered: true });
      out("long", "none");
    } catch (e) { out("long", "not reported here"); }
    later(() => { sleep(meter); if (po) po.disconnect(); });
  };

  /* =========================================================
     Lifecycle
     ========================================================= */
  const ORDER = ["sect", "magnet", "tilt", "letters", "scrub", "rail", "cite", "flick", "sweep", "lost", "meters"];
  let live = false;
  const start = () => {
    if (live) return;
    live = true;
    core.ac = new AbortController();
    core.reduce = mqReduce.matches; core.fine = mqFine.matches;
    on(document, "pointermove", track);
    on(document, "pointerdown", track);
    on(document, "click", (e) => { if (performance.now() < swallowUntil) { e.preventDefault(); e.stopPropagation(); swallowUntil = 0; } }, { capture: true, passive: false });
    ORDER.forEach((k) => { try { fx[k](); } catch (e) { console.error("[detail] " + k, e); } });
  };
  const stop = () => {
    if (!live) return;
    live = false;
    teardowns.splice(0).reverse().forEach((fn) => { try { fn(); } catch (e) {} });
    if (core.ac) core.ac.abort();
    moveSubs.clear();
    core.tasks.clear(); cancelAnimationFrame(raf); raf = 0;
    if (io) { io.disconnect(); io = null; }
    hideTip(); tip.remove();
  };
  const restart = () => { stop(); start(); };
  // A change in motion preference or pointer kind rebuilds the layer with the new rules.
  [mqReduce, mqFine].forEach((mq) => mq.addEventListener && mq.addEventListener("change", () => { if (live) restart(); }));
  addEventListener("pagehide", stop);
  addEventListener("pageshow", (e) => { if (e.persisted) start(); });

  const go = () => start();
  // Wait for the fonts: letter widths are measured in the real face.
  if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(go);
  else go();

  AK.detail = { core, spring, wake, sleep, ptr, seen, stats: () => ({ frames: core.frames, awake: core.tasks.size }) };
})();
