/* =========================================================
   The Record — trajectory strip.
   An illustrative line (seeded, deterministic) with six real
   milestones pinned to it. The line's shape is decorative; the
   dates, roles and notes on the markers come from the résumé.
   Markers are DOM links over a canvas: hover snaps to the
   nearest one, tap opens its card, arrow keys move between them.
   Moved here from the old home hero.
   ========================================================= */
(() => {
  const AK = window.AK;
  const strip = document.querySelector(".traj");
  if (!AK || !strip) return;
  const { clamp, lerp, reduce } = AK;
  const cv = strip.querySelector(".traj-canvas");
  if (!cv || !cv.getContext) return;

  /* ---------- helpers ---------- */
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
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

  const ctx = cv.getContext("2d");
  const N = 220;
  const S = series(N, 18, { drift: 30, dip: 9, dipAt: 0.58 });
  const T0 = Date.UTC(2024, 7, 1), T1 = Date.UTC(2026, 10, 24);   // Aug 2024 → today; the tip is "now"
  const R = AK.root || "";
  const MARKS = [
    { t: Date.UTC(2024, 9, 1), date: "Oct 2024", role: "Senior Student Manager", org: "Penn State Auxiliary & Business Services",
      note: "Where I learned that operations are finance in real time: 200+ weekly shifts, 40+ people on a shift.", href: "#r-dining", dest: "this entry" },
    { t: Date.UTC(2025, 1, 15), date: "2025", role: "THON 2025", org: "Administrative lead · 28-member committee",
      note: "Admin work behind 700+ dancers. THON as a whole raised $17.7M.", href: "#r-thon", dest: "this entry" },
    { t: Date.UTC(2025, 8, 1), date: "Sep 2025", role: "Nittany Markets & VITA", org: "Member · Volunteer tax preparer",
      note: "Market outlooks for 100+ members; tax returns for students and low-income residents.", href: "#r-nmaa", dest: "this entry" },
    { t: Date.UTC(2026, 0, 1), date: "Jan 2026", role: "News sentiment study", org: "FIN 465 group project",
      note: "We asked if news sentiment predicts the S&P 500. On 522 unseen days it lost: −12.95% vs +47.09% buy-and-hold.", href: R + "work/sentiment.html", dest: "case 02.1" },
    { t: Date.UTC(2026, 4, 1), date: "May 2026", role: "Undergraduate Research Assistant", org: "Smeal College of Business",
      note: "Can AI agents stand in for people? Four of them replay a pricing experiment, revised across 20+ trials.", href: R + "work/agents.html", dest: "case 02.2" },
    { t: Date.UTC(2026, 5, 1), date: "Jun 2026", role: "LEAP Mentor", org: "Learning Edge Academic Program",
      note: "Weekly study groups for ~70 first-year students.", href: "#r-leap", dest: "this entry" },
  ];
  const YEARS = [2025, 2026].map((y) => ({ t: Date.UTC(y, 0, 1), label: String(y) }));

  let W = 0, H = 0, dpr = 1, col = {};
  let drawT = reduce ? 1 : 0, t0 = 0, started = reduce;
  const drawDur = 1800;
  let visible = true, raf = 0;
  let active = -1, pinned = false, engaged = false, hideTimer = 0;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  const readCols = () => {
    col = { ink: AK.css("--ink"), ink3: AK.css("--ink-3"), rule: AK.css("--rule"), accent: AK.css("--accent") };
  };
  // The line's band inside the strip: clear of the label row on top and the year ticks below.
  const box = () => ({ x0: 0, x1: W * (W < 700 ? 0.9 : 0.94), top: H * 0.24, bot: H * 0.8 });
  const px = (b, i) => b.x0 + (b.x1 - b.x0) * (i / (N - 1));
  const py = (b, v) => b.bot - (b.bot - b.top) * v;
  const tx = (b, t) => b.x0 + (b.x1 - b.x0) * ((t - T0) / (T1 - T0));

  /* ----- Markers: DOM links over the canvas (focusable, tappable, 40px targets) ----- */
  const layer = strip.querySelector(".traj-marks");
  const card = strip.querySelector(".traj-card");
  const cue = strip.querySelector(".traj-cue");
  const cDate = card.querySelector(".tc-date"), cRole = card.querySelector(".tc-role"), cOrg = card.querySelector(".tc-org"),
    cNote = card.querySelector(".tc-note"), cLink = card.querySelector(".tc-link");
  const els = MARKS.map((m, k) => {
    const a = document.createElement("a");
    a.className = "tm";
    a.href = m.href;
    a.tabIndex = k === 0 ? 0 : -1;
    a.setAttribute("aria-describedby", "traj-card-note");
    a.innerHTML = `<span class="sr-only">${m.date} — ${m.role}, ${m.org}</span>`;
    layer.appendChild(a);
    return a;
  });
  // x positions: in date order, proportional to time, then relaxed so neighbours never crowd (May/Jun 2026 sit a month apart).
  let mpos = [];
  const layout = () => {
    const b = box(), L = b.x1 - b.x0;
    const gap = clamp(L * 0.06, 40, 96), lo = Math.max(22, L * 0.04), hi = L * 0.95;
    const xs = MARKS.map((m) => tx(b, m.t));
    for (let k = 0; k < xs.length; k++) xs[k] = Math.max(xs[k], k ? xs[k - 1] + gap : lo);
    for (let k = xs.length - 1; k >= 0; k--) xs[k] = Math.min(xs[k], k < xs.length - 1 ? xs[k + 1] - gap : hi);
    mpos = xs.map((x) => {
      const i = clamp(Math.round(((x - b.x0) / L) * (N - 1)), 0, N - 1);
      return { i, x: px(b, i), y: py(b, S[i]) };
    });
    mpos.forEach((p, k) => { els[k].style.left = p.x.toFixed(1) + "px"; els[k].style.top = p.y.toFixed(1) + "px"; });
    if (active > -1) placeCard(active, false);
  };

  const placeCard = (k, glide) => {
    const p = mpos[k];
    if (!p) return;
    const cw = card.offsetWidth, ch = card.offsetHeight, pad = 12;
    let x = p.x + 22;
    if (x + cw > W - pad) x = p.x - 22 - cw;
    if (W < 700) x = p.x - cw / 2;
    x = clamp(x, pad, Math.max(pad, W - cw - pad));
    // Above the marker if it fits inside the strip, otherwise below; always kept inside the strip.
    let y = p.y - ch - 20;
    if (y < 8) y = p.y + 20;
    y = clamp(y, 8, Math.max(8, H - ch - 8));
    card.classList.toggle("no-glide", !glide);
    card.style.setProperty("--cx", x.toFixed(0) + "px");
    card.style.setProperty("--cy", y.toFixed(0) + "px");
  };

  const setActive = (k, how) => {
    clearTimeout(hideTimer);
    if (k === active) { if (how === "key") els[k].focus(); return; }
    const wasOpen = active > -1;
    if (active > -1) els[active].classList.remove("is-active");
    active = k;
    const m = MARKS[k];
    els[k].classList.add("is-active");
    cDate.textContent = m.date; cRole.textContent = m.role; cOrg.textContent = m.org; cNote.textContent = m.note;
    cLink.href = m.href;
    cLink.setAttribute("aria-label", `Read more in ${m.dest}`);
    card.classList.remove("swap"); void card.offsetWidth; card.classList.add("swap");
    placeCard(k, wasOpen);
    card.classList.add("is-open");
    card.setAttribute("aria-hidden", "false");
    cLink.tabIndex = 0;
    els.forEach((e, j) => (e.tabIndex = j === k ? 0 : -1));
    if (how === "key") els[k].focus();
    if (!engaged) { engaged = true; cue.classList.add("is-done"); }
    kick();
  };
  const clear = () => {
    clearTimeout(hideTimer);
    if (active > -1) els[active].classList.remove("is-active");
    active = -1; pinned = false;
    card.classList.remove("is-open");
    card.setAttribute("aria-hidden", "true");
    cLink.tabIndex = -1;
    kick();
  };
  const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!pinned) clear(); }, 260); };

  // Pointer (mouse/pen): snap to the nearest drawn marker while the pointer is over the strip.
  strip.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    if (card.contains(e.target)) { clearTimeout(hideTimer); return; }
    const rc = strip.getBoundingClientRect();
    const x = e.clientX - rc.left;
    strip.classList.add("is-near");
    let best = -1, bd = Infinity;
    mpos.forEach((p, k) => { if (!els[k].classList.contains("on")) return; const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = k; } });
    if (best > -1) { pinned = false; setActive(best, "hover"); }
  });
  strip.addEventListener("pointerleave", () => { strip.classList.remove("is-near"); if (!pinned) hideSoon(); });

  // Touch: tap a marker to open its card (tap again, or anywhere else, to close). Mouse click follows the link.
  let lastType = "mouse";
  els.forEach((a, k) => {
    a.addEventListener("pointerdown", (e) => { lastType = e.pointerType; });
    a.addEventListener("click", (e) => {
      if (lastType !== "touch") return;               // mouse/keyboard: it's a link — go read
      e.preventDefault();
      if (active === k && pinned) clear(); else { setActive(k, "tap"); pinned = true; }
      lastType = "mouse";
    });
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) { forceDrawn(); setActive(k, "focus"); pinned = true; } });
    a.addEventListener("keydown", (e) => {
      const n = els.length;
      let to = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") to = (k + 1) % n;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = (k - 1 + n) % n;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = n - 1;
      else if (e.key === "Escape") { clear(); return; }
      if (to < 0) return;
      e.preventDefault();
      pinned = true;
      setActive(to, "key");
    });
  });
  strip.addEventListener("focusout", (e) => {
    if (e.relatedTarget && strip.contains(e.relatedTarget)) return;
    if (pinned && lastType !== "touch") { pinned = false; hideSoon(); }
  });
  document.addEventListener("pointerdown", (e) => {
    if (active < 0) return;
    if (layer.contains(e.target) || card.contains(e.target)) return;
    if (e.pointerType === "touch" || pinned) clear();
  });

  const forceDrawn = () => { if (drawT < 1) { drawT = 1; started = true; } els.forEach((a) => a.classList.add("on")); kick(); };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = strip.clientWidth; H = strip.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
  };

  const render = (now) => {
    ctx.clearRect(0, 0, W, H);
    const b = box();
    const reach = easeIO(drawT) * (N - 1);
    const last = Math.floor(reach);
    const frac = reach - last;

    // Gridlines and year ticks only — no values: the line is a trajectory, not a quote.
    ctx.save();
    ctx.globalAlpha = clamp(drawT * 3);
    ctx.strokeStyle = col.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
    for (let g = 0; g <= 2; g++) {
      const y = Math.round(py(b, g / 2)) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = col.ink3; ctx.font = "11px " + (AK.css("--mono") || "monospace");
    ctx.textBaseline = "top";
    YEARS.forEach((yr) => {
      const x = Math.round(tx(b, yr.t)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, b.bot + 6); ctx.lineTo(x, b.bot + 14); ctx.stroke();
      ctx.fillText(yr.label, x + 5, b.bot + 8);
    });
    ctx.restore();

    const pts = [];
    for (let i = 0; i <= last; i++) pts.push([px(b, i), py(b, S[i])]);
    if (last < N - 1 && frac > 0) pts.push([px(b, last + frac), py(b, lerp(S[last], S[last + 1], frac))]);
    if (pts.length < 2) return;
    const tip = pts[pts.length - 1];

    // Soft wash under the line.
    ctx.save();
    const grad = ctx.createLinearGradient(0, b.top, 0, H);
    grad.addColorStop(0, col.accent); grad.addColorStop(1, /^#[0-9a-f]{6}$/i.test(col.accent) ? col.accent + "00" : "transparent");
    ctx.globalAlpha = 0.07;
    ctx.beginPath(); ctx.moveTo(pts[0][0], b.bot);
    pts.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(tip[0], b.bot); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.restore();

    // Active milestone: a quiet drop-line to the baseline.
    if (active > -1 && mpos[active]) {
      const p = mpos[active], x = Math.round(p.x) + 0.5;
      ctx.save();
      ctx.strokeStyle = col.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(x, p.y + 8); ctx.lineTo(x, b.bot + 4); ctx.stroke();
      ctx.restore();
    }

    // The line.
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.stroke();

    // Tip: a pulsing dot — "now".
    if (!reduce) {
      const pulse = ((now || 0) % 2000) / 2000;
      ctx.beginPath(); ctx.arc(tip[0], tip[1], 4 + pulse * 12, 0, Math.PI * 2);
      ctx.fillStyle = col.accent; ctx.globalAlpha = (1 - pulse) * 0.28; ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath(); ctx.arc(tip[0], tip[1], 3.5, 0, Math.PI * 2);
    ctx.fillStyle = col.accent; ctx.fill();

    // Markers appear as the line reaches them.
    mpos.forEach((p, k) => { if (p.i <= reach) els[k].classList.add("on"); });
    if (drawT >= 1) cue.classList.add("is-on");
  };

  const loop = (now) => {
    raf = 0;
    if (started && drawT < 1) drawT = clamp((now - t0) / drawDur);
    render(now);
    if (visible && !reduce) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (reduce) render(0); else if (!raf && visible) raf = requestAnimationFrame(loop); };

  const setCue = () => { cue.querySelector(".traj-cue-t").textContent = fine.matches ? "Hover the line" : "Tap the markers"; };
  setCue();
  if (fine.addEventListener) fine.addEventListener("change", () => { setCue(); layout(); });

  readCols(); resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { resize(); kick(); });

  if (reduce) {
    forceDrawn();
  } else {
    // Wait for the page curtain (if arriving from another page) before drawing.
    const delay = document.documentElement.classList.contains("is-entering") ? 900 : 250;
    setTimeout(() => { started = true; t0 = performance.now(); kick(); }, delay);
    // rAF can stall (background tab, hidden pane): never leave the markers unreachable.
    setTimeout(forceDrawn, delay + drawDur + 1200);
    kick();
  }

  new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }).observe(strip);
  addEventListener("resize", () => { resize(); kick(); });
  addEventListener("ak:theme", () => { setTimeout(() => { readCols(); render(performance.now()); }, 30); });
})();
