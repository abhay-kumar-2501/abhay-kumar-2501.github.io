/* =========================================================
   work-index.js — Selected Work
   - Filter chips (animated collapse for rows, FLIP for cards)
   - Floating cursor preview with an animated mini chart (desktop)
   - Expandable rows with the same mini chart (touch / narrow)
   The "sent" chart draws the study's real holdout curves (traced, loaded from
   assets/data/sentiment.json); the "agents" chart is synthetic and labelled illustrative.
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK) return;
  const { clamp, reduce } = AK;

  /* ---------- Seeded series ---------- */
  const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gaussFrom = (r) => () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

  const SERIES = {
    // Real holdout curves (Jan 2024 – Jan 2026), filled in from sentiment.json below.
    sent: { N: 2, split: null, label: "HOLDOUT · 2024 → 2026", lines: [] },
    agents: (() => {
      const r = mulberry32(77), g = gaussFrom(r);
      const N = 22, target = 0.55, starts = [0.95, 0.2, 0.75, 0.38];
      const cols = ["--accent", "--ink", "--ink-2", "--ink-3"];
      const lines = starts.map((s, j) => {
        const d = []; let p = s;
        for (let i = 0; i < N; i++) { d.push(p); p += (target - p) * (0.18 + 0.05 * j) + g() * 0.025; }
        return { d, c: cols[j], w: 1.5, step: true };
      });
      return { N, split: null, lines };
    })(),
  };

  /* ---------- Mini chart renderer ---------- */
  const fit = (cv) => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };

  const drawMini = (cv, kind, k) => {
    const f = fit(cv); if (!f) return;
    const { ctx, w, h } = f;
    const S = SERIES[kind];
    ctx.clearRect(0, 0, w, h);
    if (!S.lines.length) {   // data not loaded (e.g. file://): say so instead of drawing nothing
      ctx.fillStyle = AK.css("--ink-3"); ctx.font = `11px ${AK.css("--mono") || "monospace"}`; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("Holdout: −12.95% vs +47.09% B&H", 10, 10);
      return;
    }
    const pad = { l: 10, r: 10, t: 24, b: 12 };
    const all = S.lines.flatMap((l) => l.d);
    const lo = Math.min(...all), hi = Math.max(...all);
    const X = (i) => pad.l + (i / (S.N - 1)) * (w - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (h - pad.t - pad.b);
    const mono = AK.css("--mono") || "monospace";
    ctx.font = `11px ${mono}`;
    ctx.textBaseline = "top";

    // faint grid
    ctx.strokeStyle = AK.css("--rule"); ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = Math.round(pad.t + (i / 4) * (h - pad.t - pad.b)) + .5; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); }

    if (S.split != null) {
      const sx = Math.round(X(S.split)) + .5;
      ctx.globalAlpha = clamp((k - 0.55) / 0.15);
      ctx.fillStyle = AK.css("--accent-soft"); ctx.fillRect(sx, pad.t - 10, w - pad.r - sx, h - pad.t - pad.b + 10);
      ctx.strokeStyle = AK.css("--ink-3"); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(sx, pad.t - 12); ctx.lineTo(sx, h - pad.b); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = AK.css("--ink-3");
      ctx.textAlign = "right"; ctx.fillText("TRAIN", sx - 5, 6);
      ctx.textAlign = "left"; ctx.fillText("TEST", sx + 5, 6);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = AK.css("--ink-3"); ctx.textAlign = "left"; ctx.fillText(S.label || "ROUNDS →", pad.l, 6);
    }

    const upto = k * (S.N - 1);
    S.lines.forEach((l) => {
      ctx.strokeStyle = AK.css(l.c); ctx.lineWidth = l.w; ctx.lineJoin = "round";
      ctx.beginPath();
      let last = null;
      for (let i = 0; i <= Math.floor(upto); i++) {
        const x = X(i), y = Y(l.d[i]);
        if (i === 0) ctx.moveTo(x, y);
        else if (l.step) { ctx.lineTo(x, Y(l.d[i - 1])); ctx.lineTo(x, y); }
        else ctx.lineTo(x, y);
        last = [x, y];
      }
      const fi = Math.floor(upto), fr = upto - fi;
      if (fr > 0 && fi + 1 < S.N) {
        const x = X(fi + fr), y = l.step ? Y(l.d[fi]) : Y(l.d[fi] + (l.d[fi + 1] - l.d[fi]) * fr);
        ctx.lineTo(x, y); last = [x, y];
      }
      ctx.stroke();
      if (last) { ctx.fillStyle = AK.css(l.c); ctx.beginPath(); ctx.arc(last[0], last[1], 2.2, 0, 7); ctx.fill(); }
    });
  };

  const animate = (cv, kind, dur = 1100) => {
    if (cv._raf) cancelAnimationFrame(cv._raf);
    if (reduce) { drawMini(cv, kind, 1); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = clamp((t - t0) / dur);
      drawMini(cv, kind, 1 - Math.pow(1 - k, 3));
      if (k < 1) cv._raf = requestAnimationFrame(step);
    };
    cv._raf = requestAnimationFrame(step);
  };

  /* ---------- Floating preview (fine pointer only) ---------- */
  const preview = document.getElementById("wi-preview");
  const pCanvas = preview && preview.querySelector("canvas");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const cue = document.getElementById("wi-cue");
  const dropCue = () => { if (cue && !cue.classList.contains("is-gone")) { cue.classList.add("is-gone"); setTimeout(() => cue.remove(), 600); } };
  // Narrow window with a mouse: the summary toggle shouldn't say "Tap".
  if (matchMedia("(hover: hover)").matches) document.querySelectorAll(".wi-toggle").forEach((b) => { if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.nodeValue = "Show summary "; });
  let current = null, tx = 0, ty = 0, x = 0, y = 0, running = false;

  const place = () => {
    const pw = preview.offsetWidth || 300, ph = preview.offsetHeight || 240;
    let nx = tx + 28, ny = ty + 20;
    if (nx + pw > innerWidth - 16) nx = tx - pw - 28;
    if (ny + ph > innerHeight - 16) ny = innerHeight - ph - 16;
    return [nx, ny];
  };
  const follow = () => {
    const [nx, ny] = place();
    x += (nx - x) * (reduce ? 1 : 0.16); y += (ny - y) * (reduce ? 1 : 0.16);
    preview.style.setProperty("--x", x.toFixed(1) + "px");
    preview.style.setProperty("--y", y.toFixed(1) + "px");
    if (current || Math.abs(nx - x) > .5) requestAnimationFrame(follow); else running = false;
  };

  if (preview && pCanvas) {
    document.querySelectorAll(".wi-item[data-preview]").forEach((item) => {
      const row = item.querySelector(".wi-row");
      const show = (e) => {
        if (!fine.matches || innerWidth <= 860) return;
        const first = !current;
        if (e && e.clientX != null) { tx = e.clientX; ty = e.clientY; }
        else { const r = row.getBoundingClientRect(); tx = r.left + r.width * .55; ty = r.top + 10; }
        if (first) { const [nx, ny] = place(); x = nx; y = ny; }
        if (current !== item) {
          current = item;
          preview.querySelector('[data-p="num"]').textContent = row.querySelector(".num").textContent;
          preview.querySelector('[data-p="cap"]').textContent = item.dataset.cap;
          const pNote = preview.querySelector('[data-p="note"]');
          if (pNote && item.dataset.note != null) pNote.textContent = item.dataset.note;
          preview.classList.add("is-on");
          dropCue();
          requestAnimationFrame(() => animate(pCanvas, item.dataset.preview));
        }
        if (!running) { running = true; requestAnimationFrame(follow); }
      };
      const hide = () => { if (current === item) { current = null; preview.classList.remove("is-on"); } };
      row.addEventListener("mouseenter", show);
      row.addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; if (current !== item) show(e); });
      row.addEventListener("mouseleave", hide);
      row.addEventListener("focus", () => show());
      row.addEventListener("blur", hide);
    });
    addEventListener("scroll", () => { if (current) { current = null; preview.classList.remove("is-on"); } }, { passive: true });
  }

  /* ---------- Expandable rows (touch / narrow) ---------- */
  document.querySelectorAll(".wi-toggle").forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", open);
      panel.classList.toggle("is-open", open);
      if (open) { const cv = panel.querySelector("canvas[data-mini]"); setTimeout(() => animate(cv, cv.dataset.mini, 1300), reduce ? 0 : 180); }
    });
  });

  const redrawAll = () => {
    document.querySelectorAll(".wi-detail.is-open canvas[data-mini]").forEach((cv) => drawMini(cv, cv.dataset.mini, 1));
    if (current && pCanvas) drawMini(pCanvas, current.dataset.preview, 1);
  };
  addEventListener("ak:theme", redrawAll);
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(redrawAll, 120); });

  /* ---------- Filters ---------- */
  const chips = [...document.querySelectorAll(".wi-chip")];
  const items = [...document.querySelectorAll(".wi-item")];
  const emptyMain = document.getElementById("wi-empty-main");
  // Each card grid is its own FLIP group with its own empty message.
  const groups = [["wi-ship", "wi-empty-ship"], ["wi-also", "wi-empty-also"]].map(([g, e]) => {
    const grid = document.getElementById(g);
    return { grid, cards: grid ? [...grid.querySelectorAll(".wi-card")] : [], empty: document.getElementById(e) };
  }).filter((g) => g.cards.length);
  const has = (el, f) => f === "all" || el.dataset.cat.split(" ").includes(f);

  const apply = (f) => {
    // Rows collapse in place via grid-template-rows.
    items.forEach((it) => {
      const on = has(it, f);
      it.classList.toggle("is-out", !on);
      it.setAttribute("aria-hidden", on ? "false" : "true");
      it.querySelectorAll("a, button").forEach((el) => (on ? el.removeAttribute("tabindex") : el.setAttribute("tabindex", "-1")));
    });
    emptyMain.hidden = true;   // every chip has rows; the message stays as a safety net only
    if (items.every((it) => !has(it, f))) emptyMain.hidden = false;

    // Cards: FLIP so the survivors glide into their new slots.
    groups.forEach(({ grid, cards, empty }) => {
      // Shelf / snap row lay cards out themselves: no FLIP, just show, hide and re-seat.
      if (grid.classList.contains("is-ring") || grid.classList.contains("is-row")) {
        cards.forEach((c) => { c.hidden = !has(c, f); c.classList.remove("is-out"); });
        empty.hidden = true; grid.closest("section").hidden = !cards.some((c) => !c.hidden);
        if (grid._shelf) grid._shelf.refresh();
        return;
      }
      const before = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
      const leaving = cards.filter((c) => !has(c, f) && !c.hidden);
      const entering = cards.filter((c) => has(c, f) && c.hidden);
      const finish = () => {
        leaving.forEach((c) => { c.hidden = true; c.classList.remove("is-out"); });
        entering.forEach((c) => { c.hidden = false; c.classList.add("is-out"); });
        const shown = cards.filter((c) => !c.hidden);
        empty.hidden = true; grid.closest("section").hidden = shown.length === 0;
        if (!reduce) {
          shown.forEach((c) => {
            const a = before.get(c), b = c.getBoundingClientRect();
            if (!a || entering.includes(c)) return;
            const dx = a.left - b.left, dy = a.top - b.top;
            if (!dx && !dy) return;
            c.style.transition = "none";
            c.style.transform = `translate(${dx}px, ${dy}px)`;
            requestAnimationFrame(() => { c.style.transition = ""; c.style.transform = ""; });
          });
        }
        requestAnimationFrame(() => requestAnimationFrame(() => entering.forEach((c) => c.classList.remove("is-out"))));
      };
      if (reduce || !leaving.length) finish();
      else { leaving.forEach((c) => c.classList.add("is-out")); setTimeout(finish, 320); }
    });
  };

  // Chip counts are the rows in the exhibit table, so they always match what is shown.
  chips.forEach((chip) => { const c = chip.querySelector(".c"); if (c) c.textContent = items.filter((it) => has(it, chip.dataset.filter)).length; });
  chips.forEach((chip) => chip.addEventListener("click", () => {
    chips.forEach((c) => c.setAttribute("aria-pressed", c === chip ? "true" : "false"));
    apply(chip.dataset.filter);
  }));
  /* ---------- Real holdout curves for the sentiment chart ---------- */
  fetch(AK.root + "assets/data/sentiment.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const rows = d.holdout.rows;
      SERIES.sent.N = rows.length;
      SERIES.sent.lines = [
        { d: rows.map((r) => r[2]), c: "--accent", w: 1.5 },
        { d: rows.map((r) => r[1]), c: "--ink", w: 1.5 },
      ];
      document.querySelectorAll('canvas[data-mini="sent"]').forEach((cv) =>
        cv.setAttribute("aria-label", "Holdout, Jan 2024 to Jan 2026: buy-and-hold rises to +47.09%; the sentiment strategy ends at −12.95%."));
      document.querySelectorAll('.wi-detail.is-open canvas[data-mini="sent"]').forEach((cv) => drawMini(cv, "sent", 1));
      if (current && pCanvas && current.dataset.preview === "sent") drawMini(pCanvas, "sent", 1);
    })
    .catch(() => {});
  /* ---------- Shipped: a rotating 3D ring of cards (desktop) / snap row (phones) ----------
     The ul is the ring (preserve-3d); card i sits at rotateY(i*step) translateZ(R) and one custom
     property, --angle, turns the whole ring. Time-based rAF turns it slowly and continuously; the speed
     eases to zero (and the ring settles on a card) while hovered, focused, off-screen, hidden or while the
     live dialog is open. Drag/swipe flings it; prev/next and focus spring a card to the front.
     Cards stay a real list in DOM order; dimming is visual only. Under 700px: native scroll-snap row. */
  const shipGrid = document.getElementById("wi-ship");
  if (shipGrid) {
    const cards = [...shipGrid.querySelectorAll(".wi-card")];
    const stage = document.createElement("div");
    stage.className = "wi-stage";
    shipGrid.before(stage); stage.append(shipGrid);
    const ctl = document.createElement("div");
    ctl.className = "wi-shelf-ctl";
    ctl.innerHTML = `<button type="button" class="wi-shelf-btn" data-dir="-1" aria-label="Previous tool"><span aria-hidden="true">←</span></button>
      <span class="label wi-shelf-n"></span>
      <button type="button" class="wi-shelf-btn" data-dir="1" aria-label="Next tool"><span aria-hidden="true">→</span></button>
      <button type="button" class="wi-shelf-pause label"><span class="wi-pp" aria-hidden="true"></span><span class="wi-pp-t">Pause rotation</span></button>
      <span class="wi-shelf-hint">Drag, or focus a card and use ← →</span>`;
    stage.after(ctl);
    const nEl = ctl.querySelector(".wi-shelf-n");
    const [bPrev, bNext] = ctl.querySelectorAll(".wi-shelf-btn");
    const bPause = ctl.querySelector(".wi-shelf-pause"), ppT = bPause.querySelector(".wi-pp-t"), ppI = bPause.querySelector(".wi-pp");
    if (reduce) bPause.hidden = true;   // nothing moves by itself, so nothing to pause

    const CYCLE = 50;                    // seconds per full turn
    const K = 42, C = 12.3, TAU = 1.1;   // spring stiffness/damping for snaps; ease time for speed changes
    let mode = "", vis = [], n = 0, idx = 0, pos = 0, v = 0, snap = null, raf = 0, last = 0, prevRun = false;
    let cw = 380, R = 520, step = 72, pitch = 340;
    let hoverP = false, focusP = false, userP = false, onScreen = true, down = null, dragged = false, touched = false;
    const wrap = (d) => (n < 2 ? 0 : d - n * Math.round(d / n));
    const dialogOpen = () => !!document.querySelector("dialog[open]");
    const autoV = () => (n > 1 ? n / CYCLE : 0);                  // cards per second
    const shouldRun = () => !reduce && n > 1 && !userP && !hoverP && !focusP && onScreen && !document.hidden && !dialogOpen();

    const label = () => {
      nEl.textContent = n ? `${String(idx + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}${vis[idx] ? " · " + vis[idx].querySelector(".h3").textContent : ""}` : "";
    };
    const render = () => {
      shipGrid.style.setProperty("--angle", (-pos * step).toFixed(3) + "deg");
      vis.forEach((c, j) => {
        const d = Math.abs(wrap(j - pos));
        const o = d < 1 ? 1 - 0.58 * d : 0.42 - 0.2 * Math.min(1, d - 1);
        const bl = Math.min(d, 1) * 2.6;
        c.style.opacity = o.toFixed(3);
        c.style.filter = bl < 0.05 ? "none" : `blur(${bl.toFixed(2)}px)`;
        c.style.zIndex = String(10 - Math.round(d * 2));
        c.classList.toggle("is-front", d < 0.5);
      });
      if (n) { const j = ((Math.round(pos) % n) + n) % n; if (j !== idx) { idx = j; label(); } }
    };
    const startSnap = () => { snap = Math.round(pos + v * 0.5); };
    const tick = (t) => {
      raf = 0;
      if (mode !== "ring" || !onScreen || document.hidden) { prevRun = false; return; }
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000 || 0.016)); last = t;
      const run = shouldRun();
      if (prevRun && !run && !down && snap == null) startSnap();   // pause: settle on a card instead of stopping mid-turn
      prevRun = run;
      if (!down) {
        if (snap != null) {
          v += (K * (snap - pos) - C * v) * dt; pos += v * dt;
          if (Math.abs(snap - pos) < 0.0006 && Math.abs(v) < 0.006) { pos = snap; v = 0; snap = null; }
        } else {
          v += ((run ? autoV() : 0) - v) * (1 - Math.exp(-dt / TAU)); pos += v * dt;
        }
        if (n > 0) { if (pos >= n) { pos -= n; if (snap != null) snap -= n; } else if (pos < 0) { pos += n; if (snap != null) snap += n; } }
      }
      render();
      if (down || snap != null || run || Math.abs(v) > 0.002) raf = requestAnimationFrame(tick);
      else v = 0;
    };
    const wake = () => { if (mode === "ring" && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const rowLeft = (c) => shipGrid.scrollLeft + c.getBoundingClientRect().left - shipGrid.getBoundingClientRect().left - parseFloat(getComputedStyle(shipGrid).paddingLeft || 0);
    const go = (i, focus) => {
      if (!n) return;
      const j = ((Math.round(i) % n) + n) % n;
      if (mode === "ring") {
        const base = snap != null ? snap : pos;
        const tgt = base + wrap(j - base);
        if (reduce) { pos = tgt; snap = null; v = 0; render(); } else { snap = tgt; wake(); }
      } else if (mode === "row") {
        idx = j; label();
        shipGrid.scrollTo({ left: rowLeft(vis[j]), behavior: reduce ? "auto" : "smooth" });
      }
      if (focus) { const l = vis[j].querySelector("a[href], button"); if (l) l.focus({ preventScroll: true }); }
    };
    const current = () => (snap != null ? Math.round(snap) : Math.round(pos));
    const setPaused = (p) => {
      userP = p;
      ppT.textContent = p ? "Resume rotation" : "Pause rotation";
      ppI.dataset.state = p ? "play" : "pause";
      wake();
    };
    setPaused(false);

    const layout = () => {
      const next = innerWidth < 700 ? "row" : "ring";
      if (next !== mode) {
        mode = next;
        [stage, shipGrid].forEach((el) => { el.classList.toggle("is-ring", mode === "ring"); el.classList.toggle("is-row", mode === "row"); });
        ctl.dataset.mode = mode;
        cancelAnimationFrame(raf); raf = 0;
        cards.forEach((c) => { c.style.transform = ""; c.style.zIndex = ""; c.style.opacity = ""; c.style.filter = ""; c.classList.remove("is-front"); });
        shipGrid.style.removeProperty("--angle");
        if (mode === "row") { idx = 0; shipGrid.scrollLeft = 0; }
        else { pos = idx; v = 0; snap = null; }
        if (!reduce) bPause.hidden = false;
      }
      vis = cards.filter((c) => !c.hidden);
      n = vis.length;
      idx = clamp(idx, 0, Math.max(0, n - 1));
      if (mode === "ring") {
        const W = stage.clientWidth;
        cw = clamp(W * 0.36, 290, 430);
        step = n ? 360 / n : 0;
        const rMin = n > 2 ? cw / (2 * Math.tan(Math.PI / n)) : 0;
        R = Math.max(cw * 1.4, rMin * 1.08);
        pitch = cw * 0.9;
        shipGrid.style.setProperty("--ring-w", cw.toFixed(0) + "px");
        shipGrid.style.setProperty("--ring-r", R.toFixed(0) + "px");
        shipGrid.style.setProperty("--ring-h", "auto");
        let h = 0;
        vis.forEach((c) => { c.style.position = "relative"; c.style.inset = "auto"; c.style.height = "auto"; h = Math.max(h, c.offsetHeight); c.style.position = ""; c.style.inset = ""; c.style.height = ""; });
        shipGrid.style.setProperty("--ring-h", Math.ceil(h) + "px");
        vis.forEach((c, j) => { c.style.transform = `rotateY(${(j * step).toFixed(3)}deg) translateZ(${R.toFixed(0)}px)`; });
        if (snap != null) snap = null;
        pos = Math.round(pos); v = 0;
        render(); label(); wake();
      } else label();
    };
    shipGrid._shelf = { refresh: () => { idx = 0; pos = 0; v = 0; snap = null; if (mode === "row") shipGrid.scrollLeft = 0; layout(); } };

    bPrev.addEventListener("click", () => go(current() - 1));
    bNext.addEventListener("click", () => go(current() + 1));
    bPause.addEventListener("click", () => setPaused(!userP));

    /* Pause conditions */
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) wake(); }, { threshold: 0.05 }).observe(stage);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    document.addEventListener("close", wake, true);          // live dialog closed
    stage.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hoverP = true; wake(); } });
    stage.addEventListener("pointerleave", () => { hoverP = false; wake(); });
    shipGrid.addEventListener("focusin", (e) => {
      let fv = false; try { fv = e.target.matches(":focus-visible"); } catch (err) { fv = true; }
      focusP = fv;
      if (mode === "ring") {
        const j = vis.indexOf(e.target.closest(".wi-card"));
        if (j > -1 && ((j - current()) % n + n) % n) go(j);   // tabbing into a card rotates it to the front
      }
      wake();
    });
    shipGrid.addEventListener("focusout", (e) => { if (!shipGrid.contains(e.relatedTarget)) { focusP = false; wake(); } });
    shipGrid.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const c = e.target.closest(".wi-card");
      if (!c || !vis.includes(c)) return;
      e.preventDefault();
      go(vis.indexOf(c) + (e.key === "ArrowRight" ? 1 : -1), true);
    });

    /* Row mode: counter follows native scrolling; auto-advance stops on first touch. */
    let st;
    shipGrid.addEventListener("scroll", () => {
      if (mode !== "row") return;
      clearTimeout(st);
      st = setTimeout(() => {
        let best = 0, bd = Infinity;
        vis.forEach((c, j) => { const d = Math.abs(rowLeft(c) - shipGrid.scrollLeft); if (d < bd) { bd = d; best = j; } });
        idx = best; label();
      }, 90);
    }, { passive: true });
    ["pointerdown", "touchstart", "wheel"].forEach((ev) => shipGrid.addEventListener(ev, () => { if (mode === "row" && !touched) { touched = true; setPaused(true); } }, { passive: true }));
    setInterval(() => {
      if (mode !== "row" || reduce || userP || focusP || !onScreen || document.hidden || dialogOpen() || n < 2) return;
      go((idx + 1) % n);
    }, 4800);

    /* Drag with inertia (ring mode). Capture only once it is really a drag, so taps on links still click. */
    stage.addEventListener("pointerdown", (e) => {
      if (mode !== "ring" || e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, p: pos, id: e.pointerId, vx: 0, lx: e.clientX, lt: performance.now(), drag: false };
      dragged = false;
    });
    stage.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 10) down = null; return; }
        down.drag = true; dragged = true; snap = null; v = 0;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        stage.classList.add("is-dragging");
        wake();
      }
      const now = performance.now(), dt = Math.max(1, now - down.lt);
      down.vx = 0.8 * ((e.clientX - down.lx) / dt) + 0.2 * down.vx;
      down.lx = e.clientX; down.lt = now;
      pos = down.p - dx / pitch;
      render();
    });
    const release = (e) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const d = down; down = null;
      if (!d.drag) return;
      stage.classList.remove("is-dragging");
      if (n > 0) { pos = ((pos % n) + n) % n; }
      v = clamp((-d.vx * 1000) / pitch, -3, 3);
      if (reduce) { pos = Math.round(pos + v * 0.3); snap = null; v = 0; render(); return; }
      if (!shouldRun()) startSnap();
      wake();
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("lostpointercapture", release);
    // Swallow the click that ends a drag; a plain click on a side card brings it forward.
    stage.addEventListener("click", (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; return; }
      if (mode !== "ring") return;
      const c = e.target.closest(".wi-card");
      const j = vis.indexOf(c);
      if (j > -1 && !c.classList.contains("is-front") && !e.target.closest("a, button")) go(j);
    }, true);
    stage.addEventListener("dragstart", (e) => e.preventDefault());

    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  /* ---------- Try it live: each shipped tool in a browser-framed dialog (shared: live-dialog.js) ---------- */
  const liveCards = [...document.querySelectorAll(".wi-card[data-live]")];
  if (liveCards.length && AK.openLive) {
    liveCards.forEach((card) => {
      const links = card.querySelector(".wi-links");
      if (!links) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wi-try";
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", `Try ${card.dataset.liveName} live`);
      b.innerHTML = `<span class="wi-try-dot" aria-hidden="true"></span>Try it live`;
      b.addEventListener("click", () => AK.openLive({
        title: card.dataset.liveName || "App", url: card.dataset.live, openUrl: card.dataset.liveOpen || card.dataset.live,
        note: card.dataset.liveNote || card.dataset.liveKind === "streamlit", opener: b }));
      links.prepend(b);
    });
  }

  /* Tool rows in the exhibit table open the same live dialog (the link still works with modifier keys / no JS). */
  document.querySelectorAll(".wi-item[data-live]").forEach((it) => {
    const a = it.querySelector(".wi-row");
    a.addEventListener("click", (e) => {
      if (!AK.openLive || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      AK.openLive({ title: it.dataset.liveName, url: it.dataset.live, openUrl: it.dataset.liveOpen || it.dataset.live,
        note: it.dataset.liveNote || it.dataset.liveKind === "streamlit", opener: a });
    });
  });
})();
