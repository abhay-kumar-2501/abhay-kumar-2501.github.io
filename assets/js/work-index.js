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
    emptyMain.hidden = items.some((it) => has(it, f));

    // Cards: FLIP so the survivors glide into their new slots.
    groups.forEach(({ grid, cards, empty }) => {
      // Shelf / snap row lay cards out themselves: no FLIP, just show, hide and re-seat.
      if (grid.classList.contains("is-shelf") || grid.classList.contains("is-row")) {
        cards.forEach((c) => { c.hidden = !has(c, f); c.classList.remove("is-out"); });
        empty.hidden = cards.some((c) => !c.hidden);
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
        empty.hidden = shown.length > 0;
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
  /* ---------- Shipped: a curved shelf (desktop) / snap row (phones) ----------
     Cards sit on a wide, gently curved cylinder (rotateY around a large radius).
     Drag (with inertia), the arrow keys, or prev/next turn it; vertical scrolling is untouched.
     Each card stays a normal list item with real links. Reduced motion keeps the plain grid. */
  const shipGrid = document.getElementById("wi-ship");
  if (shipGrid && !reduce) {
    const cards = [...shipGrid.querySelectorAll(".wi-card")];
    const ctl = document.createElement("div");
    ctl.className = "wi-shelf-ctl";
    ctl.innerHTML = `<button type="button" class="wi-shelf-btn" data-dir="-1" aria-label="Previous tool"><span aria-hidden="true">←</span></button>
      <span class="label wi-shelf-n" aria-live="polite"></span>
      <button type="button" class="wi-shelf-btn" data-dir="1" aria-label="Next tool"><span aria-hidden="true">→</span></button>
      <span class="wi-shelf-hint">Drag the shelf, or focus a card and use ← →</span>`;
    shipGrid.after(ctl);
    const nEl = ctl.querySelector(".wi-shelf-n");
    const [bPrev, bNext] = ctl.querySelectorAll(".wi-shelf-btn");

    // Open on the middle card so the shelf reads as a full row with tools on both sides.
    let mode = "", vis = [], idx = Math.floor((cards.length - 1) / 2), pos = idx, target = idx, raf = 0;
    let cw = 380, gap = 28, R = 2000, step = 0.2;
    const pitch = () => cw + gap;

    const render = () => {
      vis.forEach((c, j) => {
        const d = j - pos, a = d * step;
        const x = R * Math.sin(a), z = R * (Math.cos(a) - 1);
        c.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${a.toFixed(4)}rad)`;
        c.style.setProperty("--o", (1 - Math.min(1, Math.abs(d)) * 0).toFixed(3));
        c.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
        c.classList.toggle("is-front", Math.abs(d) < 0.5);
      });
    };
    const label = () => {
      const n = vis.length;
      nEl.textContent = n ? `${String(idx + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}${vis[idx] ? " · " + vis[idx].querySelector(".h3").textContent : ""}` : "";
      bPrev.disabled = idx <= 0; bNext.disabled = idx >= n - 1;
    };
    const tick = () => {
      raf = 0;
      pos += (target - pos) * 0.16;
      if (Math.abs(target - pos) < 0.0008) pos = target;
      render();
      if (pos !== target) raf = requestAnimationFrame(tick);
    };
    const go = (i, focus) => {
      if (!vis.length) return;
      idx = clamp(Math.round(i), 0, vis.length - 1);
      target = idx;
      label();
      if (mode === "shelf") { if (!raf) raf = requestAnimationFrame(tick); }
      else if (mode === "row") vis[idx].scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
      if (focus) { const l = vis[idx].querySelector("a[href], button"); if (l) l.focus({ preventScroll: true }); }
    };

    const layout = () => {
      const next = innerWidth < 700 ? "row" : "shelf";
      if (next !== mode) {
        mode = next;
        shipGrid.classList.toggle("is-shelf", mode === "shelf");
        shipGrid.classList.toggle("is-row", mode === "row");
        ctl.dataset.mode = mode;
        if (mode === "row") { idx = 0; shipGrid.scrollLeft = 0; }
        if (mode === "row") cards.forEach((c) => { c.style.transform = ""; c.style.zIndex = ""; c.style.removeProperty("--o"); c.classList.remove("is-front"); });
      }
      vis = cards.filter((c) => !c.hidden);
      idx = clamp(idx, 0, Math.max(0, vis.length - 1));
      if (mode === "shelf") {
        const W = shipGrid.clientWidth;
        // All five readable at once: narrower cards, spacing set so the span fits the shelf (slight overlap, centre card on top).
        const n = Math.max(2, vis.length);
        cw = clamp(W * 0.24, 280, 400);
        const span = Math.max(0.68 * cw, Math.min(cw + 28, (W - cw) / (n - 1)));
        gap = span - cw;
        R = Math.max(3600, W * 3.4);
        step = pitch() / R;
        shipGrid.style.setProperty("--shelf-w", cw.toFixed(0) + "px");
        // Equal-height cards: measure the tallest at this width.
        shipGrid.style.setProperty("--shelf-h", "auto");
        let h = 0;
        vis.forEach((c) => { c.style.height = "auto"; h = Math.max(h, c.offsetHeight); c.style.height = ""; });
        shipGrid.style.setProperty("--shelf-h", Math.ceil(h) + "px");
        pos = target = idx;
        render();
      }
      label();
    };
    shipGrid._shelf = { refresh: () => { idx = mode === "shelf" ? Math.floor((cards.filter((c) => !c.hidden).length - 1) / 2) : 0; layout(); if (mode === "row") shipGrid.scrollLeft = 0; } };

    bPrev.addEventListener("click", () => go(idx - 1));
    bNext.addEventListener("click", () => go(idx + 1));

    // Keyboard: ← → from inside a card; tabbing into a card brings it to the front.
    shipGrid.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const c = e.target.closest(".wi-card");
      if (!c || !vis.includes(c)) return;
      e.preventDefault();
      go(vis.indexOf(c) + (e.key === "ArrowRight" ? 1 : -1), true);
    });
    shipGrid.addEventListener("focusin", (e) => {
      const c = e.target.closest(".wi-card");
      const j = vis.indexOf(c);
      if (j > -1 && j !== idx) go(j);
    });

    // Row mode: keep the counter in step with native scrolling.
    let st;
    shipGrid.addEventListener("scroll", () => {
      if (mode !== "row") return;
      clearTimeout(st);
      st = setTimeout(() => {
        const x = shipGrid.scrollLeft;
        let best = 0, bd = Infinity;
        vis.forEach((c, j) => { const d = Math.abs(c.offsetLeft - shipGrid.offsetLeft - x - parseFloat(getComputedStyle(shipGrid).paddingLeft || 0)); if (d < bd) { bd = d; best = j; } });
        idx = best; label();
      }, 90);
    }, { passive: true });

    // Drag with inertia (shelf mode). Capture only once it's really a drag, so taps on links still click.
    let down = null, dragged = false;
    shipGrid.addEventListener("pointerdown", (e) => {
      if (mode !== "shelf" || e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, p: pos, id: e.pointerId, t: performance.now(), vx: 0, lx: e.clientX, lt: performance.now(), drag: false };
      dragged = false;
    });
    shipGrid.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 10) down = null; return; }
        down.drag = true; dragged = true;
        try { shipGrid.setPointerCapture(e.pointerId); } catch (err) {}
        shipGrid.classList.add("is-dragging");
        cancelAnimationFrame(raf); raf = 0;
      }
      const now = performance.now(), dt = Math.max(1, now - down.lt);
      down.vx = 0.8 * ((e.clientX - down.lx) / dt) + 0.2 * down.vx;
      down.lx = e.clientX; down.lt = now;
      let p = down.p - dx / pitch();
      const max = vis.length - 1;
      if (p < 0) p = p * 0.35; else if (p > max) p = max + (p - max) * 0.35;   // rubber band at the ends
      pos = target = p;
      render();
    });
    const release = (e) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const d = down; down = null;
      if (!d.drag) return;
      shipGrid.classList.remove("is-dragging");
      const fling = -d.vx * 220 / pitch();                     // inertia: ~220ms of momentum, in cards
      go(pos + clamp(fling, -2, 2));
    };
    shipGrid.addEventListener("pointerup", release);
    shipGrid.addEventListener("pointercancel", release);
    shipGrid.addEventListener("lostpointercapture", release);
    // Swallow the click that ends a drag; a plain click on a side card brings it forward.
    shipGrid.addEventListener("click", (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; return; }
      if (mode !== "shelf") return;
      const c = e.target.closest(".wi-card");
      const j = vis.indexOf(c);
      if (j > -1 && j !== idx && !e.target.closest("a, button")) go(j);
    }, true);
    shipGrid.addEventListener("dragstart", (e) => e.preventDefault());

    // Edge cards sit outside the clipped shelf, so the reveal observer may never see them: reveal the shelf as one.
    cards.forEach((c) => c.addEventListener("ak:in", () => cards.forEach((x) => x.classList.add("in"))));

    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  /* ---------- Try it live: each shipped tool in a browser-framed dialog ----------
     The iframe is only created when the dialog opens, and removed when it closes. */
  const liveCards = [...document.querySelectorAll(".wi-card[data-live]")];
  if (liveCards.length && typeof HTMLDialogElement === "function") {
    const dlg = document.createElement("dialog");
    dlg.className = "live";
    dlg.setAttribute("aria-labelledby", "live-title");
    dlg.innerHTML = `
      <div class="live-bar">
        <span class="live-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <h2 class="live-title" id="live-title"></h2>
        <div class="live-url"><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.5" y="5.5" width="7" height="5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg><span class="live-host"></span></div>
        <button type="button" class="live-btn live-reload" aria-label="Reload the app"><span aria-hidden="true">↻</span></button>
        <a class="live-btn live-open" target="_blank" rel="noopener" data-no-curtain>Open in new tab <span aria-hidden="true">↗</span></a>
        <button type="button" class="live-btn live-close" aria-label="Close the live demo" autofocus><span aria-hidden="true">✕</span></button>
      </div>
      <p class="live-note" hidden>Streamlit apps can take ~30s to wake up. If it stalls, <a class="live-note-a" target="_blank" rel="noopener" data-no-curtain>open it in a new tab</a>.</p>
      <div class="live-view">
        <div class="live-loading" role="status"><span class="live-spin" aria-hidden="true"></span><span class="live-loading-t"></span></div>
      </div>`;
    document.body.append(dlg);
    const $d = (q) => dlg.querySelector(q);
    const view = $d(".live-view"), note = $d(".live-note"), loadT = $d(".live-loading-t");
    let frame = null, opener = null, slow = 0;

    const load = (src, name) => {
      if (frame) frame.remove();
      clearTimeout(slow);
      view.classList.add("is-loading");
      loadT.textContent = `Loading ${name}…`;
      frame = document.createElement("iframe");
      frame.className = "live-frame";
      frame.title = `${name} — live app`;
      frame.loading = "lazy";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-downloads");
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.addEventListener("load", () => { clearTimeout(slow); view.classList.remove("is-loading"); });
      frame.src = src;
      view.append(frame);
      slow = setTimeout(() => { loadT.textContent = `Still waking ${name} up…`; }, 8000);
    };

    const openLive = (card, btn) => {
      const src = card.dataset.live, href = card.dataset.liveOpen || src, name = card.dataset.liveName || "App";
      opener = btn;
      $d(".live-title").textContent = name;
      $d(".live-host").textContent = new URL(href).host + new URL(href).pathname.replace(/\/$/, "");
      $d(".live-open").href = href;
      $d(".live-open").setAttribute("aria-label", `Open ${name} in a new tab`);
      $d(".live-note-a").href = href;
      note.hidden = card.dataset.liveKind !== "streamlit";
      dlg.dataset.name = name;
      document.documentElement.classList.add("live-lock");
      dlg.showModal();
      load(src, name);
      $d(".live-close").focus();
    };

    dlg.addEventListener("close", () => {
      clearTimeout(slow);
      if (frame) { frame.remove(); frame = null; }
      view.classList.remove("is-loading");
      document.documentElement.classList.remove("live-lock");
      if (opener && opener.isConnected) opener.focus();
    });
    $d(".live-close").addEventListener("click", () => dlg.close());
    $d(".live-reload").addEventListener("click", () => { const c = liveCards.find((x) => x.dataset.liveName === dlg.dataset.name); if (c) load(c.dataset.live, dlg.dataset.name); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });   // backdrop
    // Focus trap (the modal already makes the page inert; this keeps Tab cycling inside the frame chrome + app).
    dlg.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const f = [...dlg.querySelectorAll("button, a[href], iframe")].filter((el) => el.offsetParent || el === frame);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    liveCards.forEach((card) => {
      const links = card.querySelector(".wi-links");
      if (!links) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wi-try";
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", `Try ${card.dataset.liveName} live`);
      b.innerHTML = `<span class="wi-try-dot" aria-hidden="true"></span>Try it live`;
      b.addEventListener("click", () => openLive(card, b));
      links.prepend(b);
    });
  }
})();
