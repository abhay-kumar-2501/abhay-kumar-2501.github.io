/* =========================================================
   Home — hero links, thesis scene, work mini-charts, off-the-clock strip.
   Series are illustrative (seeded, deterministic) except the sentiment
   work-card chart, which draws the study's real holdout curves
   (traced, from assets/data/sentiment.json).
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

    const update = (p) => {
      const h = lerp(0.62, 1, smooth(0, 0.3, p));   // opens ~35% drawn (of the full width) so the first screen is never empty
      const m = smooth(0.36, 0.62, p);
      const a = smooth(0.68, 0.92, p);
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
      ticks.forEach((t, i) => t.style.setProperty("--f", clamp(k - i).toFixed(3)));
      if (cta) cta.classList.toggle("is-on", p > 0.72);   // once statement III ("…even when it says I was wrong") has landed
    };

    if (reduce) {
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
      // Real holdout curves (Jan 2024 – Jan 2026), traced from the study's chart.
      fetch((AK.root || "") + "assets/data/sentiment.json")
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
        dot(wrap, pts[pts.length - 1], dcls[a]);
      });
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
    card.addEventListener("pointermove", (e) => {
      const rc = wrap.getBoundingClientRect();
      wrap.style.setProperty("--x", clamp((e.clientX - rc.left) / rc.width) * 100 + "%");
    });
  });

  /* =========================================================
     4. Off the clock — a flight path draws, the plane flies it.
     ========================================================= */
  const off = document.querySelector(".off-strip");
  if (off) {
    const path = off.querySelector(".off-path"), plane = off.querySelector(".off-plane");
    const L = path.getTotalLength ? path.getTotalLength() : 0;
    const put = (k) => {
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
    off.addEventListener("pointerenter", fly);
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
})();
