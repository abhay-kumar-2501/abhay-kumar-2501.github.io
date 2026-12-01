/* =========================================================
   Home — hero links, thesis scene, work mini-charts, off-the-clock strip,
   and (section 5) the tactile layer built on AK.detail.
   Series are illustrative (seeded, deterministic) except the sentiment
   work-card chart, which draws the study's real holdout curves
   (the instructor's daily results, from assets/data/sentiment.json).
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK) return;
  const { clamp, lerp, reduce } = AK;

  /* ---------- helpers ---------- */
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // Market-like walk: volatility clustering, a mid-course drawdown, upward drift. Normalised 0..1.
  const series = (n, seed, { drift = 30, dip = 9, dipAt = 0.55, noise = 0.6 } = {}) => {
    const r = rng(seed);
    const out = [];
    let v = 0, vol = 1;
    for (let i = 0; i < n; i++) {
      vol = clamp(vol * 0.93 + 0.07 * (0.5 + r() * 1.3) + (r() < 0.02 ? 0.5 : 0), 0.4, 1.8);
      v += gauss(r) * vol * noise;
      const k = i / (n - 1);
      out.push(v + drift * k - dip * Math.exp(-Math.pow((k - dipAt) / 0.08, 2)));
    }
    const lo = Math.min(...out), hi = Math.max(...out);
    return out.map((x) => (x - lo) / (hi - lo || 1));
  };
  const pathD = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(2) + " " + p[1].toFixed(2)).join(" ");

  /* =========================================================
     1. Hero — contact links come from the shared constants.
        The "Make the call" panel lives in assets/js/call.js.
     ========================================================= */
  const hero = document.querySelector(".hero");
  if (hero) {
    const set = (k, v) => hero.querySelectorAll(`[data-ak="${k}"]`).forEach((a) => (a.href = v));
    if (AK.RESUME) set("resume", AK.RESUME);
    if (AK.EMAIL) set("email", "mailto:" + AK.EMAIL);
    if (AK.LINKEDIN) set("linkedin", AK.LINKEDIN);
  }


  /* =========================================================
     2. The Thesis — belief, model, held-out reality.
     ========================================================= */
  const th = document.querySelector(".thesis");
  if (th) {
    const SPLIT = 560;
    const H1 = series(130, 102, { drift: 22, dip: 6, dipAt: 0.45 });
    const hist = H1.map((v, i) => [(SPLIT * i) / (H1.length - 1), 370 - v * 200]);
    const y0 = hist[hist.length - 1][1];
    const r2 = rng(99);
    const M = 90;
    const model = [], act = [];
    let w = 0;
    for (let i = 0; i < M; i++) {
      const k = i / (M - 1), x = SPLIT + (1000 - SPLIT) * k;
      model.push([x, y0 - Math.pow(k, 1.15) * (y0 - 60) + Math.sin(k * 9) * 3]);
      w += gauss(r2) * 6 + 0.35;
      w = clamp(w, -45, 70);
      act.push([x, y0 + w * smooth(0, 0.08, k)]);
    }
    act[0][1] = y0; model[0][1] = y0;

    const $ = (s) => th.querySelector(s);
    $(".th-hist").setAttribute("d", pathD(hist));
    $(".th-model").setAttribute("d", pathD(model));
    $(".th-act").setAttribute("d", pathD(act));
    $(".th-gap").setAttribute("d", pathD(model.concat(act.slice().reverse())) + " Z");
    const cH = $("#th-c-h rect"), cM = $("#th-c-m rect"), cA = $("#th-c-a rect");
    const split = $(".th-split"), gap = $(".th-gap"), mPath = $(".th-model");
    const tSplit = $(".th-tag-split"), tModel = $(".th-tag-model"), tAct = $(".th-tag-act");
    const dInk = $(".th-dot-ink"), dAcc = $(".th-dot-acc");
    const sts = [...th.querySelectorAll(".thesis-st")];
    const countN = $(".thesis-count-n");
    const ticks = [...th.querySelectorAll(".thesis-ticks i")];
    const cta = $(".thesis-cta");

    const pos = (el, p) => { el.style.left = p[0] / 10 + "%"; el.style.top = p[1] / 4 + "%"; };
    const at = (pts, x) => {
      const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
      const f = clamp((x - x0) / (x1 - x0)) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(f));
      return [x, lerp(pts[i][1], pts[i + 1][1], f - i)];
    };
    pos(tSplit, [SPLIT, 0]);
    pos(tModel, model[M - 1]);
    pos(tAct, act[M - 1]);

    th._s = { hist, model, act, SPLIT, h: 1, m: 1, a: 1, onUpdate: null };
    const update = (p) => {
      const h = lerp(0.62, 1, smooth(0, 0.3, p));   // opens ~35% drawn (of the full width) so the first screen is never empty
      const m = smooth(0.36, 0.62, p);
      const a = smooth(0.68, 0.92, p);
      th._s.h = h; th._s.m = m; th._s.a = a;
      cH.setAttribute("width", (SPLIT * h + 2).toFixed(1));
      cM.setAttribute("width", ((1000 - SPLIT) * m + 2 * (m > 0)).toFixed(1));
      cA.setAttribute("width", ((1000 - SPLIT) * a + 2 * (a > 0)).toFixed(1));
      split.style.opacity = smooth(0.3, 0.38, p);
      tSplit.style.opacity = smooth(0.3, 0.38, p);
      tModel.style.opacity = smooth(0.55, 0.62, p);
      tAct.style.opacity = smooth(0.86, 0.93, p);
      gap.style.opacity = smooth(0.8, 0.96, p);
      mPath.style.opacity = 1 - 0.45 * smooth(0.75, 0.95, p);

      // Ink dot rides the head of whichever ink line is drawing; accent dot the model.
      const inkHead = a > 0 ? at(act, SPLIT + (1000 - SPLIT) * a) : at(hist, SPLIT * h);
      pos(dInk, inkHead);
      dInk.style.opacity = 1;
      pos(dAcc, at(model, SPLIT + (1000 - SPLIT) * m));
      dAcc.style.opacity = m > 0.01 ? 1 : 0;

      // Statements.
      const k = p * 3.0;
      let cur = 0;
      sts.forEach((el, i) => {
        const enter = i === 0 ? 1 : smooth(i - 0.12, i + 0.12, k);
        const exit = i === sts.length - 1 ? 1 : 1 - smooth(i + 0.7, i + 0.92, k);
        const o = enter * exit;
        const y = (1 - enter) * 48 - (1 - exit) * 48;
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
        el.style.filter = o > 0.98 ? "none" : `blur(${((1 - o) * 8).toFixed(2)}px)`;
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        if (o > 0.5) cur = i;
      });
      countN.textContent = "0" + (cur + 1);
      th._cur = cur;   // the one answer to "which statement is showing": the counter and the ticks both read it
      ticks.forEach((t, i) => t.style.setProperty("--f", clamp(k - i).toFixed(3)));
      if (cta) cta.classList.toggle("is-on", p > 0.72);   // once statement III ("…even when it says I was wrong") has landed
      if (th._s.onUpdate) th._s.onUpdate();
    };

    // Phones: no pin (a full-screen sticky scene is too much of a small screen); the three statements stack over the finished chart.
    if (reduce || matchMedia("(max-width: 700px)").matches) {
      th.classList.add("is-static");
      update(1);
      ticks.forEach((t) => t.style.setProperty("--f", 1));
      countN.textContent = "03";
    } else {
      update(0);
      AK.onScene(th, (p) => update(p));
    }
  }

  /* =========================================================
     3. Work cards — mini-charts redraw on hover.
     ========================================================= */
  const SVGNS = "http://www.w3.org/2000/svg";
  const mk = (svg, d, cls) => {
    const p = document.createElementNS(SVGNS, "path");
    p.setAttribute("d", d); p.setAttribute("class", cls);
    if (svg._clip) p.setAttribute("clip-path", `url(#${svg._clip})`);
    svg.appendChild(p);
    return p;
  };
  let clipN = 0;
  const dot = (wrap, pt, cls) => {
    const i = document.createElement("i");
    i.className = "m-dot " + (cls || "");
    i.style.left = (pt[0] / 300) * 100 + "%"; i.style.top = (pt[1] / 120) * 100 + "%";
    wrap.appendChild(i);
  };

  document.querySelectorAll(".case").forEach((card) => {
    const svg = card.querySelector(".mini");
    const wrap = card.querySelector(".case-chart");
    if (!svg || !wrap) return;
    const kind = svg.dataset.kind;
    // Lines are revealed by a clip rect (dash tricks break under non-scaling strokes).
    const cp = document.createElementNS(SVGNS, "clipPath");
    const cid = "mc-clip-" + ++clipN;
    cp.setAttribute("id", cid);
    const cr = document.createElementNS(SVGNS, "rect");
    cr.setAttribute("x", "-4"); cr.setAttribute("y", "-10"); cr.setAttribute("height", "140"); cr.setAttribute("width", "308");
    cp.appendChild(cr); svg.appendChild(cp);
    svg._clip = cid;

    if (kind === "sentiment") {
      // Real holdout curves (Jan 2024 – Jan 2026): the instructor's daily results, one row per trading day.
      fetch((AK.root || "") + "assets/data/sentiment.json?v=2")
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d) => {
          const rows = d.holdout.rows, n = rows.length;
          const vals = rows.flatMap((r) => [r[1], r[2]]);
          const lo = Math.min(...vals), hi = Math.max(...vals);
          const sx = (i) => (300 * i) / (n - 1), sy = (v) => 110 - ((v - lo) / (hi - lo)) * 92;
          const bh = rows.map((r, i) => [sx(i), sy(r[1])]);
          const st = rows.map((r, i) => [sx(i), sy(r[2])]);
          const ln = document.createElementNS(SVGNS, "line");   // starting level: $1
          ln.setAttribute("x1", 0); ln.setAttribute("x2", 300); ln.setAttribute("y1", sy(1)); ln.setAttribute("y2", sy(1));
          ln.setAttribute("class", "m-split");
          svg.insertBefore(ln, svg.firstChild.nextSibling);
          mk(svg, pathD(bh), "m-ink");
          mk(svg, pathD(st), "m-acc");
          dot(wrap, bh[n - 1]); dot(wrap, st[n - 1], "acc");
          card._series = { kind: "sentiment", rows, bh, st };
          card.dispatchEvent(new CustomEvent("ak:series"));
          const lab = document.createElement("span");
          lab.className = "m-oos"; lab.style.left = "0%"; lab.textContent = "Holdout · 2024–26";
          wrap.appendChild(lab);
          svg.setAttribute("aria-label", "Holdout, Jan 2024 to Jan 2026: buy-and-hold rises to +47.09%; the sentiment strategy ends at −12.95%.");
        })
        .catch(() => {
          const lab = document.createElement("span");
          lab.className = "m-oos"; lab.style.left = "0%"; lab.textContent = "Holdout: −12.95% vs +47.09%";
          wrap.appendChild(lab);
        });
    } else if (kind === "agents") {
      const rounds = 20, sx = (j) => 6 + (288 * j) / (rounds - 1);
      const r4 = rng(31);
      const starts = [22, 48, 82, 104], target = 62;
      const cls = ["m-ink", "m-ink2", "m-ink3", "m-acc"], dcls = ["", "ink2", "ink3", "acc"];
      const perRound = [];   // perRound[agent][round] = y (svg units), for the read-out in section 5
      starts.forEach((s, a) => {
        const pts = [];
        let y = s;
        for (let j = 0; j < rounds; j++) {
          if (j) y = y + (target - y) * 0.22 + gauss(r4) * 4;
          const yy = clamp(y, 8, 114);
          if (j) pts.push([sx(j), pts[pts.length - 1][1]]); // step: price holds until the next round
          pts.push([sx(j), yy]);
        }
        mk(svg, pathD(pts), cls[a]);
        perRound.push(pts.filter((p, i) => i === 0 || i % 2 === 0).map((p) => p[1]));
        dot(wrap, pts[pts.length - 1], dcls[a]);
      });
      card._series = { kind: "agents", rounds, sx, perRound, dcls };
    }

    let anim = 0;
    const play = () => {
      if (reduce) return;
      card.classList.remove("play");
      void card.offsetWidth;
      card.classList.add("play");
      cancelAnimationFrame(anim);
      const t0 = performance.now();
      const step = (t) => {
        const k = clamp((t - t0) / 1300);
        cr.setAttribute("width", (308 * (1 - Math.pow(1 - k, 3))).toFixed(1));
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };
    card.addEventListener("ak:in", play);
    card.addEventListener("pointerenter", play);
    card.addEventListener("focus", play);
  });

  /* =========================================================
     4. Off the clock — a flight path draws, the plane flies it.
     ========================================================= */
  const off = document.querySelector(".off-strip");
  if (off) {
    const path = off.querySelector(".off-path"), plane = off.querySelector(".off-plane");
    let L = path.getTotalLength ? path.getTotalLength() : 0;
    // Re-filing draws a new route between the same two points, seeded by the flight number.
    off._refile = (n) => {
      if (n <= 1) path.setAttribute("d", "M36 98 C 96 4, 222 4, 284 84");
      else {
        const r = rng(7919 * n), c1 = [50 + r() * 110, -14 + r() * 74], c2 = [160 + r() * 110, -14 + r() * 80];
        path.setAttribute("d", `M36 98 C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, 284 84`);
      }
      L = path.getTotalLength ? path.getTotalLength() : 0;
      off._len = L;
    };
    const put = (k) => {
      off._k = k;
      if (!L) return;
      const a = path.getPointAtLength(L * k), b = path.getPointAtLength(Math.min(L, L * k + 1));
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      plane.setAttribute("transform", `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
      path.style.strokeDashoffset = (1 - k).toFixed(4);
      plane.style.opacity = k > 0.01 && k < 0.995 ? 1 : 0;
    };
    let anim = 0;
    const fly = () => {
      if (reduce || !L) { put(1); return; }
      cancelAnimationFrame(anim);
      const t0 = performance.now();
      const step = (t) => {
        const k = clamp((t - t0) / 2000);
        put(easeIO(k));
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };
    put(reduce ? 1 : 0);
    off.addEventListener("ak:in", fly);
    // A mouse steers the plane itself (section 5, "Off the clock"); touch and pen get the flight.
    off.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") fly(); });
    off._put = put; off._len = L; off._halt = () => cancelAnimationFrame(anim); off._fly = fly;
  }

  /* ---------- THON: open the official site in the live dialog ---------- */
  const THON = "https://thon.org/";
  const peekThon = (opener) => AK.openLive({ title: "Penn State THON", url: THON, openUrl: THON, note: "", opener });
  // Delegated, because the ticker track is duplicated via innerHTML (listeners would be lost).
  document.querySelectorAll(".ticker-track").forEach((tr) => tr.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest(".ticker-thon");
    if (!a || !AK.openLive) return;
    e.preventDefault();
    peekThon(a);
  }));
  const thonFig = document.querySelector('[data-prov-href="record.html#r-thon"]');
  const figC = thonFig && thonFig.closest(".fig") && thonFig.closest(".fig").querySelector(".fig-c");
  if (figC && AK.openLive) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "fig-try"; b.dataset.noCurtain = "";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Peek at the THON website");
    b.innerHTML = `Peek THON <span aria-hidden="true">↗</span>`;
    b.addEventListener("click", () => peekThon(b));
    figC.after(b);
  }

  /* =========================================================
     5. The tactile layer for Home
        Everything here is built on AK.detail (assets/js/detail.js): its springs run on the one shared
        loop, its pointer tracker tells mouse from touch, and its live reduced-motion switch decides
        whether anything moves. detail.js arrives a moment after this file, so the layer waits for it
        (and falls back to AK.spring if it never comes). Listeners hang off one AbortController that
        is released on pagehide and rebuilt when the page returns from the back/forward cache.

          copy     "Copy" pills next to the email links; the address is never printed on the page
          here     a local-time chip for University Park, with a converter from the visitor's clock
          read     the two case charts read out their values under a hairline (mouse, drag, arrows)
          glyphs   each tool in "Built to find out" has a small live glyph that follows the pointer
          measure  each figure in § 05 can be counted out tick by tick (a real slider for keyboards)
          plane    on "Off the clock" a mouse steers the plane along its route, with a flight level
          thread   a hairline in the margin links the sections and fills as you read; section rules draw in
          ticks    the thesis progress ticks are buttons that jump to each statement
          ask      each open question gets its own "Tell me what you think" email, with a subject line
     ========================================================= */
  const MINUS = "−";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const sgn = (v, d = 1) => (v > 0.0005 ? "+" : v < -0.0005 ? MINUS : "") + Math.abs(v).toFixed(d);
  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; };
  const sv = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  };

  // A stand-in with the same shape as AK.detail, used only if detail.js fails to load.
  const shim = {
    core: { get reduce() { return reduce; } },
    ptr: { type: "mouse" },
    wake: null,
    spring: (o = {}) => {
      const s = { x: o.from || 0, v: 0, target: o.from || 0 };
      const sp = AK.spring((x, v) => { s.x = x; s.v = v; (o.onFrame || (() => {}))(x, v); },
        { stiffness: o.k || 210, damping: o.c || 24, from: o.from || 0, precision: o.eps || 0.01 });
      s.set = (t, snap) => { s.target = t; sp.set(t, snap); return s; };
      s.jump = (x) => { sp.set(x, true); return s; };
      s.stop = () => s;
      return s;
    },
  };
  const withDetail = (fn) => {
    if (AK.detail) { fn(AK.detail); return; }
    let n = 0;
    const t = setInterval(() => { if (AK.detail || ++n > 80) { clearInterval(t); fn(AK.detail || null); } }, 60);
  };

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.append(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  };

  withDetail((D0) => {
    const D = D0 || shim;
    const R = () => !!(D.core && D.core.reduce);
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    let ac = null;
    const cleanups = [];
    const on = (t, type, fn, opt = {}) => t.addEventListener(type, fn, { passive: true, ...opt, signal: ac.signal });
    const later = (fn) => cleanups.push(fn);
    const watch = (target, fn, opt) => {
      if (!("IntersectionObserver" in window)) { fn(true); return; }
      const io = new IntersectionObserver((ens) => ens.forEach((en) => fn(en.isIntersecting, en)), opt);
      io.observe(target);
      later(() => io.disconnect());
    };
    // A frame task: on the shared loop when detail.js is here, on plain rAF otherwise.
    const run = (task) => {
      if (D.wake) { D.wake(task); return () => D.sleep(task); }
      let id = 0, last = performance.now();
      const f = (now) => { const dt = Math.min(0.064, (now - last) / 1000); last = now; if (task(dt, now)) id = requestAnimationFrame(f); };
      id = requestAnimationFrame(f);
      return () => cancelAnimationFrame(id);
    };

    // One polite live region for confirmations that are otherwise only seen.
    let sayEl = document.querySelector(".home-say"), sayT = 0;
    if (!sayEl) { sayEl = el("p", "sr-only home-say", document.body); sayEl.setAttribute("aria-live", "polite"); }
    const say = (msg) => { sayEl.textContent = ""; clearTimeout(sayT); sayT = setTimeout(() => { sayEl.textContent = msg; }, 40); };

    const mods = {};

    /* ---------- copy: the email, without printing it ---------- */
    mods.copy = () => {
      if (!AK.EMAIL) return;
      document.querySelectorAll(".copy-mail").forEach((b) => {
        let t = 0;
        on(b, "click", async () => {
          const ok = await copyText(AK.EMAIL);
          b.classList.remove("is-done", "is-fail");
          void b.offsetWidth;   // restart the stamp if it is pressed twice
          b.classList.add(ok ? "is-done" : "is-fail");
          say(ok ? "Email address copied." : "Couldn’t copy here. The Email link opens your mail app instead.");
          clearTimeout(t);
          t = setTimeout(() => b.classList.remove("is-done", "is-fail"), ok ? 2600 : 1800);
        });
        later(() => { clearTimeout(t); b.classList.remove("is-done", "is-fail"); });
      });
    };

    /* ---------- here: the time in University Park, and in yours ---------- */
    mods.here = () => {
      const box = document.querySelector(".hero-here");
      if (!box) return;
      const chip = box.querySelector(".here-chip"), slip = box.querySelector(".here-slip");
      const nowEl = box.querySelector(".here-now"), more = box.querySelector(".here-more");
      const hands = { h: box.querySelector(".here-h"), m: box.querySelector(".here-m"), s: box.querySelector(".here-s") };
      const line = box.querySelector(".here-line"), range = box.querySelector(".here-range"), out = box.querySelector(".here-out"), night = box.querySelector(".here-night");
      let fmt;
      try {
        fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", weekday: "long", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
      } catch (e) { box.hidden = true; return; }
      const wall = (d) => {
        const o = {};
        fmt.formatToParts(d).forEach((p) => { o[p.type] = p.value; });
        return { h: +o.hour % 24, m: +o.minute, s: +o.second, wd: o.weekday, y: +o.year, mo: +o.month, d: +o.day };
      };
      // Minutes University Park is ahead of UTC at instant d (−300 in winter, −240 in summer).
      const nyOff = (d) => { const w = wall(d); return Math.round((Date.UTC(w.y, w.mo - 1, w.d, w.h, w.m, w.s) - Math.floor(d.getTime() / 1000) * 1000) / 60000); };
      const hm = (h, m) => `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
      const part = (h) => (h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 23 ? "evening" : "night");
      const asleep = (h) => h >= 23 || h < 7;
      const span = (mins) => { const a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60; return (h ? h + " h" : "") + (h && m ? " " : "") + (m ? m + " min" : ""); };
      const rot = (p, deg) => p && p.setAttribute("transform", `rotate(${deg.toFixed(2)} 10 10)`);

      let open = false, tick = 0, vis = true, touched = false;
      const paint = () => {
        const d = new Date(), w = wall(d);
        const txt = hm(w.h, w.m);
        if (nowEl.textContent !== txt) nowEl.textContent = txt;
        rot(hands.h, ((w.h % 12) + w.m / 60) * 30);
        rot(hands.m, (w.m + w.s / 60) * 6);
        rot(hands.s, w.s * 6);
        box.dataset.part = part(w.h);
        if (open) {
          const gap = -d.getTimezoneOffset() - nyOff(d);
          line.textContent = `It’s ${txt} on a ${w.wd} ${part(w.h)} here. ` +
            (gap ? `You’re ${span(gap)} ${gap > 0 ? "ahead of" : "behind"} me.` : "We’re on the same clock.");
        }
      };
      const loop = () => { clearInterval(tick); tick = 0; if (vis && !document.hidden) tick = setInterval(paint, R() ? 15000 : 1000); };

      // The converter: a quarter-hour of the visitor's day → the same instant in University Park.
      const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
      const convert = () => {
        const q = +range.value, base = midnight();
        const d = new Date(base.getTime() + q * 15 * 60000);
        const w = wall(d), yours = hm(d.getHours(), d.getMinutes());
        const dayDiff = Math.round((Date.UTC(w.y, w.mo - 1, w.d) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
        const when = dayDiff > 0 ? " the next day" : dayDiff < 0 ? " the day before" : "";
        const there = hm(w.h, w.m);
        out.innerHTML = "";
        el("b", "figure", out).textContent = yours;
        out.append(" for you is ");
        el("b", "figure", out).textContent = there;
        out.append(`${when} in University Park: ${asleep(w.h) ? "night here, so a reply will likely come in the morning." : part(w.h) + " here."}`);
        out.classList.toggle("is-night", asleep(w.h));
        range.setAttribute("aria-valuetext", `${yours} for you is ${there}${when} in University Park`);
      };
      // Shade the visitor's day where it is night in University Park.
      const shade = () => {
        const base = midnight().getTime(), stops = [];
        let prev = null;
        for (let q = 0; q <= 96; q++) {
          const n = asleep(wall(new Date(base + Math.min(q, 95.99) * 15 * 60000)).h);
          if (n !== prev) { const at = ((q / 96) * 100).toFixed(2) + "%"; if (prev !== null) stops.push(`${prev ? "var(--n)" : "transparent"} ${at}`); stops.push(`${n ? "var(--n)" : "transparent"} ${at}`); prev = n; }
        }
        stops.push(`${prev ? "var(--n)" : "transparent"} 100%`);
        night.style.background = `linear-gradient(90deg, ${stops.join(", ")})`;
      };

      let hideT = 0;
      const setOpen = (o, focusBack) => {
        if (o === open) return;
        open = o;
        chip.setAttribute("aria-expanded", String(o));
        if (more) more.textContent = o ? "Close ↑" : "Compare ↓";
        clearTimeout(hideT);
        if (o) {
          slip.hidden = false;
          if (!touched) { const d = new Date(); range.value = String(Math.min(95, d.getHours() * 4 + Math.round(d.getMinutes() / 15))); }
          shade(); convert(); paint();
          // Open upward when there's no room below and there is above.
          slip.classList.remove("is-up");
          const cr = chip.getBoundingClientRect(), sh = slip.offsetHeight, hh = parseFloat(AK.css("--header-h")) || 64;
          if (cr.bottom + 8 + sh > innerHeight - 8 && cr.top - 8 - sh > hh) slip.classList.add("is-up");
          requestAnimationFrame(() => slip.classList.add("is-open"));
        } else {
          slip.classList.remove("is-open");
          hideT = setTimeout(() => { if (!open) slip.hidden = true; }, R() ? 0 : 220);
          if (focusBack) chip.focus({ preventScroll: true });
        }
      };
      on(chip, "click", () => setOpen(!open));
      on(range, "input", () => { touched = true; convert(); });
      on(document, "pointerdown", (e) => { if (open && !box.contains(e.target)) setOpen(false); });
      on(document, "keydown", (e) => { if (open && e.key === "Escape") setOpen(false, true); });
      on(document, "visibilitychange", () => { if (!document.hidden) paint(); loop(); });
      watch(box, (v) => { vis = v; loop(); });
      paint(); loop();
      later(() => { clearInterval(tick); clearTimeout(hideT); open = false; slip.classList.remove("is-open"); slip.hidden = true; chip.setAttribute("aria-expanded", "false"); if (more) more.textContent = "Compare ↓"; });
    };

    /* ---------- read: the case charts read out what is under the hairline ---------- */
    mods.read = () => {
      document.querySelectorAll(".case").forEach((card) => {
        const wrap = card.querySelector(".case-chart");
        if (!wrap) return;
        let read = wrap.querySelector(".mc-read");
        if (!read) { read = el("span", "mc-read", wrap); read.setAttribute("aria-hidden", "true"); }
        const dots = [...wrap.querySelectorAll(".mc-rdot")];
        let k = -1, hideT = 0, swallow = 0;
        const S = () => card._series;
        const toK = (fx) => { const s = S(); return s && s.kind === "agents" ? clamp((fx * 300 - 6) / 288) : clamp(fx); };
        const show = (kk) => {
          const s = S();
          if (!s) return;
          if (!dots.length) {
            const cls = s.kind === "sentiment" ? ["", "acc"] : s.dcls;
            cls.forEach((c) => { const d = el("i", "mc-rdot " + c, wrap); d.setAttribute("aria-hidden", "true"); dots.push(d); });
          }
          k = clamp(kk);
          let x, ys;
          read.textContent = "";
          if (s.kind === "sentiment") {
            // The last pixel or so of the chart is the last day: it snaps there, so the edge always reads the result.
            const n = s.rows.length, i = k >= 0.99 ? n - 1 : Math.round(k * (n - 1)), r = s.rows[i];
            const yr = Math.floor(r[0]), mo = Math.min(11, Math.floor((r[0] - yr) * 12));
            x = s.bh[i][0]; ys = [s.bh[i][1], s.st[i][1]];
            el("b", "", read).textContent = `${MON[mo]} ${yr}`;
            // The last day is the reported result (+47.09% / −12.95%, which the daily data ends on): two decimals there.
            const dp = i === n - 1 ? 2 : 1;
            const a = el("span", "", read); a.append("Buy & hold "); el("em", "", a).textContent = sgn((r[1] - 1) * 100, dp) + "%";
            const b = el("span", "acc", read); b.append("Strategy "); el("em", "", b).textContent = sgn((r[2] - 1) * 100, dp) + "%";
          } else {
            const j = Math.round(k * (s.rounds - 1));
            const spread = (jj) => { const v = s.perRound.map((ag) => ag[jj]); return Math.max(...v) - Math.min(...v); };
            x = s.sx(j); ys = s.perRound.map((ag) => ag[j]);
            el("b", "", read).textContent = `Round ${j + 1} of ${s.rounds}`;
            const a = el("span", "", read); a.append("Spread "); el("em", "", a).textContent = String(Math.round(spread(j)));
            const b = el("span", "dim", read); b.append("round 1: "); el("em", "", b).textContent = String(Math.round(spread(0)));
          }
          const xp = x / 300;
          wrap.style.setProperty("--x", (xp * 100).toFixed(2) + "%");
          dots.forEach((d, i) => { d.style.left = (xp * 100).toFixed(2) + "%"; d.style.top = ((ys[i] / 120) * 100).toFixed(2) + "%"; });
          const w = wrap.clientWidth, rw = read.offsetWidth;
          read.style.left = clamp(xp * w - rw / 2, 0, Math.max(0, w - rw)).toFixed(1) + "px";
          card.classList.add("is-reading");
        };
        const hide = () => { card.classList.remove("is-reading"); k = -1; };
        const fx = (e) => { const r = wrap.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
        on(wrap, "pointermove", (e) => { if (e.pointerType === "mouse") { clearTimeout(hideT); show(toK(fx(e))); } });
        on(wrap, "pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
        // Touch and pen: a sideways drag reads the chart; a vertical one is left to the page.
        let down = null, dragging = false;
        on(wrap, "pointerdown", (e) => { if (e.pointerType !== "mouse") { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragging = false; } });
        on(wrap, "pointermove", (e) => {
          if (!down || e.pointerId !== down.id) return;
          const dx = e.clientX - down.x, dy = e.clientY - down.y;
          if (!dragging) {
            if (Math.hypot(dx, dy) < 8) return;
            if (Math.abs(dy) > Math.abs(dx)) { down = null; return; }
            dragging = true;
            try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
          }
          clearTimeout(hideT);
          show(toK(fx(e)));
        });
        const up = () => {
          if (!down) return;
          if (dragging) { swallow = performance.now() + 450; clearTimeout(hideT); hideT = setTimeout(hide, 1600); }
          down = null; dragging = false;
        };
        on(wrap, "pointerup", up); on(wrap, "pointercancel", up); on(wrap, "lostpointercapture", up);
        on(card, "click", (e) => { if (performance.now() < swallow) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
        // Keyboard: with the card focused, the arrow keys walk the chart.
        on(card, "keydown", (e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          const s = S();
          if (!s) return;
          e.preventDefault();
          const step = s.kind === "agents" ? 1 / (s.rounds - 1) : 1 / 24;
          show(k < 0 ? 1 : clamp(k + (e.key === "ArrowLeft" ? -step : step)));
        }, { passive: false });
        on(card, "blur", hide);
        later(() => { clearTimeout(hideT); hide(); });
      });
    };

    /* ---------- glyphs: a small live sketch of each tool ---------- */
    const GLYPHS = {
      // Businesses on a map: the pointer sweeps a region and a pin drops on the closest town.
      meridian: { rest: 0.58, build(svg) {
        const dots = [];
        for (let c = 0; c < 14; c++) for (let r = 0; r < 3; r++) {
          const x = 5 + c * 8.2, y = 12 + r * 8 + (c % 2) * 2.4 - (c % 5 === 0 ? 2 : 0);
          dots.push([x, y, sv("circle", { cx: x, cy: y, r: 1.2, class: "gl-dot" }, svg)]);
        }
        const pin = sv("path", { class: "gl-pin", d: "M0 0c-2.4-3.2-3.4-4.6-3.4-6.2a3.4 3.4 0 0 1 6.8 0c0 1.6-1 3-3.4 6.2z" }, svg);
        return (t) => {
          const px = 5 + clamp(t) * 107;
          let best = dots[0], bd = 1e9;
          dots.forEach((d) => {
            const dd = Math.abs(d[0] - px) + Math.abs(d[1] - 20) * 0.5, s = Math.exp(-(dd * dd) / 160);
            d[2].setAttribute("r", (1.1 + s * 1.9).toFixed(2));
            d[2].classList.toggle("is-hot", s > 0.55);
            if (dd < bd) { bd = dd; best = d; }
          });
          pin.setAttribute("transform", `translate(${best[0].toFixed(1)} ${(best[1] - 2.4).toFixed(1)})`);
        };
      } },
      // What a company says against what its numbers show; the gap between them is measured where you point.
      veritas: { rest: 0.82, build(svg) {
        const N = 30, W = (i) => 28 - 18 * (i / N), Nn = (i) => W(i) + 13 * smooth(0.3, 1, i / N) + Math.sin(i * 1.3) * 0.6;
        const X = (i) => 4 + (112 * i) / N;
        const pw = [], pn = [];
        for (let i = 0; i <= N; i++) { pw.push([X(i), W(i)]); pn.push([X(i), Nn(i)]); }
        sv("path", { class: "gl-soft", d: pathD(pw) }, svg);
        sv("path", { class: "gl-ink", d: pathD(pn) }, svg);
        const bar = sv("line", { class: "gl-acc" }, svg);
        const a = sv("circle", { class: "gl-dot-acc", r: 1.6 }, svg), b = sv("circle", { class: "gl-dot-acc", r: 1.6 }, svg);
        const lab = sv("text", { class: "gl-t", y: 8 }, svg);
        return (t) => {
          const f = clamp(t) * N, x = 4 + clamp(t) * 112, yw = W(f), yn = Nn(f);
          bar.setAttribute("x1", x); bar.setAttribute("x2", x); bar.setAttribute("y1", yw); bar.setAttribute("y2", yn);
          a.setAttribute("cx", x); a.setAttribute("cy", yw); b.setAttribute("cx", x); b.setAttribute("cy", yn);
          // Label on the open side of the bar, so it never leaves the glyph.
          lab.setAttribute("x", (x > 60 ? x - 3 : x + 3).toFixed(1));
          lab.setAttribute("text-anchor", x > 60 ? "end" : "start");
          lab.textContent = yn - yw < 1.2 ? "in step" : yn - yw < 5 ? "drifting" : "don’t line up";
        };
      } },
      // A $32M first pass shrinks to the $6–13M that holds up.
      tieout: { rest: 1, build(svg) {
        sv("rect", { class: "gl-frame", x: 4, y: 14, width: 112, height: 9, rx: 1.5 }, svg);
        const bar = sv("rect", { class: "gl-fill", x: 4, y: 14, height: 9, rx: 1.5 }, svg);
        const band = sv("rect", { class: "gl-band", x: 4 + (112 * 6) / 32, y: 12, width: (112 * 7) / 32, height: 13, rx: 1 }, svg);
        const lab = sv("text", { class: "gl-t", x: 4, y: 8 }, svg);
        return (t) => {
          const k = clamp(t), w = lerp(112, (112 * 13) / 32, smooth(0, 1, k));
          bar.setAttribute("width", w.toFixed(2));
          band.style.opacity = smooth(0.55, 1, k).toFixed(3);
          lab.textContent = k < 0.5 ? `first pass $${Math.round(lerp(32, 13, k * 2))}M` : k < 0.98 ? `holds up: $6–${Math.round(lerp(32, 13, Math.min(1, k * 1.02)))}M` : "holds up: $6–13M";
        };
      } },
      // A fund dollar as 100 cents; the 16 in the six AI builders are counted in as you sweep.
      lookthrough: { rest: 1, build(svg) {
        const cells = [];
        for (let i = 0; i < 100; i++) {
          const c = Math.floor(i / 5), r = i % 5;
          cells.push(sv("rect", { class: "gl-cell" + (i < 16 ? " is-ai" : ""), x: 4 + c * 4.6, y: 9 + r * 4.6, width: 3.4, height: 3.4, rx: 0.6 }, svg));
        }
        const lab = sv("text", { class: "gl-t", x: 98, y: 21 }, svg);
        return (t) => {
          const n = Math.round(clamp(t) * 100);
          cells.forEach((c, i) => c.classList.toggle("is-on", i < n));
          lab.textContent = `${Math.min(16, n)}¢`;
        };
      } },
      // Two hole cards and the chance to win; the advice changes as the chance does.
      riverbank: { rest: 0.62, build(svg) {
        [[4, "A"], [17, "K"]].forEach(([x, v]) => {
          sv("rect", { class: "gl-card", x, y: 6, width: 11, height: 16, rx: 1.6 }, svg);
          const tx = sv("text", { class: "gl-t gl-card-t", x: x + 5.5, y: 17, "text-anchor": "middle" }, svg); tx.textContent = v;
        });
        sv("rect", { class: "gl-frame", x: 36, y: 15, width: 80, height: 5, rx: 2.5 }, svg);
        const fill = sv("rect", { class: "gl-fill-acc", x: 36, y: 15, height: 5, rx: 2.5 }, svg);
        const lab = sv("text", { class: "gl-t", x: 36, y: 10 }, svg);
        return (t) => {
          const k = clamp(t);
          fill.setAttribute("width", Math.max(5, 80 * k).toFixed(2));
          lab.textContent = `${Math.round(k * 100)}% to win · ${k < 0.3 ? "fold" : k < 0.55 ? "call" : "raise"}`;
        };
      } },
      // An attitude indicator: the pointer banks the aircraft.
      flight: { rest: 0.5, build(svg) {
        const id = "gl-ai-" + Math.random().toString(36).slice(2, 7);
        const cp = sv("clipPath", { id }, svg); sv("circle", { cx: 17, cy: 17, r: 12.5 }, cp);
        const g = sv("g", { "clip-path": `url(#${id})` }, svg);
        const horizon = sv("g", {}, g);
        sv("rect", { class: "gl-sky", x: -10, y: -30, width: 54, height: 47 }, horizon);
        sv("rect", { class: "gl-ground", x: -10, y: 17, width: 54, height: 47 }, horizon);
        sv("line", { class: "gl-ink", x1: -10, x2: 44, y1: 17, y2: 17 }, horizon);
        sv("circle", { class: "gl-frame", cx: 17, cy: 17, r: 12.5 }, svg);
        sv("path", { class: "gl-plane", d: "M8 17h6l3 3 3-3h6" }, svg);
        const lab = sv("text", { class: "gl-t", x: 36, y: 20 }, svg);
        return (t) => {
          const bank = (clamp(t) - 0.5) * 60, pitch = (clamp(t) - 0.5) * 5;
          horizon.setAttribute("transform", `rotate(${(-bank).toFixed(2)} 17 17) translate(0 ${pitch.toFixed(2)})`);
          const b = Math.round(Math.abs(bank));
          lab.textContent = b < 2 ? "wings level" : `bank ${b}° ${bank < 0 ? "left" : "right"}`;
        };
      } },
    };
    mods.glyphs = () => {
      document.querySelectorAll(".ship-item").forEach((item) => {
        const slot = item.querySelector(".ship-glyph");
        const G = slot && GLYPHS[slot.dataset.glyph];
        if (!G) return;
        const name = ((item.querySelector(".ship-name") || {}).textContent || "the tool").trim();
        if (!slot._draw) {
          const svg = sv("svg", { viewBox: "0 0 120 34", preserveAspectRatio: "xMinYMid meet", focusable: "false", "aria-hidden": "true" }, slot);
          slot._draw = G.build(svg);
          // The toy sits outside the links: pressing or dragging it plays with it, and only the name and
          // "Try it here" open the tool. A play dot beside it runs the sketch end to end.
          const row = el("div", "ship-toy");
          slot.before(row); row.append(slot);
          const pb = el("button", "gl-play", row);
          pb.type = "button"; pb.innerHTML = "<i></i>";
          pb.setAttribute("aria-label", `Play the ${name} sketch`);
          slot.tabIndex = 0;
          slot.setAttribute("role", "slider");
          slot.setAttribute("aria-label", `${name}, a small sketch of what it does. Arrow keys move it; Enter plays it.`);
          slot.setAttribute("aria-valuemin", "0"); slot.setAttribute("aria-valuemax", "100");
        }
        const draw = slot._draw, pb = item.querySelector(".gl-play"), lab = () => slot.querySelector(".gl-t");
        const sp = D.spring({ k: 150, c: 17, from: G.rest, eps: 0.0015, onFrame: (t) => draw(t) });
        let val = G.rest;
        const go = (t, snap) => {
          val = clamp(t);
          sp.set(val, snap || R());
          const l = lab();
          slot.setAttribute("aria-valuenow", String(Math.round(val * 100)));
          // The label is drawn on the next spring frame; read it once it has caught up.
          setTimeout(() => { const ll = lab(); slot.setAttribute("aria-valuetext", ll && ll.textContent ? ll.textContent : `${Math.round(val * 100)}%`); }, R() ? 0 : 260);
          return l;
        };
        draw(G.rest);
        slot.setAttribute("aria-valuenow", String(Math.round(G.rest * 100)));
        { const l0 = lab(); slot.setAttribute("aria-valuetext", l0 && l0.textContent ? l0.textContent : `${Math.round(G.rest * 100)}%`); }
        let shown = false, stopPlay = null, restT = 0;
        const halt = () => { if (stopPlay) { stopPlay(); stopPlay = null; } pb.classList.remove("is-playing"); };
        const intro = () => {
          if (R()) { sp.set(G.rest, true); return; }
          sp.set(0, true); sp.set(G.rest);
          slot.classList.remove("is-intro"); void slot.offsetWidth; slot.classList.add("is-intro");
        };
        // The play dot: sweep the whole sketch, then settle back where it rests.
        const play = () => {
          halt();
          if (R()) { go(1, true); clearTimeout(restT); restT = setTimeout(() => go(G.rest, true), 1400); return; }
          pb.classList.add("is-playing");
          let t0 = 0;
          sp.set(0, true);
          stopPlay = run((dt, now) => {
            if (!t0) t0 = now;
            const k = clamp((now - t0) / 2200);
            const t = k < 0.7 ? easeIO(k / 0.7) : lerp(1, G.rest, smooth(0.7, 1, k));
            sp.set(t, true); val = t;
            if (k >= 1) { stopPlay = null; pb.classList.remove("is-playing"); go(G.rest, true); return false; }
            return true;
          });
        };
        on(pb, "click", play);
        const fx = (e) => { const r = slot.getBoundingClientRect(); return clamp((e.clientX - r.left) / Math.max(1, r.width)); };
        // A mouse anywhere over the tool's column steers the sketch, as before.
        on(item, "pointermove", (e) => {
          if (e.pointerType !== "mouse" || held) return;
          halt(); clearTimeout(restT);
          sp.set(fx(e));
        });
        on(item, "pointerleave", (e) => { if (e.pointerType === "mouse" && !held) sp.set(G.rest); });
        // On the sketch itself: a press sets it, a sideways drag scrubs it (vertical drags still scroll the page).
        let held = false, down = null;
        on(slot, "pointerdown", (e) => {
          if (e.button > 0) return;
          halt(); clearTimeout(restT);
          down = { x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
          if (e.pointerType === "mouse") { held = true; slot.classList.add("is-held"); try { slot.setPointerCapture(e.pointerId); } catch (err) {} go(fx(e)); }
        });
        on(slot, "pointermove", (e) => {
          if (!down || e.pointerId !== down.id) return;
          if (!held) {
            const dx = e.clientX - down.x, dy = e.clientY - down.y;
            if (Math.hypot(dx, dy) < 7) return;
            if (Math.abs(dy) > Math.abs(dx)) { down = null; return; }
            held = true; slot.classList.add("is-held");
            try { slot.setPointerCapture(e.pointerId); } catch (err) {}
          }
          go(fx(e), down.type !== "mouse");
        });
        const up = (e) => {
          if (!down) return;
          const touch = down.type !== "mouse";
          if (touch && !held && e.type === "pointerup") go(fx(e));   // a tap sets it
          down = null; held = false; slot.classList.remove("is-held");
          if (touch) { clearTimeout(restT); restT = setTimeout(() => go(G.rest), 1800); }
        };
        on(slot, "pointerup", up); on(slot, "pointercancel", up); on(slot, "lostpointercapture", up);
        on(slot, "keydown", (e) => {
          const step = e.shiftKey ? 0.2 : 0.05;
          const to = { ArrowRight: val + step, ArrowUp: val + step, ArrowLeft: val - step, ArrowDown: val - step, Home: 0, End: 1, PageUp: val + 0.2, PageDown: val - 0.2 }[e.key];
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(); return; }
          if (to === undefined) return;
          e.preventDefault(); halt(); go(to);
        }, { passive: false });
        on(slot, "focus", () => { if (!shown) intro(); });
        watch(item, (v) => { if (v && !shown) { shown = true; intro(); } }, { threshold: 0.6 });
        later(() => { halt(); clearTimeout(restT); sp.stop(); sp.set(G.rest, true); });
      });
    };

    /* ---------- measure: count a figure out, tick by tick ---------- */
    // say: the small read-out that replaces the label; big: the large figure, counted while measuring.
    const MEASURES = {
      gpa:    { n: 40, full: 39.9, say: (f) => `${(f / 10).toFixed(2)} of 4.00`, big: (f) => (f / 10).toFixed(2), unit: "each tick is a tenth of a grade point" },
      days:   { n: 24, full: 24, mark: [22, 23], say: (f) => `~${(Math.round(f) * 250).toLocaleString("en-US")} days · ${Math.round(f)} yrs`, big: (f) => (Math.round(f) * 250).toLocaleString("en-US") + (Math.round(f) >= 24 ? "+" : ""), unit: "each tick is a year of trading days; the last two are the held-out test" },
      agents: { n: 24, full: 24, mark: [0, 1, 2, 3], say: (f) => { const c = Math.round(f); return c <= 4 ? `${c} of 4 agents` : `4 agents · ${c - 4} trials`; }, big: (f) => { const c = Math.round(f); return c <= 4 ? String(c) : `4 / ${c - 4}${c >= 24 ? "+" : ""}`; }, unit: "four ticks for the agents, then one per design trial" },
      people: { n: 40, full: 40, say: (f) => `${Math.round(f)} of 40+ people`, big: (f) => Math.round(f) + (Math.round(f) >= 40 ? "+" : ""), unit: "each tick is one person on the shift" },
      shifts: { n: 40, full: 40, say: (f) => `${Math.round(f) * 5} of 200+ shifts`, big: (f) => Math.round(f) * 5 + (Math.round(f) >= 40 ? "+" : ""), unit: "each tick is five shifts in a week" },
      thon:   { n: 28, full: 28, say: (f) => `${Math.round(f)} of 28 committee members`, big: (f) => String(Math.round(f)), unit: "each tick is one committee member" },
    };
    mods.measure = () => {
      document.querySelectorAll(".fig[data-measure]").forEach((fig) => {
        const M = MEASURES[fig.dataset.measure], kEl = fig.querySelector(".fig-k"), nEl = fig.querySelector(".fig-n");
        if (!M || !kEl || !nEl) return;
        const title = (fig.querySelector(".fig-l") || kEl).textContent.trim();
        let box = fig.querySelector(".fm"), readEl = fig.querySelector(".fm-read");
        if (!box) {
          box = el("div", "fm");
          box.tabIndex = 0;
          box.setAttribute("role", "slider");
          box.setAttribute("aria-label", `${title}: count it out, ${M.unit}`);
          box.setAttribute("aria-valuemin", "0"); box.setAttribute("aria-valuemax", String(M.n));
          const W = M.n * 4, svg = sv("svg", { viewBox: `0 0 ${W} 10`, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, box);
          const mark = new Set(M.mark || []);
          const ticks = (want) => { let d = ""; for (let i = 0; i < M.n; i++) if (want(i)) d += `M${i * 4 + 2} 0V10`; return d; };
          const cid = "fm-c-" + fig.dataset.measure;
          const cp = sv("clipPath", { id: cid }, svg);
          box._clip = sv("rect", { x: 0, y: -1, height: 12, width: W }, cp);
          sv("path", { class: "fm-base", d: ticks(() => true) }, svg);
          sv("path", { class: "fm-fill", d: ticks((i) => !mark.has(i)), "clip-path": `url(#${cid})` }, svg);
          if (mark.size) sv("path", { class: "fm-mark", d: ticks((i) => mark.has(i)), "clip-path": `url(#${cid})` }, svg);
          kEl.after(box);
          readEl = el("span", "fm-read");
          readEl.setAttribute("aria-hidden", "true");
          box.after(readEl);
          const live = el("span", "fig-n-live", nEl);
          live.setAttribute("aria-hidden", "true");
        }
        const liveEl = nEl.querySelector(".fig-n-live");
        const W = M.n * 4, clip = box._clip;
        // Sit in the gap between the label and the number, whatever the breakpoint makes of it.
        const place = () => {
          const top = kEl.offsetTop + kEl.offsetHeight, gap = nEl.offsetTop - top;
          box.style.top = (top + Math.max(2, (gap - 10) / 2)).toFixed(1) + "px";
          readEl.style.top = kEl.offsetTop + "px";
        };
        place();
        let active = false, restT = 0;
        const paint = (f) => {
          const v = clamp(f, 0, M.n);
          clip.setAttribute("width", ((v / M.n) * W).toFixed(2));
          const txt = M.say(Math.abs(v - M.full) < 0.06 ? M.full : Math.min(v, M.full));
          if (readEl.textContent !== txt) readEl.textContent = txt;
          const big = M.big(Math.abs(v - M.full) < 0.06 ? M.full : Math.min(v, M.full));
          if (liveEl && liveEl.textContent !== big) liveEl.textContent = big;
          box.setAttribute("aria-valuenow", String(Math.round(v)));
          box.setAttribute("aria-valuetext", txt);
        };
        const sp = D.spring({ k: 170, c: 22, from: M.full, eps: 0.02, onFrame: (f) => {
          paint(f);
          if (!active && Math.abs(f - M.full) < 0.05) { clearTimeout(restT); restT = setTimeout(() => { if (!active) fig.classList.remove("is-measuring"); }, 700); }
        } });
        paint(M.full);
        const engage = () => { active = true; clearTimeout(restT); fig.classList.add("is-measuring"); };
        const release = () => { active = false; sp.set(M.full); if (R()) { clearTimeout(restT); restT = setTimeout(() => fig.classList.remove("is-measuring"), 1400); } };
        let stopPlay = null;
        const play = () => {
          engage();
          if (stopPlay) stopPlay();
          if (R()) { sp.set(M.full, true); paint(M.full); active = false; clearTimeout(restT); restT = setTimeout(() => fig.classList.remove("is-measuring"), 1800); return; }
          sp.set(0, true);
          const dur = 900 + Math.min(900, M.n * 6);
          let t0 = 0;
          stopPlay = run((dt, now) => {
            if (!t0) t0 = now;
            const k = clamp((now - t0) / dur);
            sp.set(M.full * (1 - Math.pow(1 - k, 2.2)), true);
            if (k >= 1) { stopPlay = null; active = false; release(); return false; }
            return true;
          });
        };
        const fx = (e) => { const r = box.getBoundingClientRect(); return clamp((e.clientX - r.left) / Math.max(1, r.width)) * M.n; };
        // Mouse: anywhere on the tile, the ticks follow the pointer.
        on(fig, "pointermove", (e) => {
          if (e.pointerType !== "mouse" || fig.classList.contains("is-peeled") || e.target.closest(".peel-tab, .peel-slip, .fig-try")) return;
          if (stopPlay) { stopPlay(); stopPlay = null; }
          engage(); sp.set(Math.ceil(fx(e)));
        });
        on(fig, "pointerleave", (e) => { if (e.pointerType === "mouse" && active) release(); });
        // Touch and pen on the strip: a tap counts it out, a sideways drag scrubs.
        let down = null, dragging = false, lastType = "";
        on(box, "pointerdown", (e) => {
          lastType = e.pointerType;
          if (e.pointerType !== "mouse" && e.button === 0) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragging = false; }
        });
        on(box, "pointermove", (e) => {
          if (!down || e.pointerId !== down.id) return;
          const dx = e.clientX - down.x, dy = e.clientY - down.y;
          if (!dragging) {
            if (Math.hypot(dx, dy) < 7) return;
            if (Math.abs(dy) > Math.abs(dx)) { down = null; return; }
            dragging = true; engage();
            if (stopPlay) { stopPlay(); stopPlay = null; }
            try { box.setPointerCapture(e.pointerId); } catch (err) {}
          }
          sp.set(Math.ceil(fx(e)), true);
        });
        const up = (e) => {
          if (!down) return;
          const was = dragging;
          down = null; dragging = false;
          if (was) setTimeout(release, 500); else if (e.type === "pointerup") play();
        };
        on(box, "pointerup", up); on(box, "pointercancel", up);
        // A mouse click counts it out too (touch already did, on pointerup).
        on(box, "click", () => { if (lastType === "mouse") play(); lastType = ""; });
        on(box, "keydown", (e) => {
          const cur = Math.round(sp.target);
          const to = { ArrowRight: cur + 1, ArrowUp: cur + 1, ArrowLeft: cur - 1, ArrowDown: cur - 1, PageUp: cur + 10, PageDown: cur - 10, Home: 0, End: M.full }[e.key];
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(); return; }
          if (to === undefined) return;
          e.preventDefault();
          if (stopPlay) { stopPlay(); stopPlay = null; }
          engage(); sp.set(clamp(to, 0, M.n));
        }, { passive: false });
        on(box, "blur", () => { if (active) release(); });
        on(window, "resize", place);
        later(() => { if (stopPlay) stopPlay(); clearTimeout(restT); sp.stop(); active = false; paint(M.full); fig.classList.remove("is-measuring"); });
      });
    };

    /* ---------- plane: steer the flight along its route ---------- */
    mods.plane = () => {
      const off = document.querySelector(".off-strip");
      if (!off || !off._put || !off._len) return;
      const art = off.querySelector(".off-art"), path = off.querySelector(".off-path");
      let lab = art.querySelector(".off-read");
      if (!lab) lab = sv("text", { class: "off-read", x: 160, y: 12, "text-anchor": "middle" }, art);
      let steering = false, leaveT = 0;
      const sp = D.spring({ k: 70, c: 14, from: 1, eps: 0.0008, onFrame: (k) => {
        const kk = clamp(k);
        off._put(kk);
        const p = path.getPointAtLength(off._len * kk);
        const fl = Math.max(0, Math.round((((104 - p.y) / 96) * 390) / 10) * 10);
        lab.textContent = kk > 0.985 ? "landed, somewhere" : kk < 0.015 ? "KUNV · University Park" : `FL ${String(fl).padStart(3, "0")} · ${Math.round(kk * 100)}% of the way`;
      } });
      on(off, "pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = art.getBoundingClientRect();
        const kx = clamp(((e.clientX - r.left) / r.width * 320 - 36) / 248);
        if (!steering) { if (off._halt) off._halt(); sp.set(off._k == null ? 1 : off._k, true); steering = true; off.classList.add("is-steer"); }
        clearTimeout(leaveT);
        sp.set(kx);
      });
      on(off, "pointerleave", (e) => {
        if (e.pointerType !== "mouse" || !steering) return;
        sp.set(1);
        leaveT = setTimeout(() => { steering = false; off.classList.remove("is-steer"); }, 900);
      });
      later(() => { clearTimeout(leaveT); sp.stop(); steering = false; off.classList.remove("is-steer"); });
    };

    /* ---------- thread: a line through the page, from the name to the last section ---------- */
    mods.thread = () => {
      const main = document.querySelector("main");
      const first = document.querySelector(".hero-name");
      if (!main || !first) return;
      let th = document.querySelector(".ak-thread");
      if (!th) {
        th = el("div", "ak-thread", document.body);
        th.setAttribute("aria-hidden", "true");
        const svg = sv("svg", { width: 16, height: 10 }, th);
        sv("line", { class: "t-base", x1: 8, x2: 8, y1: 0 }, svg);
        sv("line", { class: "t-fill", x1: 8, x2: 8, y1: 0, y2: 0 }, svg);
        sv("g", { class: "t-nodes" }, svg);
        sv("circle", { class: "t-bead", cx: 8, cy: 0, r: 2.6 }, svg);
      }
      const svg = th.firstChild, base = svg.querySelector(".t-base"), fillL = svg.querySelector(".t-fill"), g = svg.querySelector(".t-nodes"), bead = svg.querySelector(".t-bead");
      const fills = [...document.querySelectorAll("main .sect-head")].map((h) => [h, h.querySelector(".fill")]).filter((p) => p[1]);
      let nodes = [], y0 = 0, y1 = 0;
      const header = parseFloat(AK.css("--header-h")) || 64;
      const measure = () => {
        const sy = scrollY;
        const at = (e, dy = 0) => e.getBoundingClientRect().top + sy + dy;
        const list = [[first, at(first, first.offsetHeight * 0.35)]];
        document.querySelectorAll("main .sect-head").forEach((h) => list.push([h, at(h, h.offsetHeight / 2)]));
        document.querySelectorAll("main [data-scene]").forEach((s) => list.push([s, at(s, header + 30)]));
        const off = document.querySelector(".off-strip");
        if (off) list.push([off, at(off, off.offsetHeight / 2)]);
        list.sort((a, b) => a[1] - b[1]);
        const wr = (document.querySelector(".work-prev .wrap") || main).getBoundingClientRect();
        const pl = parseFloat(getComputedStyle(document.querySelector(".work-prev .wrap") || main).paddingLeft) || 16;
        const left = wr.left + pl;
        const x = Math.max(7, left - Math.min(30, left / 2));
        y0 = list[0][1]; y1 = list[list.length - 1][1];
        const h = Math.max(1, y1 - y0);
        th.style.top = y0.toFixed(1) + "px"; th.style.left = (x - 8).toFixed(1) + "px"; th.style.height = h.toFixed(1) + "px";
        svg.setAttribute("height", h.toFixed(1)); svg.setAttribute("viewBox", `0 0 16 ${h.toFixed(1)}`);
        base.setAttribute("y2", h.toFixed(1));
        g.textContent = "";
        nodes = list.map(([e, y]) => ({ e, y, c: sv("circle", { class: "t-node", cx: 8, cy: (y - y0).toFixed(1), r: 3 }, g) }));
        sync();
      };
      const bs = D.spring({ k: 120, c: 20, eps: 0.4, onFrame: (y) => bead.setAttribute("cy", y.toFixed(1)) });
      let req = 0, firstSync = true;
      const sync = () => {
        req = 0;
        const h = y1 - y0, yr = scrollY + innerHeight * 0.5, f = clamp(yr - y0, 0, h);
        fillL.setAttribute("y2", f.toFixed(1));
        bs.set(f, R() || firstSync);
        firstSync = false;
        let here = -1;
        nodes.forEach((n, i) => { const past = n.y <= yr + 1; n.c.classList.toggle("is-past", past); if (past) here = i; });
        nodes.forEach((n, i) => n.c.classList.toggle("is-here", i === here));
        th.classList.toggle("is-done", f >= h - 1);
        // Section rules draw across as their heading comes up the screen.
        fills.forEach(([hd, fl]) => {
          const r = hd.getBoundingClientRect();
          const p = R() ? 1 : clamp((innerHeight * 0.98 - r.top) / (innerHeight * 0.4));
          fl.style.setProperty("--hf", p.toFixed(3));
        });
      };
      const ask = () => { if (!req) req = requestAnimationFrame(sync); };
      let mt = 0;
      const remeasure = () => { clearTimeout(mt); mt = setTimeout(measure, 120); };
      on(window, "scroll", ask);
      on(window, "resize", remeasure);
      on(window, "load", remeasure);
      if ("ResizeObserver" in window) { const ro = new ResizeObserver(remeasure); ro.observe(main); later(() => ro.disconnect()); }
      document.body.classList.add("has-thread");
      measure();
      later(() => { cancelAnimationFrame(req); clearTimeout(mt); bs.stop(); fills.forEach(([, fl]) => fl.style.removeProperty("--hf")); document.body.classList.remove("has-thread"); });
    };

    /* ---------- ticks: the thesis progress marks jump to each statement ---------- */
    let ticksBuilt = false;
    mods.ticks = () => {
      const th = document.querySelector(".thesis"), box = th && th.querySelector(".thesis-ticks");
      if (!box) return;
      const sts = [...th.querySelectorAll(".thesis-st")];
      const NAMES = ["I. Question", "II. Test", "III. Answer"];
      const P = [0.08, 0.44, 0.95];   // where each statement stands whole (see the thesis scene above)
      if (!ticksBuilt) {
        ticksBuilt = true;
        box.removeAttribute("aria-hidden");
        box.setAttribute("role", "group");
        box.setAttribute("aria-label", "The thesis, in three statements");
        [...box.querySelectorAll(":scope > i")].forEach((i, n) => {
          const b = el("button", "th-tick");
          b.type = "button";
          b.setAttribute("aria-label", `Go to statement ${NAMES[n] || n + 1}`);
          i.replaceWith(b);
          el("span", "th-tick-l", b).textContent = ["I", "II", "III"][n] || String(n + 1);
          b.append(i);
        });
        if (!reduce && !th.classList.contains("is-static")) AK.onScene(th, (p) => {
          // The same statement the counter shows (set by the scene's update, which runs first on each frame).
          let cur = typeof th._cur === "number" ? th._cur : 0;
          if (typeof th._cur !== "number") P.forEach((q, n) => { if (p >= q - 0.2) cur = n; });
          box.querySelectorAll(".th-tick").forEach((b, n) => b.toggleAttribute("aria-current", n === cur));
        });
      }
      box.querySelectorAll(".th-tick").forEach((b, n) => on(b, "click", () => {
        if (th.classList.contains("is-static") || R()) {
          const s = sts[n];
          if (s) scrollTo({ top: s.getBoundingClientRect().top + scrollY - (parseFloat(AK.css("--header-h")) || 64) - 40, behavior: "instant" });
          return;
        }
        const top = th.getBoundingClientRect().top + scrollY;
        scrollTo({ top: top + P[n] * Math.max(0, th.offsetHeight - innerHeight), behavior: "smooth" });
      }));
    };

    /* ---------- ask: each open question gets its own email, with a subject line ---------- */
    mods.ask = () => {
      if (!AK.EMAIL) return;
      document.querySelectorAll(".ask-mail[data-ask]").forEach((a) => {
        a.href = `mailto:${AK.EMAIL}?subject=${encodeURIComponent("Your open question: " + a.dataset.ask)}`;
        a.setAttribute("data-no-curtain", "");
        a.setAttribute("aria-label", `Email me about it: ${a.dataset.ask}`);
      });
    };

    /* ---------- name: the hero name thickens under the pointer ----------
       Its own, stronger version of detail.js's letters (the h1 opts out of that one with data-ak-still):
       wght 400→590 and SOFT 40→100, on a slow, well-damped spring, so it reads clearly but never jumps.
       Fraunces widens as it gets heavier, so each letter pays its growth back as letter-spacing (fitted as a
       quadratic in s from three measurements) and the name never reflows. Touch: a tap sends a soft ripple. */
    mods.name = () => {
      const h = document.querySelector(".hero-name");
      if (!h) return;
      if (!h.dataset.homeLetters) {
        const spans = [...h.querySelectorAll(".w > span")];
        if (!spans.length) return;
        spans.forEach((s) => { s.innerHTML = [...s.textContent].map((c) => `<span class="hn-ch">${c.replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m])}</span>`).join(""); });
        h.dataset.homeLetters = "1";
      }
      const chs = [...h.querySelectorAll(".hn-ch")];
      if (!chs.length) return;
      const WGT = 190, SFT = 60;
      const fvs = (s, i) => `"SOFT" ${(40 + SFT * s + (i % 2) * 0.01).toFixed(3)}, "WONK" 0, "wght" ${(400 + WGT * s).toFixed(2)}`;
      let fit = null;   // per-letter [kern, b, c] in em, measured on first use (after the fonts have loaded)
      const measureFit = () => {
        const cs = getComputedStyle(h), fs = parseFloat(cs.fontSize) || 80;
        const base = (cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) / fs) || 0;
        const widths = () => chs.map((c) => c.getBoundingClientRect().width);
        const at = (s) => { chs.forEach((c, i) => { c.style.fontVariationSettings = fvs(s, i); }); return widths(); };
        chs.forEach((c) => { c.style.fontVariationSettings = ""; c.style.letterSpacing = ""; });
        const wK = widths(), wA = at(0), wH = at(0.5), wF = at(1);
        chs.forEach((c) => { c.style.fontVariationSettings = ""; });
        fit = chs.map((c, i) => { const qc = (2 * (wF[i] - 2 * wH[i] + wA[i])) / fs; return [base + (wK[i] - wA[i]) / fs, (wF[i] - wA[i]) / fs - qc, qc]; });
      };
      let engaged = false, near = false, centers = null, ripple = null;
      const paint = (i, t) => {
        const c = chs[i], s = clamp(t), f = fit[i];
        c.style.fontVariationSettings = fvs(s, i);
        c.style.letterSpacing = (f[0] - f[1] * s - f[2] * s * s).toFixed(5) + "em";
        c.style.color = s < 0.004 ? "" : `color-mix(in oklab, var(--accent) ${(s * 22).toFixed(1)}%, currentColor)`;
      };
      const rest = () => { engaged = false; chs.forEach((c) => { c.style.fontVariationSettings = ""; c.style.letterSpacing = ""; c.style.color = ""; }); };
      const sp = chs.map((c, i) => D.spring({ k: 120, c: 19, eps: 0.003, onFrame: (t) => {
        if (engaged) paint(i, t);
        if (engaged && !near && !ripple && sp.every((q) => Math.abs(q.x) < 0.004 && Math.abs(q.target) < 0.004)) rest();
      } }));
      const engage = () => { if (engaged) return; if (!fit) measureFit(); engaged = true; };
      const centersNow = () => { centers = chs.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
      const sigma = () => (parseFloat(getComputedStyle(h).fontSize) || 80) * 0.95;
      let vis = true;
      watch(h, (v) => { vis = v; if (!v) { near = false; centers = null; sp.forEach((q) => q.set(0, true)); rest(); } });
      on(document, "pointermove", (e) => {
        if (e.pointerType !== "mouse" || !vis || R()) return;
        const r = h.getBoundingClientRect(), pad = sigma();
        if (!(e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad)) {
          if (near) { near = false; centers = null; sp.forEach((q) => q.set(0)); }
          return;
        }
        if (!centers) centersNow();
        near = true; engage();
        const s2 = 2 * sigma() ** 2;
        centers.forEach(([cx, cy], i) => sp[i].set(Math.exp(-((e.clientX - cx) ** 2 + ((e.clientY - cy) * 1.4) ** 2) / s2)));
      });
      on(window, "scroll", () => { centers = null; });
      on(window, "resize", () => { centers = null; fit = null; if (engaged) { sp.forEach((q) => q.set(0, true)); rest(); } });
      // Touch: a soft ripple from the tap.
      on(h, "pointerdown", (e) => {
        if (e.pointerType === "mouse" || R()) return;
        centersNow(); engage();
        const x0 = e.clientX, y0 = e.clientY, sg = sigma();
        let t0 = 0;
        if (ripple) ripple();
        ripple = run((dt, now) => {
          if (!t0) t0 = now;
          const rad = ((now - t0) / 1000) * sg * 7;
          centers.forEach(([cx, cy], i) => { const d = Math.hypot(cx - x0, cy - y0); sp[i].set(Math.exp(-((d - rad) ** 2) / (sg * sg)) * 0.9); });
          if (rad > innerWidth) { sp.forEach((q) => q.set(0)); ripple = null; return false; }
          return true;
        });
      });
      later(() => { if (ripple) ripple(); ripple = null; near = false; sp.forEach((q) => { q.stop(); q.set(0, true); }); rest(); });
    };

    /* ---------- grad: "Class of ’28" says how far off it is ---------- */
    mods.grad = () => {
      const a = document.querySelector(".hf-grad[data-grad]");
      if (!a) return;
      const [y, m] = a.dataset.grad.split("-").map(Number), now = new Date();
      const n = (y * 12 + m - 1) - (now.getFullYear() * 12 + now.getMonth());
      const txt = n > 1 ? `graduates in ${n} months · May ${y}` : n === 1 ? `graduates next month · May ${y}` : n === 0 ? `graduates this month` : `graduated May ${y}`;
      let tip = a.querySelector(".hf-tip");
      // The tip sits inside the link only to be drawn there: aria-hidden keeps it out of the link's name
      // ("Class of ’28"), and aria-describedby still reads it as the description.
      if (!tip) { tip = el("span", "hf-tip", a); tip.id = "hf-grad-tip"; tip.setAttribute("aria-hidden", "true"); a.setAttribute("aria-describedby", tip.id); }
      tip.textContent = txt;
      let t = 0;
      const show = () => {
        clearTimeout(t);
        a.style.setProperty("--tx", "0px");
        a.classList.add("is-tip");
        const r = tip.getBoundingClientRect(), edge = 8;
        const dx = r.left < edge ? edge - r.left : r.right > innerWidth - edge ? innerWidth - edge - r.right : 0;
        if (dx) a.style.setProperty("--tx", dx.toFixed(1) + "px");
      };
      const hide = () => { clearTimeout(t); a.classList.remove("is-tip"); };
      on(a, "pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
      on(a, "pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
      on(a, "focus", () => { if (a.matches(":focus-visible")) show(); });
      on(a, "blur", hide);
      // Touch: the first tap shows the tip; a second tap within a few seconds follows the link.
      on(a, "click", (e) => {
        if (fine.matches || a.classList.contains("is-tip")) return;
        e.preventDefault(); show(); t = setTimeout(hide, 2600);
      }, { passive: false });
      later(() => { clearTimeout(t); hide(); });
    };

    /* ---------- nudge: the ticker shows once that it can be thrown ---------- */
    mods.nudge = () => {
      const tk = document.querySelector(".ticker"), tr = tk && tk.querySelector(".ticker-track"), cue = tk && tk.querySelector(".ticker-cue span");
      if (!tr || !tr.animate) return;
      let done = false;
      try { done = sessionStorage.getItem("ak-tk-nudge") === "1"; } catch (e) {}
      if (done) return;
      let t = 0;
      watch(tk, (v) => {
        if (!v || done) return;
        done = true;
        try { sessionStorage.setItem("ak-tk-nudge", "1"); } catch (e) {}
        if (R()) return;
        t = setTimeout(() => {
          tr.animate([{ translate: "0 0" }, { translate: "-12px 0", offset: 0.35 }, { translate: "2px 0", offset: 0.75 }, { translate: "0 0" }], { duration: 1100, easing: "cubic-bezier(.3,.6,.3,1)" });
          if (cue && cue.animate) cue.animate([{ translate: "0 0" }, { translate: "-4px 0", offset: 0.35 }, { translate: "0 0" }], { duration: 1100, easing: "ease-out" });
        }, 500);
      }, { threshold: 0.9 });
      later(() => clearTimeout(t));
    };

    /* ---------- note: the † note points at the two charts it is about ---------- */
    mods.note = () => {
      const note = document.querySelector(".cases-note"), cases = document.querySelector(".cases");
      if (!note || !cases) return;
      note.classList.add("is-live");
      let t = 0;
      const lit = (on_) => { clearTimeout(t); cases.classList.toggle("is-noted", on_); };
      on(note, "pointerenter", (e) => { if (e.pointerType === "mouse") lit(true); });
      on(note, "pointerleave", (e) => { if (e.pointerType === "mouse") lit(false); });
      on(note, "click", () => { lit(true); t = setTimeout(() => lit(false), 2400); });
      cases.querySelectorAll(".mc-dag").forEach((d) => {
        on(d, "pointerenter", (e) => { if (e.pointerType === "mouse") lit(true); });
        on(d, "pointerleave", (e) => { if (e.pointerType === "mouse") lit(false); });
      });
      later(() => { clearTimeout(t); cases.classList.remove("is-noted"); });
    };

    /* ---------- mine: "I'd like to know too", kept for this visit ---------- */
    mods.mine = () => {
      const KEY = "ak-mine";
      let mine;
      try { mine = new Set(JSON.parse(sessionStorage.getItem(KEY) || "[]")); } catch (e) { mine = new Set(); }
      const items = [...document.querySelectorAll(".asking-list li")].map((li) => ({ li, a: li.querySelector(".ask-mail[data-ask]") })).filter((x) => x.a);
      const cta = document.querySelector(".asking-cta a[href^='mailto:']");
      const base = AK.EMAIL ? "mailto:" + AK.EMAIL : cta ? cta.getAttribute("href").split("?")[0] : "";
      const sync = () => {
        items.forEach(({ li, a, b }) => {
          const q = a.dataset.ask, m = mine.has(q);
          li.classList.toggle("is-mine", m);
          if (b) b.setAttribute("aria-pressed", String(m));
          if (base) a.href = `${base}?subject=${encodeURIComponent((m ? "I’d like to know too: " : "Your open question: ") + q)}`;
        });
        if (cta && base) {
          const list = items.filter((x) => mine.has(x.a.dataset.ask)).map((x) => x.a.dataset.ask);
          cta.href = list.length ? `${base}?subject=${encodeURIComponent("I’d like to know too: " + list.join("; "))}` : base;
        }
        try { sessionStorage.setItem(KEY, JSON.stringify([...mine])); } catch (e) {}
      };
      items.forEach((it) => {
        let b = it.li.querySelector(".ask-me");
        if (!b) {
          b = el("button", "ask-me");
          b.type = "button";
          b.innerHTML = `<i aria-hidden="true"></i>I’d like to know too`;
          b.setAttribute("aria-label", `I’d like to know too: ${it.a.dataset.ask}`);
          it.a.after(b);
        }
        it.b = b;
        on(b, "click", () => {
          const q = it.a.dataset.ask;
          if (mine.has(q)) mine.delete(q); else mine.add(q);
          sync();
          say(mine.has(q) ? "Marked. The email link for this question now says you’d like to know too." : "Unmarked.");
        });
      });
      sync();
    };

    /* ---------- thesis: read the illustrative chart; a tag picks out its line ---------- */
    mods.thesis = () => {
      const th = document.querySelector(".thesis"), chart = th && th.querySelector(".thesis-chart"), S = th && th._s;
      if (!chart || !S) return;
      let zone = chart.querySelector(".th-zone"), hair, read, dots;
      if (!zone) {
        chart.removeAttribute("aria-hidden");
        chart.querySelector("svg").setAttribute("aria-hidden", "true");
        zone = el("div", "th-zone", chart);
        zone.tabIndex = 0;
        zone.setAttribute("role", "slider");
        zone.setAttribute("aria-label", "Illustrative chart of the thesis: move along it to read the lines");
        zone.setAttribute("aria-valuemin", "0"); zone.setAttribute("aria-valuemax", "100");
        el("i", "th-hair", chart).setAttribute("aria-hidden", "true");
        el("span", "th-read", chart).setAttribute("aria-hidden", "true");
        ["", "acc", ""].forEach((c) => el("i", "th-rdot " + c, chart).setAttribute("aria-hidden", "true"));
      }
      hair = chart.querySelector(".th-hair"); read = chart.querySelector(".th-read"); dots = [...chart.querySelectorAll(".th-rdot")];
      const lvl = (y) => Math.round((400 - y) / 2.4);
      const at = (pts, x) => { const x0 = pts[0][0], x1 = pts[pts.length - 1][0], f = clamp((x - x0) / (x1 - x0)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return lerp(pts[i][1], pts[i + 1][1], f - i); };
      let k = -1, hideT = 0;
      const show = (kk) => {
        k = clamp(kk);
        const x = k * 1000, sp = S.SPLIT, wm = sp + (1000 - sp) * S.m, wa = sp + (1000 - sp) * S.a;
        read.textContent = "";
        el("b", "il", read).textContent = "Illustrative";
        const pts = [];
        const txt = [];
        if (x <= sp) {
          if (x <= sp * S.h + 1) { const y = at(S.hist, x); pts.push([y, 0]); const a = el("span", "", read); a.append("In sample "); el("em", "", a).textContent = String(lvl(y)); txt.push(`in sample ${lvl(y)}`); }
          else { el("span", "", read).textContent = "not drawn yet"; txt.push("not drawn yet"); }
        } else {
          let ym = null, ya = null;
          if (x <= wm + 1) { ym = at(S.model, x); pts.push([ym, 1]); const a = el("span", "acc", read); a.append("Model "); el("em", "", a).textContent = String(lvl(ym)); txt.push(`model ${lvl(ym)}`); }
          if (x <= wa + 1) { ya = at(S.act, x); pts.push([ya, 2]); const a = el("span", "", read); a.append("Held-out "); el("em", "", a).textContent = String(lvl(ya)); txt.push(`held-out ${lvl(ya)}`); }
          if (ym != null && ya != null) { const g = el("span", "", read); g.append("gap "); const gp = lvl(ya) - lvl(ym); el("em", "", g).textContent = (gp > 0 ? "+" : gp < 0 ? MINUS : "") + Math.abs(gp); txt.push(`gap ${gp}`); }
          if (ym == null && ya == null) { el("span", "", read).textContent = "not drawn yet · keep scrolling"; txt.push("not drawn yet"); }
        }
        chart.style.setProperty("--x", (k * 100).toFixed(2) + "%");
        dots.forEach((d, i) => { const p = pts.find((q) => q[1] === i); d.classList.toggle("is-on", !!p); if (p) { d.style.left = (k * 100).toFixed(2) + "%"; d.style.top = (p[0] / 4).toFixed(2) + "%"; } });
        const w = chart.clientWidth, rw = read.offsetWidth;
        read.style.left = clamp(k * w - rw / 2, 0, Math.max(0, w - rw)).toFixed(1) + "px";
        chart.classList.add("is-reading");
        zone.setAttribute("aria-valuenow", String(Math.round(k * 100)));
        zone.setAttribute("aria-valuetext", "Illustrative: " + txt.join(", "));
      };
      const hide = () => { chart.classList.remove("is-reading"); k = -1; };
      const fx = (e) => { const r = chart.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
      on(zone, "pointermove", (e) => { if (e.pointerType === "mouse") { clearTimeout(hideT); show(fx(e)); } });
      on(zone, "pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
      let down = null, dragging = false;
      on(zone, "pointerdown", (e) => { if (e.pointerType !== "mouse") { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragging = false; } });
      on(zone, "pointermove", (e) => {
        if (!down || e.pointerId !== down.id) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!dragging) {
          if (Math.hypot(dx, dy) < 8) return;
          if (Math.abs(dy) > Math.abs(dx)) { down = null; return; }
          dragging = true;
          try { zone.setPointerCapture(e.pointerId); } catch (err) {}
        }
        clearTimeout(hideT); show(fx(e));
      });
      const up = () => { if (!down) return; if (dragging) { clearTimeout(hideT); hideT = setTimeout(hide, 1600); } down = null; dragging = false; };
      on(zone, "pointerup", up); on(zone, "pointercancel", up); on(zone, "lostpointercapture", up);
      on(zone, "keydown", (e) => {
        const to = { ArrowRight: k + 0.025, ArrowUp: k + 0.025, ArrowLeft: k - 0.025, ArrowDown: k - 0.025, Home: 0, End: 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        // Home and End always go to the ends; an arrow from nothing starts in the middle.
        show(e.key === "Home" || e.key === "End" ? to : k < 0 ? 0.5 : to);
      }, { passive: false });
      on(zone, "blur", hide);
      // Keep an open read-out true while the scene draws on.
      S.onUpdate = () => { if (k >= 0) show(k); };
      // The tags: hovering or focusing one picks out its line.
      const TAGS = [["split", ".th-tag-split", "the sample split"], ["model", ".th-tag-model", "the model’s line"], ["act", ".th-tag-act", "the held-out line"]];
      TAGS.forEach(([key, sel, what]) => {
        const t = chart.querySelector(sel);
        if (!t) return;
        t.tabIndex = 0;
        t.setAttribute("role", "button");
        t.setAttribute("aria-label", `${t.textContent.trim()}: pick out ${what}`);
        const em = (v) => { if (v) chart.dataset.em = key; else if (chart.dataset.em === key) delete chart.dataset.em; };
        on(t, "pointerenter", () => em(true));
        on(t, "pointerleave", () => em(false));
        on(t, "focus", () => em(true));
        on(t, "blur", () => em(false));
        on(t, "click", () => { em(true); clearTimeout(t._t); t._t = setTimeout(() => em(false), 2000); });
      });
      later(() => { clearTimeout(hideT); hide(); S.onUpdate = null; delete chart.dataset.em; });
    };

    /* ---------- refile: the "?" re-files the flight on a new route ---------- */
    mods.refile = () => {
      const off = document.querySelector(".off-strip"), b = off && off.querySelector(".off-refile"), cnt = off && off.querySelector(".off-count");
      if (!b || !off._refile) return;
      let n = 1;
      try { n = Math.max(1, parseInt(sessionStorage.getItem("ak-flights") || "1", 10) || 1); } catch (e) {}
      const label = () => { if (cnt) cnt.textContent = `flights: ${n}`; };
      if (n > 1 && !off._filed) { off._refile(n); if (off._put) off._put(off._k == null ? 1 : off._k); }
      off._filed = true;
      b.hidden = false;
      off.classList.add("has-refile");
      label();
      on(b, "click", () => {
        n += 1;
        try { sessionStorage.setItem("ak-flights", String(n)); } catch (e) {}
        if (off._halt) off._halt();
        off._refile(n);
        label();
        if (off._fly) off._fly(); else off._put(1);
        say(`Flight plan ${n} filed. Destination still pending.`);
      });
      later(() => { b.hidden = true; off.classList.remove("has-refile"); });
    };

    /* ---------- Lifecycle ---------- */
    const start = () => {
      if (ac) return;
      ac = new AbortController();
      Object.keys(mods).forEach((k) => { try { mods[k](); } catch (e) { console.error("[home] " + k, e); } });
    };
    const stop = () => {
      if (!ac) return;
      cleanups.splice(0).reverse().forEach((fn) => { try { fn(); } catch (e) {} });
      ac.abort(); ac = null;
    };
    addEventListener("pagehide", stop);
    addEventListener("pageshow", (e) => { if (e.persisted) start(); });
    fine.addEventListener && fine.addEventListener("change", () => { if (ac) { stop(); start(); } });
    start();
  });
})();
