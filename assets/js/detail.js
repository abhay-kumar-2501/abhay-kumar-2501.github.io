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
     map      404: a "you are here" pin on a tiny map of the real pages
     meters   colophon: frame rate, long tasks and the shared loop, measured live
     nav      a soft indicator slides between the header's page links and rests on the current one
     toggle   the theme switch: a knob with travel, overshoot and a detent, which can be slid as well as pressed
     ring     one focus ring for the whole site that glides between keyboard focus targets
     rope     the footer cord: pull it (or press it) to spring back to the top
     fn       footnotes open as paper slips beside the line that cites them
     press    chips, tags, steppers and toggles give a little when pressed, and spring back when let go
     touch    the footer's "N things on this page respond · Show me": a ring around everything touchable in view

   AK.detail.register(el, label): a page script says "this responds" (also AK.register, which queues until this
   layer is up). The count adds every registered element to what it finds on its own.

   AK.detail.live() → { frames, awake, fps, tasks: [{ name, kind, age }] }: what the shared loop is doing now.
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
  css.rel = "stylesheet"; css.href = root + "assets/css/detail.css?v=9";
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

  /* ---------- The loop ----------
     Every task has a human name and a kind (the effect it belongs to), so the colophon can show what is
     moving right now: AK.detail.live(). */
  let raf = 0, last = 0;
  const afterFrame = new Set();   // fn() after each frame's tasks; they never keep the loop awake on their own
  const meta = new Map();   // task → { name, kind, t0 }
  const stamps = [];        // frame times in the last second, for the frame rate
  const loop = (now) => {
    const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000)); last = now;
    core.frames++;
    stamps.push(now);
    while (stamps.length && now - stamps[0] > 1000) stamps.shift();
    for (const t of [...core.tasks]) {
      let keep = false;
      try { keep = t(dt, now); } catch (e) { console.error(e); }
      if (!keep) { core.tasks.delete(t); meta.delete(t); }
    }
    // After everything has moved this frame: anything that tracks moving things (the focus ring) catches up.
    afterFrame.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    raf = core.tasks.size ? requestAnimationFrame(loop) : 0;
    if (!raf) stamps.length = 0;
  };
  // wake(task, name?, kind?): run task(dt, now) every frame until it returns false.
  const wake = (task, name, kind) => {
    if (!core.tasks.has(task)) meta.set(task, { name: name || (meta.get(task) || {}).name || "unnamed", kind: kind || "core", t0: performance.now() });
    core.tasks.add(task);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  };
  const sleep = (task) => { core.tasks.delete(task); meta.delete(task); };
  // What the loop is doing, for anyone who asks (the colophon draws it).
  const liveView = () => {
    const now = performance.now();
    let fps = 0;
    if (raf && stamps.length > 1 && now - stamps[stamps.length - 1] < 250) {
      const span = stamps[stamps.length - 1] - stamps[0];
      if (span > 0) fps = Math.round(((stamps.length - 1) * 1000) / span);
    }
    return {
      frames: core.frames,
      awake: core.tasks.size,
      fps,
      tasks: [...core.tasks].map((t) => {
        const m = meta.get(t) || {};
        return { name: m.name || "unnamed", kind: m.kind || "core", age: Math.max(0, Math.round(now - (m.t0 || now))) };
      }),
    };
  };
  // A short, readable name for an element, for task names.
  const nameOf = (el, fallback = "") => {
    if (!el) return fallback;
    const t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
    return !t ? fallback : t.length > 30 ? t.slice(0, 28).trim() + "…" : t;
  };

  /* ---------- Springs on the loop ----------
     spring({ k, c, from, eps, onFrame(x, v), name, kind }) → { set(target, snap), kick(v), x, v, target }
     The step is the same as AK.spring (so motion here feels like motion elsewhere), but it never
     owns a frame of its own. name/kind label it for AK.detail.live(). */
  const spring = (o = {}) => {
    const s = { x: o.from || 0, v: 0, target: o.from || 0, k: o.k || 210, c: o.c || 24, eps: o.eps || 0.01, name: o.name || "spring", kind: o.kind || "core" };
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
      if (s.x !== t || s.v) wake(tick, s.name, s.kind);
      return s;
    };
    s.kick = (v) => { if (core.reduce) return s; s.v += v; wake(tick, s.name, s.kind); return s; };
    s.jump = (x) => { s.x = x; draw(x, s.v); if (x !== s.target) wake(tick, s.name, s.kind); return s; };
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

  /* ---------- Seen (IntersectionObserver gating) ----------
     An effect's callbacks are its own: they are dropped when the layer stops (bfcache, a change of motion or pointer
     preference), and the effect registers fresh ones when it starts again, so no stale closure ever fires twice.
     A page script's callbacks (AK.detail.seen) outlive a restart and are observed again when the layer comes back. */
  const seenCbs = new Map(), seenNow = new WeakMap();
  let io = null;
  const ioNow = () => io || (io = new IntersectionObserver((ens) => ens.forEach((en) => {
    seenNow.set(en.target, en.isIntersecting);
    (seenCbs.get(en.target) || []).slice().forEach((c) => { if (c.fn) c.fn(en.isIntersecting, en); });
  }), { rootMargin: "160px 0px" }));
  const seenAdd = (el, fn, own) => {
    if (!el || el.nodeType !== 1) return;
    const list = seenCbs.get(el) || [];
    list.push({ fn: fn || null, own });
    seenCbs.set(el, list);
    ioNow().observe(el);
  };
  const seen = (el, fn) => seenAdd(el, fn, true);
  const seenPage = (el, fn) => seenAdd(el, fn, false);
  const seenDrop = () => {
    if (io) { io.disconnect(); io = null; }
    seenCbs.forEach((list, el) => {
      const keep = list.filter((c) => !c.own);
      if (keep.length && el.isConnected) seenCbs.set(el, keep); else seenCbs.delete(el);
    });
  };
  const seenResume = () => { seenCbs.forEach((_, el) => ioNow().observe(el)); };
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

  /* ---------- Marks: the page's section titles, in order ----------
     One list for the reading rail's labels and the § slip's "Next", so the two always agree. A scroll scene's label
     sits in a sticky box, so its place is the top of the scene itself. */
  const MARK_SEL = "main h1, main .sect-head .title, main .cs-chapter-head h2, main [data-scene] .label .accent, .next .h1";
  const marksNow = () => [...document.querySelectorAll(MARK_SEL)]
    .filter((el) => el.getClientRects().length && !el.closest("[hidden]"))
    .map((el) => {
      const sh = el.closest(".sect-head"), sc = !sh && el.closest("[data-scene]"), lab = sc && el.closest(".label");
      const box = sc || sh || el;
      const t = (sh ? (sh.querySelector(".num") ? sh.querySelector(".num").textContent.trim() + " " : "") + el.textContent : (lab || el).textContent)
        .replace(/[→↓]/g, "").trim().replace(/\s+/g, " ");
      return { el, box, head: sh || null, y: box.getBoundingClientRect().top + scrollY, t: t.length > 46 ? t.slice(0, 44) + "…" : t };
    }).sort((a, b) => a.y - b.y);

  // A drag that moved should not also count as a click on whatever link it started over.
  let swallowUntil = 0;
  const swallowNextClick = () => { swallowUntil = performance.now() + 400; };

  /* ---------- Touch registry: everything on the page that answers a visitor ----------
     Page scripts and effects call register(el, label); the rest is found by what it is (controls, sliders, counted
     and sourced figures, footnotes, links that do more than navigate, canvases). The footer counts it, and
     "Show me" draws a ring around whatever of it is on screen. */
  const reg = new Map();
  let touchDirty = () => {};
  const register = (el, label) => {
    if (el && el.nodeType === 1) { reg.set(el, label || ""); touchDirty(); }
    return el;
  };
  const TOUCH_SEL = ["button", "summary", "select", "textarea", "input:not([type=hidden])", "[contenteditable=true]", "[tabindex]:not([tabindex^='-'])",
    "[role=button]", "[role=slider]", "[role=tab]", "[role=switch]", "[role=checkbox]", "[role=radio]", "[role=spinbutton]", "[role=scrollbar]",
    "[data-count]", "[data-scrub]", "[data-prov]", "[data-fn]", "[data-ak-open]", "[draggable=true]",
    ".ak-scrub", ".ak-tilt", ".ak-flick", ".ak-when", ".ak-prov-t", "a.link-u", "a.next", ".case-pager a", ".site-header a", ".site-footer a", "canvas", "audio[controls]", "video[controls]"].join(",");
  const BTN_LIKE = "a[href], button, [role=button], [role=slider], [role=tab], [role=switch], summary, label";
  const shownEl = (el) => {
    if (!el.isConnected || el.closest("[hidden], dialog:not([open]), [inert], template, .ak-pulses, .skip-link, .print-head")) return false;
    if (!reg.has(el) && !el.matches("canvas") && el.closest("[aria-hidden='true']")) return false;
    try { if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) return false; } catch (e) {}
    if (!reg.has(el) && getComputedStyle(el).pointerEvents === "none") return false; // drawn, but not touchable
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };
  const touchables = () => {
    const set = new Set(document.querySelectorAll(TOUCH_SEL));
    if (AK.toolFor) document.querySelectorAll("a[href]").forEach((a) => { try { if (AK.toolFor(a.getAttribute("href"))) set.add(a); } catch (e) {} });
    reg.forEach((_, el) => set.add(el));
    return [...set].filter((el) => {
      if (el.matches(".ak-showme")) return false;
      if (!shownEl(el)) return false;
      // A control inside another control (a figure inside a button) is one thing to touch, not two.
      for (let p = el.parentElement; p && p !== body; p = p.parentElement) if (set.has(p) && p.matches(BTN_LIKE)) return false;
      return true;
    });
  };
  // Show me: a 1.2 s ring around each touchable thing in view, and the reading rail thickens for 2 s.
  // Reduced motion: the same rings, drawn still, for 2 s.
  let pulseLayer = null, pulseT = 0, loudT = 0, pulseScroll = null;
  const clearPulses = () => {
    clearTimeout(pulseT);
    if (pulseScroll) { removeEventListener("scroll", pulseScroll); pulseScroll = null; }
    if (pulseLayer) { pulseLayer.remove(); pulseLayer = null; }
  };
  const showMe = () => {
    clearPulses();
    const vh = innerHeight, vw = innerWidth;
    const all = touchables();
    // In view, and not faded out (a hover card waiting to be shown, a figure not yet revealed).
    const lit = (el) => { try { return !el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch (e) { return true; } };
    const inView = all.filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && lit(el); }).slice(0, 200);
    pulseLayer = document.createElement("div");
    pulseLayer.className = "ak-pulses" + (core.reduce ? " is-still" : "");
    pulseLayer.setAttribute("aria-hidden", "true");
    const x0 = scrollX, y0 = scrollY;
    inView.forEach((el, i) => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el), pad = 3;
      const ring = document.createElement("i");
      ring.className = "ak-pulse";
      const rad = Math.min(parseFloat(cs.borderTopLeftRadius) || 4, Math.min(r.width, r.height) / 2);
      ring.style.cssText = `left:${(r.left - pad).toFixed(1)}px;top:${(r.top - pad).toFixed(1)}px;width:${(r.width + pad * 2).toFixed(1)}px;height:${(r.height + pad * 2).toFixed(1)}px;border-radius:${(rad + pad).toFixed(1)}px;animation-delay:${Math.min(i * 14, 280)}ms`;
      pulseLayer.append(ring);
    });
    body.append(pulseLayer);
    // The rings ride along if the page scrolls while they show.
    pulseScroll = () => { if (pulseLayer) pulseLayer.style.transform = `translate(${x0 - scrollX}px, ${y0 - scrollY}px)`; };
    addEventListener("scroll", pulseScroll, { passive: true });
    pulseT = setTimeout(clearPulses, core.reduce ? 2000 : 1200 + 300 + 80);
    body.classList.add("ak-rail-loud");
    clearTimeout(loudT); loudT = setTimeout(() => body.classList.remove("ak-rail-loud"), 2000);
    return { total: all.length, shown: inView.length };
  };

  /* =========================================================
     Effects
     ========================================================= */
  const fx = {};

  /* ---------- magnet: buttons lean toward a nearby pointer ---------- */
  fx.magnet = () => {
    if (!core.fine) return;
    const els = [...document.querySelectorAll(".btn, .kbtn, .ak-sec")].filter((el) => !still(el) && !el.closest(".mk, dialog, .call, .ag-tp-btns"));   // not in packed transport rows, where a lean would crowd a neighbour
    const items = els.map((el) => {
      const it = { el, near: false };
      const put = () => { el.style.translate = Math.abs(it.sx.x) + Math.abs(it.sy.x) < 0.05 ? "" : `${it.sx.x.toFixed(2)}px ${it.sy.x.toFixed(2)}px`; };
      const nm = "magnet · " + nameOf(el, "button");
      it.sx = spring({ k: 260, c: 20, onFrame: put, kind: "magnet", name: nm + " · x" });
      it.sy = spring({ k: 260, c: 20, onFrame: put, kind: "magnet", name: nm + " · y" });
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
      const tn = "tilt · " + nameOf(card.querySelector("h2, h3, .h3, .t, .label"), "card");
      const rx = spring({ k: 170, c: 18, onFrame: draw, kind: "tilt", name: tn + " · lean" }), ry = spring({ k: 170, c: 18, onFrame: draw, kind: "tilt", name: tn + " · lean" });
      const lx = spring({ k: 120, c: 20, from: 0.5, eps: 0.002, onFrame: draw, kind: "tilt", name: tn + " · light" }), ly = spring({ k: 120, c: 20, from: 0.3, eps: 0.002, onFrame: draw, kind: "tilt", name: tn + " · light" });
      const lo = spring({ k: 120, c: 22, eps: 0.002, onFrame: draw, kind: "tilt", name: tn + " · glow" });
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
      const hn = "letters · " + nameOf(h, "heading");
      const sp = chs.map((c, i) => spring({ k: 190, c: 17, eps: 0.004, kind: "letters", name: `${hn} · “${c.textContent}”`, onFrame: (t, v) => {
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
        wake(ripple, hn + " · ripple", "letters");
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
      const f = spring({ k: 150, c: 14, from: 1, eps: 0.0006, kind: "scrub", name: "scrub · " + nameOf(el, "figure"), onFrame: (k) => {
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
          active = true; el.classList.add("is-scrubbing"); try { el.setPointerCapture(e.pointerId); } catch (_) {}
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
    const where = () => { marks = marksNow(); }; // section titles in document order, by their top edge
    // Near the top edge the hairline thickens, so it reads as something to take hold of before it is touched.
    let near = false;
    const nearSub = (p) => {
      if (p.type !== "mouse") return;
      const n = p.y >= 0 && p.y < 26;
      if (n !== near) { near = n; body.classList.toggle("ak-rail-near", n); }
    };
    moveSubs.add(nearSub);
    later(() => { moveSubs.delete(nearSub); body.classList.remove("ak-rail-near"); });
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
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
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
    // "On screen as the page opened" has to mean on screen: arrivals are timed with no margin at all
    // (the shared observer looks 160 px ahead, which is right for waking effects but not for this claim).
    const seenIO = new IntersectionObserver((ens) => ens.forEach((en) => {
      if (en.isIntersecting && !arrivals.has(en.target)) arrivals.set(en.target, performance.now());
    }), { rootMargin: "0px", threshold: 0 });
    later(() => seenIO.disconnect());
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
      seenIO.observe(sec);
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
      // "Next" comes from the same list of section titles as the reading rail, so it never skips a scene.
      const own = (m) => n.parentElement.contains(m.el) || m.box.contains(b);
      const ms = marksNow(), here = ms.findIndex(own);
      const y0 = here > -1 ? ms[here].y : b.getBoundingClientRect().top + scrollY;
      const nxt = ms.find((m) => !own(m) && m.y > y0 + 4) || null;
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
        <p class="ak-slip-acts">${id ? '<button type="button" class="ak-slip-b" data-do="copy">Copy a link to it</button>' : ""}${nxt ? `<button type="button" class="ak-slip-b" data-do="next"></button>` : ""}</p>`;
      if (nxt) slip.querySelector('[data-do="next"]').textContent = `Next: ${nxt.t} ↓`;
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
    const lift = spring({ k: 320, c: 26, eps: 0.002, kind: "sect", name: "sect · § slip", onFrame: (k) => { slip.style.opacity = clamp(k).toFixed(3); slip.style.scale = (0.94 + 0.06 * k).toFixed(4); if (k < 0.01 && !openFor) slip.hidden = true; } });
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
        const m = slip._next; close(false);
        const r = m.box.getBoundingClientRect();
        // A scroll scene starts at its own top (its title is pinned inside it); a heading gets a little air above.
        const pad = m.box.matches("[data-scene]") ? 0 : (parseFloat(AK.css("--header-h")) || 64) + 24;
        scrollTo({ top: Math.max(0, r.top + scrollY - pad), behavior: core.reduce ? "instant" : "smooth" });
        let f = m.head && m.head.querySelector(".ak-sec");
        if (!f) { f = m.box.matches("[data-scene]") ? m.box : m.el; if (f.tabIndex < 0 && !f.hasAttribute("tabindex")) { f.tabIndex = -1; f.dataset.akLanding = ""; } }
        f.focus({ preventScroll: true });
      }
    });
    on(document, "pointerdown", (e) => { if (openFor && !slip.contains(e.target) && !(e.target.closest && e.target.closest(".ak-sec"))) close(false); });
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
    const citation = (q) => `“${q}” Abhay Kumar, “${title()},” ${location.host}${location.pathname}, accessed ${today()}.`;
    // Pull quotes carry a visible "Cite" button too, so the citation is never only a selection away.
    const made = [];
    [...document.querySelectorAll("main .pull, main blockquote")].filter((q) => !still(q) && !q.closest("dialog, .ak-slip") && !q.querySelector(".ak-cite-b")).forEach((q) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ak-cite-b";
      b.setAttribute("aria-label", "Copy this quote as a citation");
      b.innerHTML = '<span class="ak-cite-q" aria-hidden="true">“”</span><span class="ak-cite-t">Cite</span>';
      const line = q.querySelector(":scope > cite, :scope > footer, :scope > figcaption");
      if (line) { line.append(" "); line.append(b); } else { b.classList.add("is-alone"); q.append(b); }
      const words = () => {
        const c = q.cloneNode(true);
        c.querySelectorAll("cite, footer, figcaption, .ak-cite-b, [aria-hidden='true']").forEach((x) => x.remove());
        return c.textContent.replace(/\s+/g, " ").trim();
      };
      let tm = 0;
      on(b, "click", async () => {
        const ok = await copy(citation(words()));
        b.querySelector(".ak-cite-t").textContent = ok ? "Citation copied" : "Couldn’t copy";
        b.classList.toggle("is-done", ok);
        clearTimeout(tm); tm = setTimeout(() => { b.querySelector(".ak-cite-t").textContent = "Cite"; b.classList.remove("is-done"); }, 2400);
      });
      register(b, "Cite this quote");
      made.push(b);
      later(() => clearTimeout(tm));
    });
    later(() => made.forEach((b) => { const p = b.previousSibling; if (p && p.nodeType === 3 && p.textContent === " ") p.remove(); b.remove(); }));
    on(document, "selectionchange", () => { clearTimeout(t); t = setTimeout(check, 160); });
    on(pill, "pointerdown", (e) => e.preventDefault(), { passive: false }); // keep the selection alive
    on(pill, "click", async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const url = location.origin + location.pathname + fragment(sel);
      const text = b.dataset.c === "cite" ? citation(sel) : url;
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
      const fn = "flick · " + nameOf(tag, "tag");
      const sx = spring({ k: 230, c: 11, eps: 0.02, onFrame: draw, kind: "flick", name: fn }), sy = spring({ k: 230, c: 11, eps: 0.02, onFrame: draw, kind: "flick", name: fn });
      let down = null, moved = false;
      on(tag, "pointerdown", (e) => { if (e.button === 0) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false; } });
      // Followed on the document, not the tag: a fast throw can leave the tag before the pointer is captured.
      on(document, "pointermove", (e) => {
        if (!down || e.pointerId !== down.id) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!moved) {
          if (Math.hypot(dx, dy) < 5) return;
          if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) { down = null; return; }
          moved = true; try { tag.setPointerCapture(e.pointerId); } catch (_) {} tag.classList.add("is-held");
        }
        const band = (d, L) => (d * L) / (L + Math.abs(d)); // rubber band: it gives, then resists
        sx.set(band(dx, 90), true); sy.set(band(dy, 50), true);
        sx.v = ptr.vx * 0.5; sy.v = ptr.vy * 0.5;
      });
      const up = (e) => {
        if (!down || (e && e.pointerId !== undefined && e.pointerId !== down.id)) return;
        const d = down; down = null;
        if (moved) { swallowNextClick(); tag.classList.remove("is-held"); sx.set(0); sy.set(0); }
        // Let go somewhere else without a move in between (a jump): still a drag, never a click on the card's link.
        else if (e && e.type === "pointerup" && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 5) swallowNextClick();
      };
      on(document, "pointerup", up); on(document, "pointercancel", up); on(tag, "lostpointercapture", up);
      on(tag, "dragstart", (e) => e.preventDefault(), { passive: false });
      later(() => { sx.stop(); sy.stop(); tag.style.translate = ""; tag.style.rotate = ""; });
    });
    // A tag inside a link (the case cards on Home): the browser would start a native link drag on the anchor,
    // which steals the pointer before the tag can be thrown. Links that hold flickable tags are not draggable;
    // a flick is swallowed as a click (swallowNextClick), a plain click still follows the link.
    const hosts = new Set(tags.map((t) => t.closest("a[href]")).filter(Boolean));
    hosts.forEach((a) => {
      const had = a.getAttribute("draggable");
      a.setAttribute("draggable", "false"); a.classList.add("ak-flick-host");
      on(a, "dragstart", (e) => { if (e.target === a || (e.target.closest && e.target.closest(".ak-flick"))) e.preventDefault(); }, { passive: false });
      later(() => { if (had === null) a.removeAttribute("draggable"); else a.setAttribute("draggable", had); a.classList.remove("ak-flick-host"); });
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

  /* ---------- press: chips, tags, steppers and toggles give when pressed ----------
     detail.css holds the press itself (one :active rule for all of them, 90 ms to scale .96 with a blue wash);
     here the release springs back with a little overshoot, instead of snapping. Reduced motion: no spring. */
  const PRESS = [".chip", ".tag", ".peel-tab", ".copy-mail", ".ag-m-step", ".ag-m-btn", ".ag-tp-btn", ".ag-seg label", ".agc-chip",
    ".sx-series > *", ".sx-seg", ".sx-chip", ".sx-btn", ".sp-chip", ".sp-b", ".coin-step", ".compose-chip", ".cook-chip", ".toy-chip", ".goal-btn",
    ".tile-reset", ".tile-try", ".entry-open", ".hon", ".hon-back-btn", ".mchip", ".here-chip", ".th-tag", ".wi-chip", ".wi-toggle", ".wi-shelf-btn",
    ".cs-tab", ".ws-seg > button", ".ws-btn", ".live-btn", ".col-kind", ".col-sort", ".col-tt-btn", ".col-key", ".col-v-go", ".ak-meter", ".ak-slip-b",
    ".ak-stamp-b", ".ak-sec", ".ak-cite button", ".ak-cite-b", ".ak-showme", ".ak-top-b", ".sv-b", ".lost-again", ".menu-btn"].join(",");
  fx.press = () => {
    let held = null;
    const bounce = (el) => {
      if (!el || core.reduce || !el.animate || !el.isConnected) return;
      try { el.animate([{ scale: "0.96" }, { scale: "1" }], { duration: 340, easing: "cubic-bezier(.3, 1.5, .5, 1)" }); } catch (e) {}
    };
    on(document, "pointerdown", (e) => { held = e.button === 0 && e.target.closest ? e.target.closest(PRESS) : null; });
    on(document, "pointerup", () => { const el = held; held = null; bounce(el); });
    on(document, "pointercancel", () => { held = null; });
    on(document, "keyup", (e) => { if ((e.key === " " || e.key === "Enter") && e.target.matches && e.target.matches(PRESS)) bounce(e.target); });
  };

  /* ---------- touch: "N things on this page respond · Show me" (footer) ---------- */
  fx.touch = () => {
    const btn = document.querySelector(".site-footer .ak-showme");
    const say = document.querySelector(".site-footer .ak-showme-say");
    let tm = 0, t0 = 0;
    const count = () => {
      if (!btn) return 0;
      const n = touchables().length;
      const nEl = btn.querySelector(".ak-showme-n");
      if (nEl) nEl.textContent = String(n);
      btn.setAttribute("aria-label", `${n} things on this page respond. Show me where`);
      return n;
    };
    touchDirty = () => { clearTimeout(tm); tm = setTimeout(count, 600); };
    if (btn) {
      seen(btn, (v) => { if (v) count(); });
      t0 = setTimeout(count, 1400);
      on(btn, "click", () => {
        count();
        const r = showMe();
        if (say) say.textContent = r.shown ? `Ringed ${r.shown} of ${r.total} on screen now. Scroll and press again to see more.` : "Nothing to touch on screen just here. Scroll and press again.";
      });
    }
    later(() => { clearTimeout(tm); clearTimeout(t0); touchDirty = () => {}; clearPulses(); clearTimeout(loudT); body.classList.remove("ak-rail-loud"); });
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
    const s = spring({ k: 140, c: 9, from: LOW, eps: 0.05, onFrame: draw, kind: "lost", name: "lost · end of the line" });
    // Rescued, it can be pushed off again, and the page keeps count (for this visit).
    let rescues = 0;
    try { rescues = parseInt(sessionStorage.getItem("ak-lost-n") || "0", 10) || 0; } catch (e) {}
    let sayEl = null, again = null;
    if (note) {
      note.textContent = "";
      sayEl = document.createElement("span"); sayEl.className = "lost-say";
      again = document.createElement("button"); again.type = "button"; again.className = "lost-again"; again.textContent = "Push it off again";
      note.append(sayEl, " ", again);
      register(again, "Push the line off again");
    }
    const times = (n) => `${n} time${n === 1 ? "" : "s"}`;
    const tell = () => {
      if (!note) return;
      note.hidden = !saved && !rescues;
      sayEl.textContent = saved
        ? (rescues === 1 ? "Back on the chart. Thanks for the lift." : `Back on the chart. Rescued ${times(rescues)}.`)
        : `Off the chart again · rescued ${times(rescues)} so far. Pull it back up?`;
      again.hidden = !saved;
    };
    // Keyboard: the line stays exactly where the keys put it. Crossing up past OK counts as a rescue, crossing
    // back down undoes it; nothing springs back on its own.
    const mark = (y) => {
      if (y <= OK && !saved) { saved = true; rescues++; try { sessionStorage.setItem("ak-lost-n", String(rescues)); } catch (e) {} box.classList.add("is-saved"); tell(); }
      else if (y > OK && saved) { saved = false; box.classList.remove("is-saved"); tell(); }
    };
    const settle = () => {
      if (s.target <= OK || s.x <= OK) {
        s.set(28);
        if (!saved) { saved = true; rescues++; try { sessionStorage.setItem("ak-lost-n", String(rescues)); } catch (e) {} box.classList.add("is-saved"); tell(); }
      } else { s.set(LOW); if (saved) { saved = false; box.classList.remove("is-saved"); tell(); } }
    };
    if (again) on(again, "click", () => {
      s.set(LOW); s.kick(260);
      saved = false; box.classList.remove("is-saved"); tell();
      knob.focus({ preventScroll: true });
    });
    let drag = null;
    on(knob, "pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      drag = { id: e.pointerId }; try { knob.setPointerCapture(e.pointerId); } catch (_) {} knob.classList.add("is-held");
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
      y = clamp(y, HIGH, LOW);
      s.set(y);
      mark(y);
    }, { passive: false });
    draw(LOW);
    if (more) more.setAttribute("pathLength", "1");
    later(() => { s.stop(); });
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
    seen(box, (vis) => { visible = vis; if (vis) { prev = 0; wake(meter, "meters · frame rate", "meters"); } });
    on(document, "visibilitychange", () => { if (!document.hidden && visible) { prev = 0; wake(meter, "meters · frame rate", "meters"); } });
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

  /* ---------- fn: footnotes open as slips beside the line ----------
     Contract (other pages rely on it):
       <sup class="ak-fn"><a data-fn href="#fn-1" id="fnref-1">1</a></sup>
       <ol class="ak-notes"><li id="fn-1">The note. <a class="ak-fn-back" href="#fnref-1">↩</a></li></ol>
     Click, Enter or Space opens a slip with a copy of the note (ids and back-links stripped). Esc, the close
     button or a click elsewhere puts it away and focus goes back to the number. Without JS the link jumps. */
  let fnRefresh = () => 0;
  fx.fn = () => {
    const target = (a) => {
      const h = a.getAttribute("href") || "";
      if (h.length < 2 || h[0] !== "#") return null;
      let id = h.slice(1);
      try { id = decodeURIComponent(id); } catch (e) {}
      return document.getElementById(id);
    };
    // A number counts whether or not it is on screen yet: one inside a box that is collapsed at load (or added later
    // by a page script) is enhanced the same way. Clicks are handled by one delegate, so a number that arrives late
    // still opens its slip; enhance() only adds the class and the ARIA that say it does.
    const ok = (a) => a && a.isConnected && !still(a) && !!target(a);
    let slip = null;
    const ensureSlip = () => {
      if (slip) return slip;
      slip = document.createElement("div");
      slip.className = "ak-slip ak-fn-slip"; slip.id = "ak-fn-slip";
      slip.setAttribute("role", "dialog"); slip.tabIndex = -1; slip.hidden = true;
      body.append(slip);
      on(slip, "click", (e) => {
        if (e.target.closest(".ak-fn-x")) close(true);
        else if (e.target.closest("[data-fn-jump]")) close(false);
      });
      on(slip, "focusout", (e) => { const t = e.relatedTarget; if (openFor && t && !slip.contains(t) && t !== openFor) close(false); });
      return slip;
    };
    const enhanced = new Set();
    const enhance = (scope) => {
      const root0 = scope && scope.nodeType === 1 ? scope : document;
      const found = [...root0.querySelectorAll("a[data-fn]")];
      if (root0 !== document && root0.matches && root0.matches("a[data-fn]")) found.push(root0);
      let n = 0;
      found.forEach((a) => {
        if (enhanced.has(a) || !ok(a)) return;
        ensureSlip();
        a.classList.add("ak-fn-a");
        a.setAttribute("aria-haspopup", "dialog"); a.setAttribute("aria-expanded", "false"); a.setAttribute("aria-controls", "ak-fn-slip");
        enhanced.add(a); n++;
      });
      if (n) touchDirty();
      return n;
    };
    fnRefresh = enhance;
    let openFor = null;
    const numOf = (a) => (a.textContent || "").trim() || "";
    const fill = (a) => {
      const note = target(a), n = numOf(a);
      const c = note.cloneNode(true);
      c.querySelectorAll("a.ak-fn-back").forEach((x) => x.remove());
      c.removeAttribute("id");
      c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
      c.querySelectorAll("[data-fn]").forEach((x) => x.removeAttribute("data-fn"));
      slip.textContent = "";
      const top = document.createElement("div"); top.className = "ak-fn-top";
      const k = document.createElement("p"); k.className = "label ak-slip-k"; k.textContent = n ? "Note " + n : "Note";
      const x = document.createElement("button"); x.type = "button"; x.className = "ak-fn-x"; x.setAttribute("aria-label", "Close note " + n);
      x.innerHTML = '<span aria-hidden="true">✕</span>';
      top.append(k, x);
      const txt = document.createElement("div"); txt.className = "ak-fn-body";
      txt.append(...c.childNodes);
      // A trailing space or a lone "↩" left behind by the back-link is dropped.
      while (txt.lastChild && txt.lastChild.nodeType === 3 && !txt.lastChild.textContent.trim()) txt.lastChild.remove();
      const acts = document.createElement("p"); acts.className = "ak-slip-acts";
      const jump = document.createElement("a"); jump.className = "ak-slip-b"; jump.href = "#" + note.id; jump.dataset.fnJump = "";
      jump.textContent = "With the other notes ↓";
      acts.append(jump);
      slip.append(top, txt, acts);
      slip.setAttribute("aria-label", n ? "Note " + n : "Note");
    };
    const place = (a) => {
      const rs = a.getClientRects(), r = rs[0] || a.getBoundingClientRect();
      const narrow = innerWidth <= 480;
      slip.classList.toggle("is-narrow", narrow);
      const w = slip.offsetWidth, h = slip.offsetHeight;
      // The bottom of the line the number sits on, not of the raised number itself.
      const blk = a.closest("p, li, dd, blockquote, figcaption, td") || a.parentElement;
      const lh = parseFloat(getComputedStyle(blk).lineHeight) || 26;
      const lineB = r.top + lh * 0.82, lineT = r.bottom - lh * 0.82;
      const below = narrow || lineB + h + 14 < innerHeight || lineT < h + 14 + (parseFloat(AK.css("--header-h")) || 64);
      const x = narrow ? 12 : clamp(r.left + r.width / 2 - 30, 12, innerWidth - w - 12);
      slip.style.left = x + "px";
      slip.style.top = (below ? lineB + 8 : lineT - h - 8) + scrollY + "px";
      const ax = clamp(r.left + r.width / 2 - x, 16, w - 16);
      slip.style.setProperty("--ak-fn-ax", ax.toFixed(1) + "px");
      slip.classList.toggle("is-above", !below);
      slip.style.transformOrigin = `${ax.toFixed(1)}px ${below ? "0" : "100%"}`;
    };
    const lift = spring({ k: 340, c: 24, eps: 0.002, kind: "fn", name: "fn · note slip", onFrame: (k) => {
      if (!slip) return;
      slip.style.opacity = clamp(k).toFixed(3);
      slip.style.scale = (0.95 + 0.05 * k).toFixed(4);
      slip.style.rotate = ((1 - k) * (slip.classList.contains("is-above") ? 1.2 : -1.2)).toFixed(3) + "deg";
      if (k < 0.01 && !openFor) slip.hidden = true;
    } });
    const close = (focusBack) => {
      if (!openFor) return;
      const a = openFor; openFor = null;
      a.setAttribute("aria-expanded", "false"); a.classList.remove("is-open");
      lift.set(0);
      if (core.reduce && slip) slip.hidden = true;
      if (focusBack && a.isConnected) a.focus({ preventScroll: true });
    };
    const open = (a) => {
      if (openFor === a) { close(true); return; }
      ensureSlip();
      if (openFor) { openFor.setAttribute("aria-expanded", "false"); openFor.classList.remove("is-open"); lift.set(0.4, true); }
      openFor = a;
      fill(a); slip.hidden = false; place(a);
      a.setAttribute("aria-expanded", "true"); a.classList.add("is-open");
      lift.set(1);
      slip.focus({ preventScroll: true });
    };
    const fnLink = (t) => { const a = t && t.closest ? t.closest("a[data-fn]") : null; if (!a || !ok(a)) return null; enhance(a); return a; };
    on(document, "click", (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = fnLink(e.target);
      if (!a) return;
      e.preventDefault(); open(a);
    }, { passive: false });
    on(document, "keydown", (e) => {
      if (e.key === "Escape" && openFor) { close(true); return; }
      if (e.key !== " " && e.key !== "Spacebar") return;
      const a = fnLink(e.target);
      if (!a || e.target !== a) return;
      e.preventDefault(); open(a);
    }, { passive: false });
    on(document, "pointerdown", (e) => { if (openFor && slip && !slip.contains(e.target) && !openFor.contains(e.target)) close(false); });
    on(window, "resize", () => { if (openFor && openFor.isConnected) place(openFor); });
    enhance();
    // Numbers a page script adds or rebuilds later are picked up on their own (pages with notes only).
    let mo = null, moT = 0;
    if (document.querySelector("a[data-fn], ol.ak-notes") && "MutationObserver" in window) {
      mo = new MutationObserver(() => { clearTimeout(moT); moT = setTimeout(() => enhance(), 200); });
      mo.observe(body, { childList: true, subtree: true });
    }
    later(() => {
      if (mo) mo.disconnect(); clearTimeout(moT);
      lift.stop();
      if (slip) slip.remove();
      enhanced.forEach((a) => { a.setAttribute("aria-expanded", "false"); a.classList.remove("is-open", "ak-fn-a"); });
      enhanced.clear();
      openFor = null; fnRefresh = () => 0;
    });
  };

  /* ---------- map: the 404's "you are here" pin ----------
     A tiny map of the real pages. The pin starts off the map; drag it (or press it, or use the arrow keys)
     onto a page and it lands with a little bounce and offers the way there. */
  fx.map = () => {
    const map = document.querySelector("[data-lmap]");
    if (!map) return;
    const pin = map.querySelector(".lmap-pin"), say = document.querySelector(".lmap-say");
    const area = map.querySelector(".lmap-in") || map; // the pin's percentages are of this box
    const stops = [...map.querySelectorAll(".lmap-stop")].map((li) => {
      const a = li.querySelector("a");
      return { li, a, x: parseFloat(li.style.getPropertyValue("--x")), y: parseFloat(li.style.getPropertyValue("--y")), name: (a.dataset.name || a.textContent).replace(/\s+/g, " ").trim() };
    }).filter((s) => s.a && isFinite(s.x) && isFinite(s.y));
    if (!pin || !stops.length) return;
    const HOME = { x: parseFloat(pin.dataset.x) || 6, y: parseFloat(pin.dataset.y) || 86 };
    const sayDefault = say ? say.innerHTML : "";
    let at = -1;
    const draw = () => { pin.style.left = sx.x.toFixed(3) + "%"; pin.style.top = sy.x.toFixed(3) + "%"; };
    const sx = spring({ k: 240, c: 14, from: HOME.x, eps: 0.02, onFrame: draw, kind: "map", name: "map · pin" });
    const sy = spring({ k: 240, c: 14, from: HOME.y, eps: 0.02, onFrame: draw, kind: "map", name: "map · pin" });
    const tell = (i) => {
      at = i;
      stops.forEach((s, n) => s.li.classList.toggle("is-here", n === i));
      map.classList.toggle("is-placed", i > -1);
      pin.setAttribute("aria-valuenow", String(i + 1));
      pin.setAttribute("aria-valuetext", i < 0 ? "Off the map" : stops[i].name);
      if (!say) return;
      if (i < 0) { say.innerHTML = sayDefault; return; }
      say.textContent = "You are at ";
      const b = document.createElement("b"); b.textContent = stops[i].name;
      const a = document.createElement("a"); a.className = "link-u lmap-go"; a.href = stops[i].a.getAttribute("href"); a.textContent = "Go there →";
      say.append(b, ". ", a);
    };
    const goTo = (i) => { const t = i < 0 ? HOME : stops[i]; sx.set(t.x); sy.set(t.y); tell(i); };
    const nearest = (x, y) => {
      const r = area.getBoundingClientRect();
      let best = -1, d = Infinity;
      stops.forEach((s, n) => { const dd = Math.hypot(((x - s.x) / 100) * r.width, ((y - s.y) / 100) * r.height); if (dd < d) { d = dd; best = n; } });
      return { i: best, d };
    };
    const REACH = 40;
    let drag = null;
    on(pin, "pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, lift: e.pointerType === "mouse" ? 0 : 26 };
      try { pin.setPointerCapture(e.pointerId); } catch (_) {}
      pin.focus({ preventScroll: true });
    }, { passive: false });
    on(pin, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
        drag.moved = true; pin.classList.add("is-held"); map.classList.add("is-dragging");
      }
      const r = area.getBoundingClientRect();
      // On a touch screen the pin rides a little above the finger, so it can be seen.
      let x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y = clamp(((e.clientY - drag.lift - r.top) / r.height) * 100, 0, 100);
      const nb = nearest(x, y);
      // Close to a page, the pin is drawn toward it: dropping it is forgiving.
      if (nb.d < REACH) { const pull = (1 - nb.d / REACH) * 0.55; x = lerp(x, stops[nb.i].x, pull); y = lerp(y, stops[nb.i].y, pull); }
      stops.forEach((s, n) => s.li.classList.toggle("is-near", n === nb.i && nb.d < REACH));
      sx.set(x, true); sy.set(y, true);
    });
    const end = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      pin.classList.remove("is-held"); map.classList.remove("is-dragging");
      stops.forEach((s) => s.li.classList.remove("is-near"));
      if (!d.moved) return; // a press: the click handler moves it along
      swallowNextClick();
      const nb = nearest(sx.x, sy.x);
      goTo(nb.d < REACH ? nb.i : -1);
    };
    on(pin, "pointerup", end); on(pin, "pointercancel", end); on(pin, "lostpointercapture", end);
    // Placed on a page, the pin stands over that page's dot. A click there is a click on the page's link, so it goes
    // there; a click on the rest of the pin (or Enter, Space) moves it along as before.
    on(pin, "click", (e) => {
      if (at > -1 && e.detail > 0) {
        const r = stops[at].a.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { stops[at].a.click(); return; }
      }
      goTo(at + 1 >= stops.length ? -1 : at + 1);
    });
    on(pin, "keydown", (e) => {
      const n = stops.length;
      let i = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = at + 1 >= n ? -1 : at + 1;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = at - 1 < -1 ? n - 1 : at - 1;
      else if (e.key === "Home") i = -1;
      else if (e.key === "End") i = n - 1;
      else if (e.key === "Enter" || e.key === " ") i = at + 1 >= n ? -1 : at + 1;
      if (i === null) return;
      e.preventDefault(); goTo(i);
    }, { passive: false });
    draw();
    later(() => { sx.stop(); sy.stop(); });
  };

  /* ---------- nav: an indicator that slides between the page links ----------
     It rests on the current page's link (a hairline, as before) and follows the pointer or keyboard
     focus to the others, where it also fills in softly. Desktop header only; the phone menu keeps its rule. */
  fx.nav = () => {
    const nav = document.querySelector(".site-header .nav");
    if (!nav || still(nav)) return;
    const links = [...nav.querySelectorAll("a:not(.btn)")];
    if (!links.length) return;
    let ind = nav.querySelector(":scope > .ak-nav-ind");
    if (!ind) { ind = document.createElement("i"); ind.className = "ak-nav-ind"; ind.setAttribute("aria-hidden", "true"); nav.prepend(ind); }
    nav.classList.add("ak-has-ind");
    const home = links.find((a) => a.getAttribute("aria-current") === "page") || null;
    const wide = matchMedia("(min-width: 861px)");
    const draw = () => { ind.style.translate = `${x.x.toFixed(2)}px 0`; ind.style.width = Math.max(0, w.x).toFixed(2) + "px"; ind.style.setProperty("--ak-stretch", clamp(Math.abs(x.v) / 2400, 0, 0.35).toFixed(3)); };
    const x = spring({ k: 330, c: 25, eps: 0.05, kind: "nav", name: "nav · indicator", onFrame: draw });
    const w = spring({ k: 330, c: 25, eps: 0.05, kind: "nav", name: "nav · indicator", onFrame: draw });
    let shown = false;
    const go = (a, snap) => {
      if (!wide.matches) return;
      if (!a) { ind.classList.remove("on", "roam"); shown = false; return; } // nothing to rest on (Colophon, 404): fade where it is
      const n = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
      const jump = snap || !shown;
      x.set(r.left - n.left, jump); w.set(r.width, jump);
      shown = true;
      ind.classList.add("on");
      ind.classList.toggle("roam", a !== home);
    };
    const focusLink = () => { const f = document.activeElement; return f && links.includes(f) && f.matches(":focus-visible") ? f : null; };
    links.forEach((a) => on(a, "pointerenter", (e) => { if (e.pointerType === "mouse") go(a); }));
    on(nav, "pointerleave", (e) => { if (e.pointerType === "mouse") go(focusLink() || home); });
    on(nav, "focusin", (e) => { const a = links.includes(e.target) ? e.target : null; if (a && a.matches(":focus-visible")) go(a); });
    on(nav, "focusout", (e) => { if (!e.relatedTarget || !links.includes(e.relatedTarget)) go(home); });
    on(window, "resize", () => { if (wide.matches) go(focusLink() || home, true); });
    const onWide = () => { shown = false; if (wide.matches) go(home, true); };
    wide.addEventListener && wide.addEventListener("change", onWide);
    go(home, true);
    // A web font that arrives late changes the links' widths: measure again (and again once all are in).
    const refit = () => { if (wide.matches) go(focusLink() || home, true); };
    if (document.fonts) {
      if (document.fonts.addEventListener) on(document.fonts, "loadingdone", refit);
      const g = gen;
      if (document.fonts.ready) document.fonts.ready.then(() => { if (running && g === gen) refit(); });
    }
    later(() => {
      x.stop(); w.stop(); ind.remove(); nav.classList.remove("ak-has-ind");
      wide.removeEventListener && wide.removeEventListener("change", onWide);
    });
  };

  /* ---------- toggle: the theme switch has a knob you can slide ----------
     Pressing it (click, Enter, Space) is handled by site.js as before. Here the knob gets a spring with a
     little overshoot, a detent at the halfway point (it sticks, then gives), and can be dragged: let go past
     the middle, or flick it, and the theme follows from where the knob is. */
  fx.toggle = () => {
    const btn = document.querySelector(".site-header .theme-toggle");
    const knob = btn && btn.querySelector(".tt-knob");
    if (!btn || !knob) return;
    const TRAVEL = 18;
    const dark = () => doc.dataset.theme === "dark";
    btn.classList.add("is-live");
    const k = spring({ k: 420, c: 16, from: dark() ? 1 : 0, eps: 0.002, kind: "toggle", name: "toggle · theme knob", onFrame: (x, v) => {
      btn.style.setProperty("--k", x.toFixed(4));
      btn.style.setProperty("--sv", clamp(Math.abs(v) * 0.022, 0, 0.2).toFixed(3));
    } });
    k.set(dark() ? 1 : 0, true);
    let drag = null;
    on(window, "ak:theme", (e) => { if (!drag) k.set(e.detail === "dark" ? 1 : 0); });
    // The detent: a gentle S-curve that holds the knob near each end and lets it go through the middle.
    const detent = (r) => (r < 0 || r > 1 ? r : r - 0.075 * Math.sin(2 * Math.PI * r));
    const band = (r) => (r < 0 ? -0.12 * Math.tanh(-r / 0.12) : r > 1 ? 1 + 0.12 * Math.tanh((r - 1) / 0.12) : r);
    on(btn, "pointerdown", (e) => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, k0: k.target, moved: false, side: k.target > 0.5 };
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    on(btn, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 4) return;
        drag.moved = true; btn.classList.add("is-held");
      }
      const r = band(drag.k0 + dx / TRAVEL), d = detent(r);
      const side = d > 0.5;
      if (side !== drag.side) { drag.side = side; if (e.pointerType !== "mouse" && navigator.vibrate) { try { navigator.vibrate(4); } catch (err) {} } }
      k.set(d, true);
      k.v = (ptr.vx / TRAVEL) * 0.6;
    });
    const end = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      btn.classList.remove("is-held");
      if (!d.moved) return; // a plain press: the click toggles
      swallowNextClick();
      const want = k.x + clamp(k.v, -6, 6) * 0.06 > 0.5;
      if (want !== dark() && AK.toggleTheme) {
        const r = knob.getBoundingClientRect();
        AK.toggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
        k.set(want ? 1 : 0); // in case the theme change is instant and its event already passed
      } else k.set(dark() ? 1 : 0);
    };
    on(btn, "pointerup", end); on(btn, "pointercancel", end); on(btn, "lostpointercapture", end);
    later(() => { k.stop(); btn.classList.remove("is-live", "is-held"); btn.style.removeProperty("--k"); btn.style.removeProperty("--sv"); });
  };

  /* ---------- ring: one focus ring that glides between keyboard focus targets ----------
     Only for keyboard focus (:focus-visible). It takes the target's corner radius and, while it is drawn,
     the target's own outline steps aside (.ak-ringed). Inside dialogs (which sit above everything), on
     elements that draw their own focus, with reduced motion, or without JS, the CSS outline does the job. */
  fx.ring = () => {
    if (core.reduce) return;
    const ring = document.createElement("div");
    ring.className = "ak-ring"; ring.setAttribute("aria-hidden", "true");
    body.append(ring);
    const OFF = 5; // outline-offset 3px + outline 2px
    let cur = null, from = null, base = null, drawn = null, mf = -1;
    // A control that is visually hidden (an accessible stand-in such as Home's chart range, clipped to nothing while
    // its handle shows the focus) gets no ring: a ring around a 1 px box is a stray mark beside the real thing.
    const tiny = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return true;
      let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
      for (let p = el; p && p !== body && p !== doc; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.clipPath && cs.clipPath !== "none" && /inset\(\s*50%/.test(cs.clipPath)) return true;
        if (cs.clip && /rect\(\s*0(px)?,?\s+0(px)?,?\s+0(px)?,?\s+0(px)?\s*\)/.test(cs.clip)) return true;
        if (p !== el && (cs.overflowX !== "visible" || cs.overflowY !== "visible")) {
          const q = p.getBoundingClientRect();
          x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom);
          if (x1 - x0 < 4 || y1 - y0 < 4) return true;
        }
      }
      return false;
    };
    const skip = (el) => !el || el === body || el === doc || !el.closest ||
      !!el.closest("dialog, [popover], [data-ak-still], .ak-rail, .ak-fn-slip, .ak-slip") ||
      (el.tabIndex < 0 && !el.matches("a[href], button, input, select, textarea, summary")) ||
      tiny(el);
    const box = (el) => {
      if (!el || !el.isConnected) return null;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return null;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") return null;
      const raw = cs.borderTopLeftRadius || "0";
      let rad = parseFloat(raw) || 0;
      if (/%/.test(raw)) rad = (Math.min(r.width, r.height) * rad) / 100;
      rad = Math.min(rad, Math.min(r.width, r.height) / 2);
      return { x: r.left - OFF, y: r.top - OFF, w: r.width + OFF * 2, h: r.height + OFF * 2, r: rad + OFF };
    };
    const paint = () => {
      if (!cur) return;
      if (mf !== core.frames || !base) { base = box(cur); mf = core.frames; }
      if (!base) { hide(); return; }
      const t = T.x, f = from || base;
      const v = { x: lerp(base.x, f.x, t), y: lerp(base.y, f.y, t), w: Math.max(4, lerp(base.w, f.w, t)), h: Math.max(4, lerp(base.h, f.h, t)), r: Math.max(0, lerp(base.r, f.r, t)) };
      drawn = v;
      ring.style.transform = `translate(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px)`;
      ring.style.width = v.w.toFixed(2) + "px"; ring.style.height = v.h.toFixed(2) + "px";
      ring.style.borderRadius = Math.min(v.r, v.w / 2, v.h / 2).toFixed(2) + "px";
    };
    const T = spring({ k: 300, c: 25, eps: 0.002, kind: "ring", name: "focus ring", onFrame: paint });
    // Whenever the shared loop moves anything (a pin gliding to its stop, a knob on its spring), the ring re-measures
    // its target after that frame, so it never stays behind where the target was.
    const track = () => { if (cur && mf !== core.frames) { mf = -1; paint(); } };
    afterFrame.add(track);
    const hide = () => {
      if (cur) cur.classList.remove("ak-ringed");
      cur = null; base = null; from = null; drawn = null;
      T.stop(); ring.classList.remove("on");
    };
    const show = (el) => {
      const b = box(el);
      if (!b) { hide(); return; }
      // From another target the ring glides; from nothing, it closes in from a little wider.
      const was = cur && drawn ? { ...drawn } : { x: b.x - 6, y: b.y - 6, w: b.w + 12, h: b.h + 12, r: b.r + 6 };
      if (cur && cur !== el) cur.classList.remove("ak-ringed");
      cur = el; el.classList.add("ak-ringed");
      from = was; base = b; mf = core.frames;
      ring.classList.add("on");
      T.set(1, true); T.set(0);
      // Targets often move as they take focus (the skip link slides in, a button springs): keep measuring for a moment.
      const until = performance.now() + 750;
      wake((dt, now) => { if (!cur) return false; mf = -1; paint(); return now < until; }, "focus ring · follow", "ring");
    };
    on(document, "focusin", (e) => {
      const el = e.target;
      let fv = false;
      try { fv = el.matches(":focus-visible"); } catch (err) {}
      if (!fv || skip(el)) { hide(); return; }
      show(el);
    });
    on(document, "focusout", (e) => { if (cur && !e.relatedTarget) setTimeout(() => { if (cur && document.activeElement !== cur) hide(); }, 0); });
    // Any pointer press means the keyboard isn't driving any more.
    on(document, "pointerdown", () => { if (cur) hide(); });
    const follow = () => { if (cur) { mf = -1; paint(); } };
    on(window, "scroll", follow, { capture: true });
    on(window, "resize", follow);
    on(document, "transitionend", (e) => { if (cur && e.target.contains && e.target.contains(cur)) follow(); });
    later(() => { afterFrame.delete(track); hide(); ring.remove(); });
  };

  /* ---------- rope: the footer cord ----------
     A short chain (verlet: positions, gravity, distance constraints that only pull, never push) with a bead
     at the end. Drag the bead down past the mark and let go, and the page springs back to the top; a click,
     Enter or Space does the same with a small tug. Only the cord itself takes the drag (touch-action: none
     on it alone), so scrolling the page is never caught. */
  let scroller = null;
  const toTop = (o = {}) => {
    const done = () => { if (o.focus) { const m = document.querySelector("main"); if (m) m.focus({ preventScroll: true }); } };
    if (scroller) { scroller.stop(); scroller = null; }
    if (core.reduce || scrollY < 2 || document.hidden) { scrollTo({ top: 0, behavior: "instant" }); done(); return; }
    const s = spring({ k: 30, c: 10.6, from: scrollY, eps: 0.4, kind: "rope", name: "rope · scroll to top", onFrame: (y, v) => {
      scrollTo({ top: Math.max(0, y), behavior: "instant" });
      if (v === 0 && scroller === s) { scroller = null; done(); }
    } });
    scroller = s;
    s.set(0);
  };
  fx.rope = () => {
    const btn = document.querySelector(".site-footer .ak-rope");
    const path = btn && btn.querySelector(".ak-rope-cord"), bead = btn && btn.querySelector(".ak-rope-bead");
    // Any wheel, touch or key from the visitor takes the scroll back from the spring.
    const interrupt = () => { if (scroller) { scroller.stop(); scroller = null; } };
    on(window, "wheel", interrupt); on(window, "touchstart", interrupt); on(window, "keydown", interrupt);
    later(interrupt);
    if (!btn || !path || !bead) return;
    const N = 9, AX = 22, L = 34, SEG = L / (N - 1), READY = 34, MAXP = 92, H = 1 / 120, G = 1900;
    const pts = Array.from({ length: N }, (_, i) => ({ x: AX, y: i * SEG, px: AX, py: i * SEG }));
    const end = pts[N - 1];
    const im = (i) => (i === 0 ? 0 : i === N - 1 ? (held ? 0 : 0.3) : 1); // the bead is heavier than the cord
    let held = null, acc = 0, quiet = 0, wasReady = false;
    const rest = () => pts.forEach((p, i) => { p.x = p.px = AX; p.y = p.py = i * SEG; });
    const straight = () => pts.forEach((p, i) => { const t = i / (N - 1); p.x = p.px = lerp(AX, end.x, t); p.y = p.py = lerp(0, end.y, t); });
    const draw = () => {
      let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
      for (let i = 1; i < N - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        d += ` Q${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x + b.x) / 2).toFixed(2)} ${((a.y + b.y) / 2).toFixed(2)}`;
      }
      d += ` L${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
      path.setAttribute("d", d);
      bead.style.translate = `${(end.x - AX).toFixed(2)}px ${(end.y - L).toFixed(2)}px`;
      const ready = !!held && end.y - L >= READY;
      btn.classList.toggle("is-ready", ready);
      if (ready !== wasReady) { wasReady = ready; if (ready && ptr.type !== "mouse" && navigator.vibrate) { try { navigator.vibrate(5); } catch (e) {} } }
    };
    const stepOnce = () => {
      for (let i = 1; i < N; i++) {
        const p = pts[i];
        if (i === N - 1 && held) { p.px = p.x; p.py = p.y; p.x = held.x; p.y = held.y; continue; }
        const vx = clamp((p.x - p.px) * 0.986, -7, 7), vy = clamp((p.y - p.py) * 0.986, -7, 7);
        p.px = p.x; p.py = p.y;
        p.x += vx; p.y += vy + G * H * H;
      }
      for (let it = 0; it < 10; it++) {
        for (let i = 0; i < N - 1; i++) {
          const a = pts[i], b = pts[i + 1], wa = im(i), wb = im(i + 1);
          if (!wa && !wb) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
          if (d <= SEG) continue; // a cord goes slack; it never pushes
          const f = (d - SEG) / d / (wa + wb);
          a.x += dx * f * wa; a.y += dy * f * wa;
          b.x -= dx * f * wb; b.y -= dy * f * wb;
        }
      }
      if (end.y < -12) end.y = -12; // it may flick up, but not off into the page
    };
    const tick = (dt) => {
      acc += dt;
      let n = 0;
      while (acc >= H && n < 10) { stepOnce(); acc -= H; n++; }
      if (n >= 10) acc = 0;
      draw();
      let e = 0;
      pts.forEach((p) => { e += Math.abs(p.x - p.px) + Math.abs(p.y - p.py); });
      quiet = !held && e < 0.03 && Math.abs(end.y - L) < 0.8 && Math.abs(end.x - AX) < 0.8 ? quiet + 1 : 0;
      if (quiet > 12) { rest(); draw(); return false; }
      return true;
    };
    const kick = () => {
      if (core.reduce) { if (held) { end.x = held.x; end.y = held.y; straight(); } else rest(); draw(); return; }
      quiet = 0; wake(tick, "rope · cord", "rope");
    };
    let down = null;
    on(btn, "pointerdown", (e) => {
      if (e.button !== 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      // Captured from the start, so a fast pull that leaves the cord in one move is still this cord's.
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    on(btn, "pointermove", (e) => {
      if (!down || e.pointerId !== down.id) {
        // A pointer passing over the cord sets it swinging a little.
        if (!down && e.pointerType === "mouse" && !core.reduce && Math.abs(ptr.vx) > 60) { end.px -= clamp(ptr.vx * 0.0035, -3, 3); kick(); }
        return;
      }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        down.moved = true; btn.classList.add("is-held");
      }
      // It gives freely at first, then resists; sideways it only sways.
      const py = dy > 0 ? MAXP * Math.tanh(dy / MAXP) : -10 * Math.tanh(-dy / 30);
      held = { x: AX + 24 * Math.tanh(dx / 60), y: L + py };
      kick();
    });
    const release = (e, cancelled) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const d = down; down = null;
      btn.classList.remove("is-held");
      if (!d.moved) return; // a press: the click handler does the rest
      swallowNextClick();
      const pulled = end.y - L >= READY;
      held = null;
      btn.classList.remove("is-ready"); wasReady = false;
      kick();
      if (pulled && !cancelled) toTop();
    };
    on(btn, "pointerup", (e) => release(e, false));
    on(btn, "pointercancel", (e) => release(e, true));
    on(btn, "lostpointercapture", (e) => release(e, false));
    on(btn, "click", (e) => {
      // A small tug on the cord, then up.
      if (!core.reduce) { end.py = end.y - 5; kick(); }
      toTop({ focus: e.detail === 0 });
    });
    rest(); draw();
    later(() => { sleep(tick); held = null; down = null; rest(); draw(); btn.classList.remove("is-held", "is-ready"); });
  };

  /* ---------- Time, said plainly ----------
     Shared by stamp and when. ago(date) → "3 days ago"; span(months) → "2 yr 2 mo". */
  const agoText = (d, now = Date.now()) => {
    const s = Math.max(0, (now - d.getTime()) / 1000);
    const units = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    for (const [n, u] of units) if (s >= n) { const v = Math.floor(s / n); return `${v} ${u}${v === 1 ? "" : "s"} ago`; }
    return "just now";
  };
  const fullDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const monthsText = (n) => {
    n = Math.max(0, Math.round(n));
    if (n < 1) return "under a month";
    const y = Math.floor(n / 12), m = n % 12;
    return [y ? `${y} yr` : "", m ? `${m} mo` : ""].filter(Boolean).join(" ");
  };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ---------- stamp: the footer says when the site last changed ----------
     A small chip after the copyright line. Before it is pressed it reads the page file's own date
     (document.lastModified, no request at all). Pressed, it asks GitHub for the latest commit (the same
     request and the same ten-minute session cache as the colophon's "Last change"), and opens a slip with
     the commit's message, when it landed and a link to it. The relative times stay current while the
     footer is on screen. Escape, the button again, or a press elsewhere closes the slip. */
  const COMMIT_KEY = "ak-commit";
  // A commit, from GitHub or from this visit's cache, is data: every field is checked and turned into a plain
  // string (or the whole thing is refused), and its link must be on github.com. The same shape the colophon keeps.
  const cleanCommit = (c) => {
    if (!c || typeof c !== "object") return null;
    const date = String(c.date || ""), at = +c.at;
    if (isNaN(Date.parse(date)) || !isFinite(at)) return null;
    const url = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/commit\/[0-9a-f]{7,40}$/i.test(String(c.url || "")) ? String(c.url) : `https://github.com/${AK.REPO}/commits`;
    return { sha: String(c.sha || "").replace(/[^0-9a-f]/gi, "").slice(0, 40), message: String(c.message || "").slice(0, 300), date, url, at };
  };
  let commitP = null;
  const latestCommit = () => {
    if (commitP) return commitP;
    commitP = (async () => {
      try {
        const hit = cleanCommit(JSON.parse(sessionStorage.getItem(COMMIT_KEY) || "null"));
        if (hit && Date.now() - hit.at < 600000) return hit;
      } catch (e) {}
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const t = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
      try {
        const r = await fetch(`https://api.github.com/repos/${AK.REPO}/commits?per_page=1`, { headers: { Accept: "application/vnd.github+json" }, signal: ctl ? ctl.signal : undefined });
        if (!r.ok) throw new Error(String(r.status));
        const arr = await r.json(), j = Array.isArray(arr) ? arr[0] : null;
        const c = cleanCommit(j && j.commit && {
          sha: j.sha, message: String(j.commit.message || "").split("\n")[0],
          date: (j.commit.committer || j.commit.author || {}).date, url: j.html_url, at: Date.now() });
        if (!c) throw new Error("unexpected answer");
        try { sessionStorage.setItem(COMMIT_KEY, JSON.stringify(c)); } catch (e) {}
        return c;
      } finally { clearTimeout(t); }
    })();
    commitP.catch(() => { commitP = null; });   // a failed ask can be asked again
    return commitP;
  };
  fx.stamp = () => {
    const wrap = document.querySelector(".site-footer .wrap");
    const line = wrap && wrap.querySelector(":scope > .mono");
    if (!line || !AK.REPO) return;
    const lm = new Date(document.lastModified);
    const fileDate = !isNaN(lm) && Date.now() - lm.getTime() > 5000 ? lm : null;   // no Last-Modified header → "now"
    let chip = wrap.querySelector(".ak-stamp");
    if (!chip) {
      chip = document.createElement("span");
      chip.className = "ak-stamp";
      chip.innerHTML = `<span class="ak-stamp-sep" aria-hidden="true">·</span><button type="button" class="ak-stamp-b" aria-expanded="false" aria-controls="ak-stamp-slip">` +
        `<i class="ak-stamp-dot" aria-hidden="true"></i><span class="ak-stamp-t"></span></button>`;
      line.append(chip);
    }
    let slip = document.getElementById("ak-stamp-slip");
    if (!slip) {
      slip = document.createElement("div");
      slip.id = "ak-stamp-slip"; slip.className = "ak-slip ak-stamp-slip"; slip.hidden = true;
      slip.setAttribute("role", "region"); slip.setAttribute("aria-label", "Latest change to this site");
      wrap.append(slip);
    }
    const b = chip.querySelector(".ak-stamp-b"), tEl = chip.querySelector(".ak-stamp-t");
    let commit = null, failed = false, open = false, timer = 0;
    const label = () => {
      // Two different facts, named for what they are: before GitHub answers, the date this page's own file was
      // saved; after, the site's latest commit.
      const d = commit ? new Date(commit.date) : fileDate;
      tEl.textContent = !d ? "latest change" : commit ? `last commit ${agoText(d)}` : `page saved ${agoText(d)}`;
      b.title = d ? `${commit ? "The site’s latest commit" : "This page’s file was saved"}: ${fullDate(d)}. Press for the latest change itself.` : "Press to see the latest change on GitHub.";
    };
    const fill = () => {
      if (commit) {
        const d = new Date(commit.date);
        slip.innerHTML = `<p class="ak-slip-k label">Latest change to the site</p><p class="ak-stamp-m"></p>` +
          `<p class="ak-stamp-meta mono"><span></span><span>${fullDate(d)}</span><span>${agoText(d)}</span></p>` +
          (fileDate ? `<p class="ak-slip-p">This page’s own file: ${fullDate(fileDate)}.</p>` : "") +
          `<p class="ak-slip-acts"><a class="ak-slip-b" data-gh target="_blank" rel="noopener noreferrer">Read it on GitHub <span aria-hidden="true">↗</span></a>` +
          `<a class="ak-slip-b" href="${root}colophon.html">How the site is made</a></p>`;
        // GitHub's words go in as text and its link as a property, never as markup.
        slip.querySelector(".ak-stamp-m").textContent = commit.message;
        slip.querySelector(".ak-stamp-meta span").textContent = String(commit.sha).slice(0, 7);
        slip.querySelector("[data-gh]").href = /^https:\/\/github\.com\//.test(commit.url) ? commit.url : `https://github.com/${AK.REPO}/commits`;
      } else if (failed) {
        slip.innerHTML = `<p class="ak-slip-k label">Latest change to the site</p><p class="ak-slip-p">GitHub didn’t answer just now.` +
          (fileDate ? ` This page’s own file was changed on ${fullDate(fileDate)}.` : "") + `</p>` +
          `<p class="ak-slip-acts"><a class="ak-slip-b" href="https://github.com/${AK.REPO}/commits" target="_blank" rel="noopener noreferrer">The full history <span aria-hidden="true">↗</span></a>` +
          `<button type="button" class="ak-slip-b" data-again>Ask again</button></p>`;
        const again = slip.querySelector("[data-again]");
        if (again) again.addEventListener("click", () => { failed = false; ask(true); }, { once: true });
      } else {
        slip.innerHTML = `<p class="ak-slip-k label">Latest change to the site</p><p class="ak-slip-p">Asking GitHub…</p>`;
      }
    };
    // Place the slip above the chip, inside the footer, never past either edge.
    const place = () => {
      const wr = wrap.getBoundingClientRect(), br = b.getBoundingClientRect();
      const w = slip.offsetWidth || 300, edge = Math.min(16, Math.max(0, (innerWidth - w) / 2));
      // Relative to the wrap, but kept at least `edge` px inside the viewport on both sides.
      slip.style.left = clamp(br.left - wr.left - 8, edge - wr.left, Math.max(edge - wr.left, innerWidth - edge - w - wr.left)) + "px";
      slip.style.bottom = (wr.bottom - br.top + 10) + "px";
    };
    const sp = spring({ k: 320, c: 24, eps: 0.002, kind: "stamp", name: "stamp · slip", onFrame: (x) => {
      slip.style.opacity = clamp(x).toFixed(3);
      slip.style.transform = `translateY(${((1 - x) * 6).toFixed(2)}px) scale(${(0.97 + 0.03 * x).toFixed(4)})`;
      if (x <= 0.001 && !open) slip.hidden = true;
    } });
    const ask = (refill) => {
      if (refill) fill();
      const g = gen;   // an answer that arrives after the layer restarted belongs to the old chip's closures: drop it
      latestCommit().then((c) => { if (g !== gen) return; commit = c; failed = false; label(); if (open) { fill(); place(); } },
        () => { if (g !== gen) return; failed = true; if (open) { fill(); place(); } });
    };
    const show = () => {
      open = true; b.setAttribute("aria-expanded", "true"); chip.classList.add("is-open");
      slip.hidden = false; fill(); place(); sp.set(1);
      if (!commit) ask(false);
    };
    const hide = (focus) => {
      if (!open) return;
      open = false; b.setAttribute("aria-expanded", "false"); chip.classList.remove("is-open");
      sp.set(0); if (core.reduce) slip.hidden = true;
      if (focus) b.focus({ preventScroll: true });
    };
    on(b, "click", () => (open ? hide(false) : show()));
    on(document, "keydown", (e) => { if (e.key === "Escape" && open) hide(slip.contains(document.activeElement) || document.activeElement === b); });
    on(document, "pointerdown", (e) => { if (open && !slip.contains(e.target) && !b.contains(e.target)) hide(false); });
    on(window, "resize", () => { if (open) place(); });
    // A press on the chip is a small spring nod of the dot, so it feels pressed even before GitHub answers.
    const dot = chip.querySelector(".ak-stamp-dot");
    const ds = spring({ k: 420, c: 14, from: 1, eps: 0.002, kind: "stamp", name: "stamp · dot", onFrame: (x) => { dot.style.scale = x.toFixed(3); } });
    on(b, "pointerdown", () => { ds.set(1, true); ds.kick(-9); ds.set(1); });
    // Keep "x minutes ago" true while the footer is in view; nothing runs while it isn't.
    const tick = () => { label(); if (open && commit) { const m = slip.querySelector(".ak-stamp-meta span:last-child"); if (m) m.textContent = agoText(new Date(commit.date)); } };
    seen(wrap, (v) => { clearInterval(timer); timer = 0; if (v) { tick(); timer = setInterval(tick, 30000); } });
    // If the colophon (or an earlier page this session) already asked GitHub, use its answer without asking again.
    try { const hit = cleanCommit(JSON.parse(sessionStorage.getItem(COMMIT_KEY) || "null")); if (hit && Date.now() - hit.at < 600000) commit = hit; } catch (e) {}
    label();
    later(() => { clearInterval(timer); sp.stop(); ds.stop(); open = false; slip.hidden = true; chip.classList.remove("is-open"); b.setAttribute("aria-expanded", "false"); });
  };

  /* ---------- when: dates answer "how long ago?" ----------
     Record entries carry their months (data-from / data-to, "YYYY-MM" or "present"); <time datetime> works too.
     A mouse over the date, or a tap on it, shows the span in plain words in the shared tip. The same facts are
     in each entry's own detail panel, so keyboards lose nothing; the tip only saves a trip. */
  fx.when = () => {
    const now = new Date(), NOWM = now.getFullYear() * 12 + now.getMonth();
    const mon = (s) => (!s ? null : s === "present" ? NOWM : /^\d{4}-\d{2}/.test(s) ? (+s.slice(0, 4)) * 12 + (+s.slice(5, 7)) - 1 : null);
    const mname = (m) => MONTHS[m % 12] + " " + Math.floor(m / 12);
    const read = (el) => {
      const li = el.closest("[data-from]");
      if (li) {
        const s = mon(li.dataset.from), e = mon(li.dataset.to || li.dataset.from);
        if (s == null || e == null) return null;
        const about = li.hasAttribute("data-approx") ? "about " : "";
        if (li.dataset.to === "present") return { v: `since ${mname(s)}`, m: `${about}${monthsText(NOWM - s + 1)} so far` };
        if (s === e) return { v: mname(s), m: NOWM - s < 1 ? "this month" : `${about}${monthsText(NOWM - s)} ago` };
        return { v: monthsText(e - s + 1), m: `${mname(s)} to ${mname(e)} · ended ${about}${monthsText(NOWM - e)} ago` };
      }
      const dt = el.getAttribute("datetime");
      const d = dt && new Date(dt);
      return d && !isNaN(d) ? { v: fullDate(d), m: agoText(d) } : null;
    };
    const els = [...document.querySelectorAll(".entry-date, time[datetime]")].filter((el) => !still(el) && read(el));
    let tapT = 0;
    els.forEach((el) => {
      el.classList.add("ak-when");
      const tipAt = () => { const r = el.getBoundingClientRect(), w = read(el); if (w) showTip(r.left + r.width / 2, r.top, w.v, w.m); };
      on(el, "pointerenter", (e) => { if (e.pointerType === "mouse") tipAt(); });
      on(el, "pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
      // A tap (not a scroll that started here) shows it for a moment.
      let down = null;
      on(el, "pointerdown", (e) => { if (e.pointerType !== "mouse") down = { x: e.clientX, y: e.clientY }; });
      on(el, "pointerup", (e) => {
        if (!down || e.pointerType === "mouse") return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8; down = null;
        if (moved) return;
        tipAt(); clearTimeout(tapT); tapT = setTimeout(hideTip, 2600);
      });
    });
    if (els.length) on(window, "scroll", () => { if (tapT) { clearTimeout(tapT); tapT = 0; hideTip(); } });
    later(() => { clearTimeout(tapT); els.forEach((el) => el.classList.remove("ak-when")); });
  };

  /* ---------- brand: the monogram nods when pressed ----------
     A small rotational spring on the AK mark (the CSS hover lean still applies; this adds to it). */
  fx.brand = () => {
    const mark = document.querySelector(".site-header .brand-mark");
    if (!mark || still(mark)) return;
    const s = spring({ k: 260, c: 9, eps: 0.05, kind: "brand", name: "brand · nod", onFrame: (x) => { mark.style.rotate = Math.abs(x) < 0.05 ? "" : x.toFixed(2) + "deg"; } });
    on(mark.closest(".brand") || mark, "pointerdown", (e) => { if (e.button === 0) s.kick(e.clientX < mark.getBoundingClientRect().left + 17 ? 260 : -260); });
    later(() => { s.stop(); mark.style.rotate = ""; });
  };

  /* ---------- Scroll position, kept across Back ----------
     Browsers restore the scroll position on Back, but this site adds its header, footer and figures after the
     HTML arrives, so the restored spot can land short. Each history entry remembers where it was left (in its
     own history.state, so two visits to the same page never share a spot) and, arriving by Back or Forward
     within a moment of loading, puts the reader back there. A link to an anchor, or a page already where it
     should be, is left alone. */
  const saveY = () => {
    try { history.replaceState(Object.assign({}, history.state, { akY: Math.round(scrollY) }), ""); } catch (e) {}
  };
  addEventListener("pagehide", saveY);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveY(); });
  let restored = false;
  const restoreY = () => {
    if (restored) return;
    restored = true;
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      if (!nav || nav.type !== "back_forward" || location.hash || performance.now() > 4000) return;
      const y = history.state && typeof history.state.akY === "number" ? history.state.akY : NaN;
      if (!(y > 0) || Math.abs(scrollY - y) < 48) return;
      const max = doc.scrollHeight - innerHeight;
      scrollTo({ top: Math.min(y, Math.max(0, max)), behavior: "instant" });
    } catch (e) {}
  };

  /* =========================================================
     Lifecycle
     ========================================================= */
  const ORDER = ["sect", "fn", "magnet", "tilt", "letters", "scrub", "rail", "cite", "flick", "sweep", "lost", "map", "meters", "nav", "toggle", "rope", "ring", "stamp", "when", "brand", "press", "touch"];
  let running = false, gen = 0;   // gen: which start this is, so a late promise from an earlier one does nothing
  const start = () => {
    if (running) return;
    running = true; gen++;
    doc.classList.add("ak-detail");
    core.ac = new AbortController();
    core.reduce = mqReduce.matches; core.fine = mqFine.matches;
    on(document, "pointermove", track);
    on(document, "pointerdown", track);
    on(document, "click", (e) => { if (performance.now() < swallowUntil) { e.preventDefault(); e.stopPropagation(); swallowUntil = 0; } }, { capture: true, passive: false });
    ORDER.forEach((k) => { try { fx[k](); } catch (e) { console.error("[detail] " + k, e); } });
    seenResume();   // a page script's watched elements, observed again after a restart
    restoreY();
  };
  const stop = () => {
    if (!running) return;
    running = false;
    doc.classList.remove("ak-detail");
    teardowns.splice(0).reverse().forEach((fn) => { try { fn(); } catch (e) {} });
    if (core.ac) core.ac.abort();
    moveSubs.clear();
    core.tasks.clear(); meta.clear(); stamps.length = 0; cancelAnimationFrame(raf); raf = 0;
    afterFrame.clear();
    seenDrop();   // this layer's own seen() callbacks go; each effect registers fresh ones when it starts again
    swallowUntil = 0;
    hideTip(); tip.remove();
  };
  const restart = () => { stop(); start(); };
  // A change in motion preference or pointer kind rebuilds the layer with the new rules.
  [mqReduce, mqFine].forEach((mq) => mq.addEventListener && mq.addEventListener("change", () => { if (running) restart(); }));
  addEventListener("pagehide", stop);
  addEventListener("pageshow", (e) => { if (e.persisted) start(); });

  const go = () => start();
  // Wait for the fonts: letter widths are measured in the real face.
  if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(go);
  else go();

  AK.detail = { core, spring, wake, sleep, ptr, seen: seenPage, stats: () => ({ frames: core.frames, awake: core.tasks.size }), live: liveView,
    toTop: (o) => toTop(o), register, touchables, showMe,
    // A page script that adds or reveals content later can ask for it to be picked up now (footnote numbers, the
    // touch count). It returns how many footnote numbers were newly enhanced. New numbers are also found on their own.
    refresh: (root) => { const n = fnRefresh(root); touchDirty(); return n; },
    enhanceFootnotes: (root) => fnRefresh(root) };
  // Anything a page registered before this layer arrived (AK.register queues it).
  if (Array.isArray(AK._touchQ)) AK._touchQ.splice(0).forEach(([el, label]) => register(el, label));
})();
